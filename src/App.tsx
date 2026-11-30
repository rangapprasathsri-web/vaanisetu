import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Lock,
  Mic,
  RotateCcw,
  Volume2,
  VolumeX
} from 'lucide-react';
import { AcousticWaveCanvas } from './components/AcousticWaveCanvas';
import { DocumentReadinessCard } from './components/DocumentReadinessCard';
import { Header, LocalAuthUser } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { LiquidVoiceOrb } from './components/LiquidVoiceOrb';
import { LoginPage } from './components/LoginPage';
import { ScholarshipResults } from './components/ScholarshipResults';
import { VerificationExportCard } from './components/VerificationExportCard';
import { evaluateSchemes, formatInr, hasMinimumProfileSignal } from './engine/eligibilityEngine';
import { extractSlotsFromUtterance } from './engine/slotExtractor';
import {
  getLocalePack,
  NOISY_INPUT_SAMPLES,
  UNIVERSAL_QUICK_SAMPLES,
  UniversalSampleChip
} from './locales';
import { CATEGORY_LABELS } from './schemas/personas';
import {
  DEFAULT_SESSION_STATE,
  EMPTY_PROFILE,
  loadSessionFromIndexedDb,
  saveSessionToIndexedDb
} from './services/db';
import { signOutFirebase } from './services/firebase';
import { generatePersonaPdf } from './services/pdfGenerator';
import {
  checkCloudTurboAvailable,
  cloudTurboVoiceProvider,
  detectTranscriptLanguage,
  normalizeSpeechTranscript,
  streamingVoiceProvider
} from './services/voiceProvider';
import {
  speakQuestion,
  stopSpeaking
} from './utils/speakText';
import {
  buildDocumentQuestion,
  buildEligibleIntroSpeech,
  buildHowToApplySpeech,
  buildNextFollowUpQuestion,
  buildSchemeReadAloudSpeech,
  isAffirmativeReply,
  resolveEffectiveLanguage
} from './utils/followUpQuestions';
import {
  buildDocReadinessSummary,
  DocCheckStatus,
  extractTopDocuments,
  getTopMatchedSchemes,
  parseDocYesNoReply
} from './utils/documentChecklist';
import {
  buildWhatsAppShareUrl,
  openPrintableESevaiSlip
} from './utils/applicationSlip';
import { parsePostResultVoiceCommand } from './utils/voiceCommands';
import {
  getHoldHintPrompt,
  getRepeatPrompt,
  isMessyOrEmptyTranscript
} from './utils/voiceRecovery';
import {
  LanguageCode,
  SchemeEvaluation,
  ScreeningCategory,
  SlotKey,
  TranscriptEntry,
  VaaniSessionState,
  VoiceState
} from './types';

const FILLER_REGEX = /^(\s*)(um+|uh+|ah+|er+|like|basically|actually|noise\.{0,3}|maybe)(\s*[,!.]*)$/i;
const AUTH_STORAGE_KEY = 'vaanisetu_local_user_v1';

const MARGIN_VOICE_CHIPS = [
  {
    id: 'margin-ta',
    positionClass: 'left-6 xl:left-12 top-[20%]',
    duration: 6.4,
    delay: 0,
    lang: 'தமிழ்',
    quote: '"B.E. scholarship venum"',
    tag: 'Tamil',
    utterance:
      'My name is Kanimozhi, Tamil Nadu govt school girl student studying B.E., OBC category, 88 percent marks, family income 1.5 lakh.'
  },
  {
    id: 'margin-hi',
    positionClass: 'left-6 xl:left-12 bottom-[22%]',
    duration: 7.4,
    delay: 0.6,
    lang: 'हिन्दी',
    quote: '"2 acre PM-KISAN"',
    tag: 'Hindi',
    utterance:
      'मेरा नाम रमेश है, उत्तर प्रदेश, 2 एकड़ जमीन है, गेहूं की फसल, वार्षिक आय 1.4 लाख रुपये।'
  },
  {
    id: 'margin-tanglish',
    positionClass: 'right-6 xl:right-12 top-[22%]',
    duration: 6.9,
    delay: 0.3,
    lang: 'Tanglish',
    quote: '"PM Vishwakarma tailor"',
    tag: 'Tanglish',
    utterance:
      'En per Kavitha, Tamil Nadu, tailor work, age 29, family la govt job yaarum illa, annual income 1.6 latcham.'
  },
  {
    id: 'margin-en',
    positionClass: 'right-6 xl:right-12 bottom-[20%]',
    duration: 7.8,
    delay: 0.9,
    lang: 'EN',
    quote: '"NIDHI-PRAYAS prototype"',
    tag: 'English',
    utterance:
      'My name is Arjun from Karnataka, age 24, building a Hardware IoT prototype startup, annual income 4 lakh.'
  }
] as const;

function loadSavedAuthUser(): LocalAuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalAuthUser;
  } catch {
    return null;
  }
}

function renderFillerAnnotatedText(raw: string) {
  const tokens = raw.split(/(\s+)/);
  return tokens.map((tok, i) => {
    if (FILLER_REGEX.test(tok.trim())) {
      return (
        <span
          key={i}
          className="mx-0.5 rounded bg-[#E5E0D5]/70 px-1 text-[#57534E] line-through opacity-55"
        >
          {tok}
        </span>
      );
    }
    return <Fragment key={i}>{tok}</Fragment>;
  });
}

export function App() {
  const [session, setSession] = useState<VaaniSessionState>(DEFAULT_SESSION_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [cloudTurboAvailable, setCloudTurboAvailable] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [micVolume, setMicVolume] = useState(0);
  const [speakingSchemeId, setSpeakingSchemeId] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState('');
  const [followUpQuestion, setFollowUpQuestion] = useState<string | null>(null);
  const [followUpLang, setFollowUpLang] = useState<LanguageCode>('en');
  const [pendingLowConfSlot, setPendingLowConfSlot] = useState<SlotKey | null>(null);
  const [activeFollowUpSlot, setActiveFollowUpSlot] = useState<SlotKey | null>(null);
  const [docStatus, setDocStatus] = useState<Record<string, DocCheckStatus>>({});
  const [docCheckIndex, setDocCheckIndex] = useState<number | null>(null);
  const [docSummaryText, setDocSummaryText] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<LocalAuthUser | null>(() => loadSavedAuthUser());
  const [showSplash, setShowSplash] = useState(true);
  const [playEntrance] = useState<boolean>(() => {
    try {
      if (typeof sessionStorage === 'undefined') return false;
      if (sessionStorage.getItem('vaanisetu_entrance_seen') === '1') return false;
      sessionStorage.setItem('vaanisetu_entrance_seen', '1');
      return true;
    } catch {
      return false;
    }
  });
  const [view, setView] = useState<'landing' | 'login' | 'dashboard'>(() =>
    loadSavedAuthUser() ? 'dashboard' : 'landing'
  );

  const abortMicRef = useRef<(() => void) | null>(null);
  const holdStartTimeRef = useRef<number>(0);
  const spaceHeldRef = useRef(false);
  const ignoreCaptureRef = useRef(false);
  const languageRef = useRef<LanguageCode>(session.language);

  useEffect(() => {
    languageRef.current = session.language;
  }, [session.language]);

  const locale = getLocalePack(session.language);
  const activeCategory: ScreeningCategory = session.counselorCategory || 'general';
  const isEffectiveOnline = isBrowserOnline && !session.simulatedOffline;
  const useCloudPrimary =
    isEffectiveOnline && cloudTurboAvailable && cloudTurboVoiceProvider.isSupported();
  const activeVoiceProvider = useCloudPrimary ? cloudTurboVoiceProvider : streamingVoiceProvider;
  const speechSupported = useMemo(
    () => cloudTurboVoiceProvider.isSupported() || streamingVoiceProvider.isSupported(),
    []
  );

  useEffect(() => {
    let active = true;
    loadSessionFromIndexedDb().then((saved) => {
      if (active) {
        setSession(saved);
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void saveSessionToIndexedDb(session);
  }, [session, hydrated]);

  useEffect(() => {
    let active = true;
    void checkCloudTurboAvailable().then((avail) => {
      if (active) setCloudTurboAvailable(avail);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 1250);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsBrowserOnline(true);
    const onOffline = () => setIsBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const evaluations = useMemo(
    () => evaluateSchemes(session.profile, activeCategory),
    [session.profile, activeCategory]
  );

  const topMatchedSchemes = useMemo(
    () => getTopMatchedSchemes(evaluations, 3),
    [evaluations]
  );

  const topDocs = useMemo(() => extractTopDocuments(evaluations, 5), [evaluations]);

  const latestUserEntry = useMemo(
    () => [...session.transcript].reverse().find((e) => e.speaker === 'user'),
    [session.transcript]
  );

  const hasActiveSession =
    session.transcript.length > 0 ||
    session.profile.familyIncome !== null ||
    session.profile.landholdingAcres !== null ||
    Boolean(session.profile.course) ||
    Boolean(session.profile.tradeType) ||
    Boolean(session.profile.sector);

  const speakAndUpdateState = useCallback(
    (text: string, langCode: LanguageCode, enabled: boolean) => {
      setSpeakingSchemeId(null);
      if (!enabled) {
        stopSpeaking();
        setVoiceState('idle');
        return;
      }
      speakQuestion(
        text,
        langCode,
        () => {
          setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr));
        },
        () => setVoiceState('speaking')
      );
    },
    []
  );

  const handleDocAnswer = useCallback(
    (answer: 'yes' | 'no', langOverride?: LanguageCode) => {
      if (docCheckIndex === null || !topDocs[docCheckIndex]) return;
      const activeLang = langOverride || languageRef.current;
      const currentDoc = topDocs[docCheckIndex];
      const nextStatus: Record<string, DocCheckStatus> = {
        ...docStatus,
        [currentDoc.key]: answer === 'yes' ? 'ready' : 'missing'
      };
      setDocStatus(nextStatus);

      const nextIdx = docCheckIndex + 1;
      if (nextIdx < topDocs.length) {
        setDocCheckIndex(nextIdx);
        const q = buildDocumentQuestion(topDocs[nextIdx].label, activeLang);
        speakAndUpdateState(q, activeLang, session.ttsEnabled);
      } else {
        setDocCheckIndex(null);
        const summary = buildDocReadinessSummary(
          topMatchedSchemes,
          topDocs,
          nextStatus,
          activeLang
        );
        setDocSummaryText(summary);
        speakAndUpdateState(summary, activeLang, session.ttsEnabled);
      }
    },
    [
      docCheckIndex,
      docStatus,
      session.ttsEnabled,
      speakAndUpdateState,
      topDocs,
      topMatchedSchemes
    ]
  );

  const handleRestartDocCheck = useCallback(() => {
    if (topDocs.length === 0) return;
    const activeLang = languageRef.current;
    setDocStatus({});
    setDocSummaryText(null);
    setDocCheckIndex(0);
    const q = buildDocumentQuestion(topDocs[0].label, activeLang);
    speakAndUpdateState(q, activeLang, session.ttsEnabled);
  }, [session.ttsEnabled, speakAndUpdateState, topDocs]);

  const handleEmptyOrMessyCapture = useCallback(() => {
    const activeLang = languageRef.current;
    const repeatMsg = getRepeatPrompt(activeLang);
    setMicError(repeatMsg);
    speakAndUpdateState(repeatMsg, activeLang, session.ttsEnabled);
  }, [session.ttsEnabled, speakAndUpdateState]);

  const processUtterance = useCallback(
    (rawText: string, langTag?: string, confidenceRatio = 0.94) => {
      const text = normalizeSpeechTranscript(rawText);
      if (isMessyOrEmptyTranscript(text)) {
        setInterimText('');
        handleEmptyOrMessyCapture();
        return;
      }

      setMicError(null);

      // Synchronously resolve & lock the effective language before any state/TTS calls
      const effectiveLang = resolveEffectiveLanguage({
        apiLang: langTag,
        transcriptText: text,
        lockedLang: languageRef.current
      });
      languageRef.current = effectiveLang;

      const resolvedLang = langTag || effectiveLang;
      const confPercent = Math.round(confidenceRatio * 100);
      setInterimText('');

      if (docCheckIndex !== null && topDocs[docCheckIndex]) {
        const docReply = parseDocYesNoReply(text);
        if (docReply !== null) {
          const userEntry: TranscriptEntry = {
            id: `u-${Date.now()}`,
            speaker: 'user',
            text,
            timestamp: Date.now(),
            langTag: resolvedLang,
            extractedSlots: [],
            confidence: confPercent
          };
          setSession((prev) => ({
            ...prev,
            language: effectiveLang,
            transcript: [...prev.transcript, userEntry]
          }));
          handleDocAnswer(docReply, effectiveLang);
          return;
        }
      }

      // Post-result voice commands activate ONLY after Top 3 schemes are displayed
      // and neither follow-up questions nor document readiness checks are active.
      if (docCheckIndex === null && !followUpQuestion && topMatchedSchemes.length > 0) {
        const cmd = parsePostResultVoiceCommand(text);
        if (cmd) {
          if (cmd.type === 'start_over') {
            handleStartOver();
            return;
          }
          if (cmd.type === 'read_scheme') {
            const target = topMatchedSchemes[cmd.index] || topMatchedSchemes[0];
            if (target) handleToggleReadAloud(target, effectiveLang);
            return;
          }
          if (cmd.type === 'how_to_apply') {
            const target = topMatchedSchemes[cmd.index] || topMatchedSchemes[0];
            if (target) speakSchemeHowToApply(target, effectiveLang);
            return;
          }
          if (cmd.type === 'share_whatsapp') {
            const waUrl = buildWhatsAppShareUrl({
              citizenName: session.profile.citizenName,
              topSchemes: topMatchedSchemes,
              docs: topDocs,
              docStatus,
              lang: effectiveLang
            });
            window.open(waUrl, '_blank', 'noopener,noreferrer');
            return;
          }
          if (cmd.type === 'print_slip') {
            openPrintableESevaiSlip({
              citizenName: session.profile.citizenName,
              topSchemes: topMatchedSchemes,
              docs: topDocs,
              docStatus,
              lang: effectiveLang
            });
            return;
          }
        }
      }

      setSession((prev) => {
        const activeLocale = getLocalePack(effectiveLang);
        const spokenLangCode = effectiveLang;

        const unconfirmedSlots = (Object.keys(prev.slotConfidence) as SlotKey[]).filter(
          (slot) => {
            const conf = prev.slotConfidence[slot];
            return typeof conf === 'number' && conf < 80 && !prev.confirmedLowConfSlots.includes(slot);
          }
        );

        // If user replies affirmatively ("Yes", "Aamam", "Haan", etc.) to a low-confidence confirmation prompt,
        // confirm the pending low-confidence slot(s) and immediately advance to the next question or final list.
        if (unconfirmedSlots.length > 0 && isAffirmativeReply(text)) {
          const updatedConfidence = { ...prev.slotConfidence };
          unconfirmedSlots.forEach((slot) => {
            updatedConfidence[slot] = 100;
          });
          const nextConfirmedLowConf = [
            ...new Set([...prev.confirmedLowConfSlots, ...unconfirmedSlots])
          ];
          const nextEvals = evaluateSchemes(prev.profile, prev.counselorCategory || 'general');
          const eligibleCount = nextEvals.filter((e) => e.status === 'eligible').length;
          const nextFollowUpObj = buildNextFollowUpQuestion({
            profile: prev.profile,
            slotConfidence: updatedConfidence,
            confirmedLowConfSlots: nextConfirmedLowConf,
            evaluations: nextEvals,
            lang: spokenLangCode
          });

          const replyText =
            nextFollowUpObj?.question ||
            (eligibleCount > 0
              ? `Found ${eligibleCount} eligible scheme${eligibleCount > 1 ? 's' : ''} under ${CATEGORY_LABELS[prev.counselorCategory || 'general']}.`
              : activeLocale.prompts.askConfirm);

          setPendingLowConfSlot(nextFollowUpObj?.pendingLowConfSlot ?? null);
          setActiveFollowUpSlot(nextFollowUpObj?.targetSlot ?? null);
          setFollowUpQuestion(nextFollowUpObj?.question ?? null);
          setFollowUpLang(spokenLangCode);
          const nextDocs = extractTopDocuments(nextEvals, 5);
          const shouldStartDocCheck =
            !nextFollowUpObj?.question &&
            nextDocs.length > 0 &&
            Object.keys(docStatus).length === 0 &&
            docCheckIndex === null;

          if (shouldStartDocCheck) {
            setDocCheckIndex(0);
            const docQ = buildDocumentQuestion(nextDocs[0].label, spokenLangCode);
            speakAndUpdateState(docQ, spokenLangCode, prev.ttsEnabled);
          } else {
            speakAndUpdateState(replyText, spokenLangCode, prev.ttsEnabled);
          }

          const userEntry: TranscriptEntry = {
            id: `u-${Date.now()}`,
            speaker: 'user',
            text,
            timestamp: Date.now(),
            langTag: resolvedLang,
            extractedSlots: [],
            confidence: confPercent
          };

          return {
            ...prev,
            language: spokenLangCode,
            slotConfidence: updatedConfidence,
            confirmedLowConfSlots: nextConfirmedLowConf,
            transcript: [...prev.transcript, userEntry]
          };
        }

        const result = extractSlotsFromUtterance(text, prev.profile, activeFollowUpSlot);

        const hasClearProfileSignal = hasMinimumProfileSignal(
          result.updatedProfile,
          result.detectedCategory ?? 'general'
        );

        // VS-03: Never silently default ambiguous/unrecognized transcripts to Education/Student
        if (
          prev.transcript.length === 0 &&
          result.detectedCategory === null &&
          !hasClearProfileSignal &&
          !result.isResetCommand
        ) {
          const clarifyText =
            spokenLangCode === 'ta'
              ? 'நீங்கள் மாணவர் உதவித்தொகை, விவசாயி திட்டங்கள், கைவினைஞர் கடன், அல்லது பொது நலத் திட்டங்களில் எதைத் தேடுகிறீர்கள்?'
              : spokenLangCode === 'hi'
                ? 'क्या आप छात्रवृत्ति, किसान योजना, कारीगर ऋण, या सामान्य कल्याण योजनाओं की जानकारी चाहते हैं?'
                : 'Are you looking for student scholarships, farmer schemes, artisan loans, or general welfare support?';

          setPendingLowConfSlot(null);
          setActiveFollowUpSlot(null);
          setFollowUpQuestion(clarifyText);
          setFollowUpLang(spokenLangCode);
          speakAndUpdateState(clarifyText, spokenLangCode, prev.ttsEnabled);

          const userEntry: TranscriptEntry = {
            id: `u-${Date.now()}`,
            speaker: 'user',
            text,
            timestamp: Date.now(),
            langTag: resolvedLang,
            extractedSlots: result.extractedSlots,
            confidence: confPercent
          };

          return {
            ...prev,
            language: spokenLangCode,
            counselorCategory: 'general',
            transcript: [...prev.transcript, userEntry]
          };
        }

        const nextCategory: ScreeningCategory =
          result.detectedCategory ??
          (prev.transcript.length === 0 ? 'general' : prev.counselorCategory ?? 'general');

        if (result.isResetCommand) {
          stopSpeaking();
          languageRef.current = 'en';
          setPendingLowConfSlot(null);
          setActiveFollowUpSlot(null);
          setFollowUpQuestion(null);
          setFollowUpLang('en');
          setDocStatus({});
          setDocCheckIndex(null);
          setDocSummaryText(null);
          setVoiceState('idle');
          return {
            ...prev,
            language: 'en',
            counselorCategory: 'student',
            profile: { ...EMPTY_PROFILE },
            slotConfidence: {},
            confirmedLowConfSlots: [],
            isConfirmed: false,
            transcript: []
          };
        }

        const updatedConfidence = { ...prev.slotConfidence };
        result.extractedSlots.forEach((slot) => {
          updatedConfidence[slot] = confPercent;
        });

        const nextConfirmedLowConf = prev.confirmedLowConfSlots.filter(
          (slot) => !result.extractedSlots.includes(slot)
        );
        if (confPercent >= 80) {
          result.extractedSlots.forEach((slot) => {
            if (!nextConfirmedLowConf.includes(slot)) {
              nextConfirmedLowConf.push(slot);
            }
          });
        }

        const hasRemainingLowConf = (Object.keys(updatedConfidence) as SlotKey[]).some((slot) => {
          const conf = updatedConfidence[slot];
          return typeof conf === 'number' && conf < 80 && !nextConfirmedLowConf.includes(slot);
        });

        const nextConfirmed =
          result.isConfirmCommand && !hasRemainingLowConf
            ? true
            : result.extractedSlots.length > 0
              ? false
              : prev.isConfirmed;

        const nextEvals = evaluateSchemes(result.updatedProfile, nextCategory);
        const eligibleCount = nextEvals.filter((e) => e.status === 'eligible').length;
        const almostMatch = nextEvals.find((e) => e.status === 'almost_eligible');
        const nextFollowUpObj = buildNextFollowUpQuestion({
          profile: result.updatedProfile,
          slotConfidence: updatedConfidence,
          confirmedLowConfSlots: nextConfirmedLowConf,
          evaluations: nextEvals,
          lang: spokenLangCode
        });

        let nextFollowUp: string | null = nextFollowUpObj?.question ?? null;
        if (!nextFollowUp && eligibleCount === 0 && almostMatch?.almostEligibleReason) {
          nextFollowUp = `${almostMatch.almostEligibleReason}.`;
        }

        const replyText =
          nextFollowUp ||
          (eligibleCount > 0
            ? buildEligibleIntroSpeech(eligibleCount, spokenLangCode)
            : activeLocale.prompts.askConfirm);

        const nextDocs = extractTopDocuments(nextEvals, 5);
        const shouldStartDocCheck =
          !nextFollowUp &&
          nextDocs.length > 0 &&
          Object.keys(docStatus).length === 0 &&
          docCheckIndex === null;

        setPendingLowConfSlot(nextFollowUpObj?.pendingLowConfSlot ?? null);
        setActiveFollowUpSlot(nextFollowUpObj?.targetSlot ?? null);
        setFollowUpQuestion(nextFollowUp);
        setFollowUpLang(spokenLangCode);

        const userEntry: TranscriptEntry = {
          id: `u-${Date.now()}`,
          speaker: 'user',
          text,
          timestamp: Date.now(),
          langTag: resolvedLang,
          extractedSlots: result.extractedSlots,
          confidence: confPercent
        };

        if (shouldStartDocCheck) {
          setDocCheckIndex(0);
          const docQ = buildDocumentQuestion(nextDocs[0].label, spokenLangCode);
          speakAndUpdateState(docQ, spokenLangCode, prev.ttsEnabled);
        } else {
          speakAndUpdateState(replyText, spokenLangCode, prev.ttsEnabled);
        }

        return {
          ...prev,
          language: spokenLangCode,
          counselorCategory: nextCategory,
          profile: result.updatedProfile,
          slotConfidence: updatedConfidence,
          confirmedLowConfSlots: nextConfirmedLowConf,
          isConfirmed: nextConfirmed,
          transcript: [...prev.transcript, userEntry]
        };
      });
    },
    [docCheckIndex, docStatus, handleDocAnswer, speakAndUpdateState, topDocs]
  );

  const startCapture = useCallback(() => {
    if (voiceState === 'listening') {
      abortMicRef.current?.();
      abortMicRef.current = null;
      setMicVolume(0);
      setVoiceState(useCloudPrimary ? 'processing' : 'idle');
      return;
    }

    ignoreCaptureRef.current = false;
    setSpeakingSchemeId(null);
    stopSpeaking();
    activeVoiceProvider.stopSpeaking();
    setMicError(null);
    setMicVolume(0);
    setVoiceState('listening');
    setInterimText('');

    abortMicRef.current = activeVoiceProvider.startListening({
      lang: locale.meta.speechLang,
      holdToTalk: true,
      onInterim: (text) => setInterimText(text),
      onVolume: (vol) => setMicVolume(vol),
      onFinal: (finalText, confidence, detectedLang) => {
        abortMicRef.current = null;
        setMicVolume(0);
        if (ignoreCaptureRef.current) {
          ignoreCaptureRef.current = false;
          return;
        }
        processUtterance(
          finalText,
          detectedLang || detectTranscriptLanguage(finalText),
          confidence
        );
      },
      onFallbackToLocal: () => setCloudTurboAvailable(false),
      onError: (reason) => {
        abortMicRef.current = null;
        setMicVolume(0);
        setVoiceState('idle');
        if (ignoreCaptureRef.current) {
          ignoreCaptureRef.current = false;
          return;
        }
        if (reason === '__EMPTY_CAPTURE__') {
          handleEmptyOrMessyCapture();
        } else {
          setMicError(reason);
        }
      },
      onEnd: () => {
        abortMicRef.current = null;
        setMicVolume(0);
        setVoiceState((curr) => (curr === 'listening' ? 'idle' : curr));
      }
    });
  }, [
    voiceState,
    useCloudPrimary,
    activeVoiceProvider,
    locale.meta.speechLang,
    handleEmptyOrMessyCapture,
    processUtterance
  ]);

  const handleHoldStart = useCallback(() => {
    if (voiceState !== 'listening') {
      holdStartTimeRef.current = Date.now();
      startCapture();
    }
  }, [startCapture, voiceState]);

  const handleHoldEnd = useCallback(() => {
    if (voiceState === 'listening') {
      const heldMs = Date.now() - holdStartTimeRef.current;
      if (heldMs < 250) {
        ignoreCaptureRef.current = true;
        abortMicRef.current?.();
        abortMicRef.current = null;
        setMicVolume(0);
        setVoiceState('idle');
        setMicError(getHoldHintPrompt(languageRef.current));
        return;
      }
      startCapture();
    }
  }, [startCapture, voiceState]);

  useEffect(() => {
    if (view !== 'dashboard') return;

    const isInteractiveElement = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        el.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isInteractiveElement(e.target)) return;
      e.preventDefault();
      if (!spaceHeldRef.current) {
        spaceHeldRef.current = true;
        handleHoldStart();
      }
    };

    const releaseSpace = (e?: KeyboardEvent) => {
      if (e && e.code !== 'Space') return;
      if (spaceHeldRef.current) {
        if (e) e.preventDefault();
        spaceHeldRef.current = false;
        handleHoldEnd();
      }
    };

    const onBlur = () => releaseSpace();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', releaseSpace);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', releaseSpace);
      window.removeEventListener('blur', onBlur);
    };
  }, [view, handleHoldStart, handleHoldEnd]);

  const handleToggleReadAloud = useCallback(
    (evaluation: SchemeEvaluation, langOverride?: LanguageCode) => {
      const activeLang = langOverride || languageRef.current;
      const { scheme } = evaluation;
      if (speakingSchemeId === scheme.id) {
        stopSpeaking();
        setSpeakingSchemeId(null);
        setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr));
        return;
      }

      const summary = buildSchemeReadAloudSpeech(
        scheme,
        formatInr(scheme.annualBenefitInr),
        activeLang
      );
      speakQuestion(
        summary,
        activeLang,
        () => {
          setSpeakingSchemeId(null);
          setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr));
        },
        () => {
          setSpeakingSchemeId(scheme.id);
          setVoiceState('speaking');
        }
      );
    },
    [speakingSchemeId]
  );

  const speakSchemeHowToApply = useCallback(
    (evaluation: SchemeEvaluation, langOverride?: LanguageCode) => {
      const activeLang = langOverride || languageRef.current;
      const { scheme } = evaluation;
      const text = buildHowToApplySpeech(scheme, activeLang);
      speakQuestion(
        text,
        activeLang,
        () => {
          setSpeakingSchemeId(null);
          setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr));
        },
        () => {
          setSpeakingSchemeId(scheme.id);
          setVoiceState('speaking');
        }
      );
    },
    []
  );

  const handleSampleChip = useCallback(
    (chip: UniversalSampleChip) => {
      stopSpeaking();
      processUtterance(chip.text, chip.tag, 0.95);
    },
    [processUtterance]
  );

  const handleSimulateNoisyInput = useCallback(() => {
    stopSpeaking();
    const noisyKey =
      activeCategory === 'farmer' || activeCategory === 'artisan' ? activeCategory : 'student';
    const noisy = NOISY_INPUT_SAMPLES[noisyKey];
    processUtterance(noisy.text, 'Noisy ASR', noisy.confidence);
  }, [activeCategory, processUtterance]);

  const handleStartOver = useCallback(() => {
    languageRef.current = 'en';
    setSpeakingSchemeId(null);
    stopSpeaking();
    abortMicRef.current?.();
    abortMicRef.current = null;
    setMicVolume(0);
    setVoiceState('idle');
    setInterimText('');
    setMicError(null);
    setPendingLowConfSlot(null);
    setFollowUpQuestion(null);
    setFollowUpLang('en');
    setDocStatus({});
    setDocCheckIndex(null);
    setDocSummaryText(null);
    setSession((prev) => ({
      ...prev,
      language: 'en',
      counselorCategory: 'student',
      profile: {
        ...EMPTY_PROFILE,
        citizenName: authUser?.name || '',
        state: authUser?.state || ''
      },
      slotConfidence: {},
      confirmedLowConfSlots: [],
      transcript: [],
      isConfirmed: false
    }));
  }, [authUser]);

  const handleLoginSuccess = useCallback((user: LocalAuthUser) => {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Ignore quota errors
    }
    setAuthUser(user);
    setView('dashboard');
    setSession((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        citizenName: prev.profile.citizenName || user.name,
        state: prev.profile.state || user.state || ''
      }
    }));
  }, []);

  const handleSignOut = useCallback(() => {
    void signOutFirebase();
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setAuthUser(null);
  }, []);

  const handleConfirm = useCallback(() => {
    setSession((prev) => {
      const activeLocale = getLocalePack(prev.language);
      speakAndUpdateState(
        activeLocale.prompts.confirmed,
        prev.language,
        prev.ttsEnabled
      );
      return {
        ...prev,
        isConfirmed: true
      };
    });
  }, [speakAndUpdateState]);

  const handleDownloadPdf = useCallback(() => {
    const pdfPersona =
      activeCategory === 'farmer' || activeCategory === 'artisan' ? activeCategory : 'student';
    generatePersonaPdf({
      persona: pdfPersona,
      counselorCategory: activeCategory,
      profile: session.profile,
      evaluations,
      counselorQueue: session.counselorQueue
    });
  }, [activeCategory, session.profile, evaluations, session.counselorQueue]);

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    processUtterance(customInput.trim(), undefined, 0.94);
    setCustomInput('');
  };

  const isListening = voiceState === 'listening';
  const hasPendingClarification = useMemo(
    () =>
      pendingLowConfSlot !== null ||
      (Object.keys(session.slotConfidence) as SlotKey[]).some((slot) => {
        const conf = session.slotConfidence[slot];
        return typeof conf === 'number' && conf < 80 && !session.confirmedLowConfSlots.includes(slot);
      }),
    [pendingLowConfSlot, session.slotConfidence, session.confirmedLowConfSlots]
  );
  const canConfirm =
    hasMinimumProfileSignal(session.profile, activeCategory) && !hasPendingClarification;
  const pdfPersona =
    activeCategory === 'farmer' || activeCategory === 'artisan' ? activeCategory : 'student';
  const entranceActive = playEntrance && !showSplash;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {showSplash && (
          <motion.div
            key="vaanisetu-intro-splash"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: 'easeInOut' }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF8F4]"
            aria-hidden="true"
          >
            <motion.img
              src="/vaanisetu-logo.jpg"
              alt="VaaniSetu"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="h-56 w-56 object-contain sm:h-72 sm:w-72"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div id="top" className="relative min-h-screen text-[#141413]">
        <div className={entranceActive ? 'sarvam-ribbon-sweep' : undefined}>
          <AcousticWaveCanvas voiceState={voiceState} />
        </div>

        <div className="relative z-10">
          <AnimatePresence mode="wait">
            {view === 'landing' ? (
              <LandingPage
                onGetStarted={() => {
                  stopSpeaking();
                  setView('login');
                }}
                onTryDemo={() => {
                  stopSpeaking();
                  setView('dashboard');
                }}
              />
            ) : view === 'login' ? (
              <LoginPage
                onSuccess={handleLoginSuccess}
                onContinueGuest={() => setView('dashboard')}
                onGoHome={() => setView('landing')}
              />
            ) : (
              <motion.div
                key="dashboard-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
              >
                <Header
                  isEffectiveOnline={isEffectiveOnline}
                  simulatedOffline={session.simulatedOffline}
                  onToggleSimulatedOffline={() =>
                    setSession((prev) => ({ ...prev, simulatedOffline: !prev.simulatedOffline }))
                  }
                  onSimulateNoisyInput={handleSimulateNoisyInput}
                  onGoHome={handleStartOver}
                  onGoLanding={() => setView('landing')}
                  authUser={authUser}
                  onOpenLogin={() => setView('login')}
                  onSignOut={handleSignOut}
                />

                <AnimatePresence mode="wait">
                  {!hasActiveSession ? (
                    /* STAGE 1 — ANIMATED LIGHT-GLASSMORPHIC VOICE STAGE */
                    <motion.main
                      key="stage-1"
                      initial={{ opacity: 0, y: 14, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.985 }}
                      transition={{ duration: 0.3, ease: 'easeOut' }}
                      className="relative mx-auto flex min-h-[82vh] w-full flex-col items-center justify-center px-4 py-8 text-center"
                    >
                      {/* Floating "Voices of Bharat" Margin Chips (Desktop Only, Viewport-Safe Outer Positioning) */}
                      {MARGIN_VOICE_CHIPS.map((chip, idx) => (
                        <motion.button
                          key={chip.id}
                          type="button"
                          onClick={() => processUtterance(chip.utterance, chip.tag, 0.95)}
                          animate={{ y: [0, -8, 0] }}
                          transition={{
                            duration: chip.duration,
                            delay: chip.delay,
                            repeat: Infinity,
                            ease: 'easeInOut'
                          }}
                          style={entranceActive ? { animationDelay: `${460 + idx * 60}ms` } : undefined}
                          className={`absolute ${chip.positionClass} z-20 hidden xl:flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#141413]/10 bg-white/60 px-4 py-2.5 text-xs shadow-sm backdrop-blur-md transition-all will-change-transform hover:scale-105 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] ${entranceActive ? 'sarvam-chip-stagger' : ''}`}
                        >
                          <span className="font-mono text-[10.5px] font-bold text-[#E85D2A]">
                            {chip.lang}
                          </span>
                          <span className="text-[#57534E]">·</span>
                          <span className="font-medium text-[#141413]">{chip.quote}</span>
                        </motion.button>
                      ))}

                      {/* Sarvam-style ambient terracotta & forest-green radial aura */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute left-1/2 top-1/2 -z-0 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_38%_42%,rgba(232,93,42,0.16),transparent_55%),radial-gradient(circle_at_66%_58%,rgba(21,122,84,0.12),transparent_60%)] blur-2xl sm:h-[580px] sm:w-[580px] ${
                          entranceActive ? 'sarvam-aura-bloom' : ''
                        }`}
                      />

                      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/80 bg-white/45 px-6 py-10 shadow-[0_12px_48px_rgba(20,20,19,0.08)] backdrop-blur-2xl sm:px-10 sm:py-12">
                        {/* Specular top-edge highlight */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
                        />

                        <h1
                          className={`font-serif text-4xl tracking-tight text-[#141413] sm:text-5xl ${
                            entranceActive ? 'sarvam-editorial-reveal' : ''
                          }`}
                        >
                          Speak your need. <span className="italic text-[#E85D2A]">Skip the form.</span>
                        </h1>

                        <p
                          className={`mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#57534E] sm:text-base ${
                            entranceActive ? 'sarvam-editorial-reveal-sub' : ''
                          }`}
                        >
                          Voice-first access to Indian government &amp; civic services — in your language, even offline.
                        </p>

                        {/* Liquid Morphing Voice Orb (Hold-to-Speak) */}
                        <div className={`relative inline-flex items-center justify-center ${entranceActive ? 'sarvam-orb-scale' : ''}`}>
                          {entranceActive && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-10 h-32 w-32 rounded-full border-2 border-[#E85D2A]/45 sarvam-orb-wake-ring"
                            />
                          )}
                          <LiquidVoiceOrb
                            voiceState={voiceState}
                            speechSupported={speechSupported}
                            micVolume={micVolume}
                            onHoldStart={handleHoldStart}
                            onHoldEnd={handleHoldEnd}
                          />
                        </div>

                        {/* Single Clean Hold-to-Speak Helper Line */}
                        <div className="mt-6 flex flex-col items-center">
                          <p className="font-mono text-[11px] font-medium text-[#57534E]">
                            {isListening
                              ? session.language === 'ta'
                                ? 'கேட்கிறது… அனுப்ப விரலை விடவும்'
                                : session.language === 'hi'
                                  ? 'सुन रहा है… भेजने के लिए छोड़ें'
                                  : 'Listening… release to send'
                              : session.language === 'ta'
                                ? 'பேச அழுத்திப் பிடிக்கவும்'
                                : session.language === 'hi'
                                  ? 'बोलने के लिए दबाकर रखें'
                                  : 'Hold to speak'}
                            {!isListening && (
                              <span className="hidden lg:inline">
                                {session.language === 'ta'
                                  ? ' · Space அழுத்திப் பிடிக்கவும்'
                                  : session.language === 'hi'
                                    ? ' · Space दबाकर रखें'
                                    : ' · Or hold Space'}
                              </span>
                            )}
                          </p>
                        </div>

                        {(interimText || micError) && (
                          <div className="mt-4 space-y-2 text-xs font-medium text-[#141413]" aria-live="polite">
                            {micError ? (
                              <p className="text-[#9A3311]">{micError}</p>
                            ) : (
                              <p>“{renderFillerAnnotatedText(interimText)}”</p>
                            )}
                          </div>
                        )}

                        {/* Frosted Glass Single-Line Text Input */}
                        <form
                          onSubmit={handleTextSubmit}
                          className="mx-auto mt-9 flex w-full max-w-lg items-center rounded-full border border-[#141413]/10 bg-white/70 px-4 py-1.5 backdrop-blur-md transition focus-within:border-[#141413]/40 focus-within:bg-white/95"
                        >
                          <input
                            type="text"
                            aria-label="Type what you would say in Tamil, Hindi, or English"
                            value={customInput}
                            onChange={(e) => setCustomInput(e.target.value)}
                            placeholder="Or type what you'd say in Tamil, Hindi, or English..."
                            className="flex-1 bg-transparent py-2 text-sm text-[#141413] placeholder-[#57534E]/70 outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Send"
                            className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#141413] text-[#FAF8F4] transition hover:bg-[#E85D2A]"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </form>

                        {/* 4 Tactile Frosted Glass Sample Chips */}
                        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                          {UNIVERSAL_QUICK_SAMPLES.map((chip, idx) => (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => handleSampleChip(chip)}
                              style={entranceActive ? { animationDelay: `${500 + idx * 60}ms` } : undefined}
                              className={`whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/70 px-3.5 py-1.5 text-xs font-medium text-[#141413] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] ${
                                entranceActive ? 'sarvam-chip-stagger' : ''
                              }`}
                            >
                              {chip.chipLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Grounding Trust Strip Below Center Card */}
                      <div className="mt-8 flex flex-wrap items-center justify-center gap-6 font-mono text-xs text-[#57534E]">
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#157A54]" />
                          Zero-Hallucination Rule Audit
                        </span>
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#C87A14]" />
                          Offline-First (IndexedDB)
                        </span>
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#E85D2A]" />
                          100% Local Rule Engine · Zero User API Keys
                        </span>
                      </div>
                    </motion.main>
                  ) : (
                    /* STAGE 2 — CLEAN RESULTS VIEW (AFTER SPEAKING) */
                    <motion.main
                      key="stage-2"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.25 }}
                      className="mx-auto max-w-3xl space-y-6 px-4 py-8"
                    >
                      {/* Compact Voice Bar */}
                      <section
                        aria-label="Voice Transcript Bar"
                        className="rounded-2xl border border-[#E5E0D5] bg-white p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#F3EFE6] px-3 py-1 font-mono text-[11px] font-bold text-[#141413]">
                            <span className="h-2 w-2 rounded-full bg-[#E85D2A]" />
                            {CATEGORY_LABELS[activeCategory]}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onPointerDown={(e) => {
                                e.currentTarget.setPointerCapture?.(e.pointerId);
                                handleHoldStart();
                              }}
                              onPointerUp={handleHoldEnd}
                              onPointerCancel={handleHoldEnd}
                              onContextMenu={(e) => e.preventDefault()}
                              style={{ touchAction: 'none', WebkitTouchCallout: 'none', userSelect: 'none' }}
                              className={`inline-flex select-none touch-none items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${isListening
                                ? 'bg-[#141413] text-[#FAF8F4]'
                                : 'bg-[#E85D2A] text-white hover:bg-[#d24f20]'
                                }`}
                            >
                              <Mic className="h-3.5 w-3.5" />
                              <span>{isListening ? 'Release to send' : 'Hold to speak'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={handleStartOver}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/20 bg-white px-4 py-2 text-xs font-bold text-[#141413] shadow-sm transition hover:border-[#E85D2A] hover:bg-[#E85D2A] hover:text-white"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Start over</span>
                            </button>
                          </div>
                        </div>

                        {micError && (
                          <div className="mt-3 space-y-2" role="status">
                            <p className="text-xs font-medium text-[#9A3311]">{micError}</p>
                          </div>
                        )}

                        {(interimText || latestUserEntry?.text) && (
                          <p className="mt-3 text-sm leading-relaxed text-[#141413]" aria-live="polite">
                            “{renderFillerAnnotatedText(interimText || latestUserEntry?.text || '')}”
                          </p>
                        )}

                        {!followUpQuestion &&
                          docCheckIndex === null &&
                          topMatchedSchemes.length > 0 && (
                            <p className="mt-2 font-mono text-[10.5px] text-[#57534E]">
                              {session.language === 'ta'
                                ? 'சொல்லிப் பாருங்கள்: "முதல் திட்டம் படி" • "எப்படி விண்ணப்பிக்க" • "WhatsApp அனுப்பு" • "புதிதாக"'
                                : session.language === 'hi'
                                  ? 'बोलकर देखें: "पहली योजना पढ़ो" • "आवेदन कैसे" • "WhatsApp भेजो" • "फिर से शुरू"'
                                  : 'Try saying: "Read scheme 1" • "How to apply" • "Share on WhatsApp" • "Start over"'}
                            </p>
                          )}

                        <form onSubmit={handleTextSubmit} className="mt-3 flex items-center gap-2 border-t border-[#E5E0D5] pt-3">
                          <input
                            type="text"
                            aria-label="Add more details by typing"
                            value={customInput}
                            onChange={(e) => setCustomInput(e.target.value)}
                            placeholder="Add more details (e.g., age, state, income)..."
                            className="flex-1 bg-transparent text-xs text-[#141413] placeholder-[#57534E]/65 outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Update details"
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#141413] px-3 py-1 text-[11px] font-bold text-[#FAF8F4] transition hover:bg-[#E85D2A]"
                          >
                            <span>Update</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </form>
                      </section>

              {/* Clean Voice-First Spoken Question Card */}
              {followUpQuestion && (
                <section
                  aria-label="Spoken Question"
                  data-pending-slot={pendingLowConfSlot || undefined}
                  className="rounded-3xl border border-[#E85D2A]/35 bg-white p-6 shadow-sm"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E85D2A]">
                        {voiceState === 'speaking' ? (
                          <>
                            <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#E85D2A]" />
                            <span>Speaking Question...</span>
                          </>
                        ) : (
                          <>
                            <span className="h-2.5 w-2.5 rounded-full bg-[#E85D2A]" />
                            <span>Voice Assistant Question</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          stopSpeaking();
                          setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr));
                          setSession((prev) => ({ ...prev, ttsEnabled: !prev.ttsEnabled }));
                        }}
                        aria-pressed={!session.ttsEnabled}
                        title={session.ttsEnabled ? 'Mute voice' : 'Unmute voice'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#141413]/15 bg-[#FAF8F4] text-[#57534E] transition hover:border-[#141413] hover:text-[#141413]"
                      >
                        {session.ttsEnabled ? (
                          <Volume2 className="h-4 w-4 text-[#157A54]" />
                        ) : (
                          <VolumeX className="h-4 w-4 text-[#9A3311]" />
                        )}
                      </button>
                    </div>

                    <p className="font-serif text-xl leading-snug text-[#141413] sm:text-2xl">
                      {followUpQuestion}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                          handleHoldStart();
                        }}
                        onPointerUp={handleHoldEnd}
                        onPointerCancel={handleHoldEnd}
                        onContextMenu={(e) => e.preventDefault()}
                        style={{ touchAction: 'none', WebkitTouchCallout: 'none', userSelect: 'none' }}
                        className="inline-flex min-h-[44px] select-none touch-none items-center gap-2 whitespace-nowrap rounded-full bg-[#E85D2A] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#d24f20]"
                      >
                        <Mic className="h-4 w-4" />
                        <span>{isListening ? 'Release to send' : 'Hold to reply'}</span>
                      </button>

                      {pendingLowConfSlot !== null && (
                        <button
                          type="button"
                          onClick={() => processUtterance('Yes', undefined, 0.96)}
                          className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-[#157A54] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#116344]"
                        >
                          <Check className="h-4 w-4" />
                          <span>Yes, Confirm</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => speakAndUpdateState(followUpQuestion, followUpLang, true)}
                        className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-[#141413]/20 bg-[#FAF8F4] px-5 py-2.5 text-sm font-bold text-[#141413] transition hover:border-[#141413] hover:bg-white"
                      >
                        <Volume2 className="h-4 w-4 text-[#E85D2A]" />
                        <span>Replay</span>
                      </button>
                    </div>
                  </div>
                </section>
              )}

                      {hasPendingClarification ? (
                        <section
                          aria-label="Awaiting Confirmation"
                          className="rounded-3xl border border-[#C87A14]/40 bg-white p-6 shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#C87A14]">
                              <Lock className="h-4 w-4" />
                              <span>Awaiting Confirmation</span>
                            </div>
                            <span className="rounded-full bg-[#C87A14]/10 px-3 py-1 font-mono text-[11px] font-bold text-[#9A3311]">
                              Provisional Lock
                            </span>
                          </div>
                          <h3 className="mt-3 font-serif text-xl text-[#141413] sm:text-2xl">
                            Eligibility audit &amp; Civic Pass locked until detail is confirmed
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                            We detected a low-confidence value from noisy speech. Confirm with{' '}
                            <span className="font-semibold text-[#141413]">Yes, Confirm</span> or say
                            the corrected detail above to unlock verified scheme counts and your
                            Civic Pass.
                          </p>
                        </section>
                      ) : (
                        <>
                          {/* Voice-First Document Readiness Check & Summary */}
                          <DocumentReadinessCard
                            docs={topDocs}
                            docStatus={docStatus}
                            currentDocIndex={docCheckIndex}
                            questionText={
                              docCheckIndex !== null && topDocs[docCheckIndex]
                                ? buildDocumentQuestion(topDocs[docCheckIndex].label, session.language)
                                : null
                            }
                            summaryText={docSummaryText}
                            topSchemes={topMatchedSchemes}
                            language={session.language}
                            citizenName={session.profile.citizenName}
                            isListening={isListening}
                            isSpeaking={voiceState === 'speaking'}
                            onAnswer={handleDocAnswer}
                            onReplay={() => {
                              if (docCheckIndex !== null && topDocs[docCheckIndex]) {
                                const q = buildDocumentQuestion(
                                  topDocs[docCheckIndex].label,
                                  session.language
                                );
                                speakAndUpdateState(q, session.language, true);
                              } else if (docSummaryText) {
                                speakAndUpdateState(docSummaryText, session.language, true);
                              }
                            }}
                            onHoldStart={handleHoldStart}
                            onHoldEnd={handleHoldEnd}
                            onRestartCheck={handleRestartDocCheck}
                          />

                          {/* Zero-Hallucination Eligibility Audit List */}
                          <ScholarshipResults
                            evaluations={evaluations}
                            language={session.language}
                            speakingSchemeId={speakingSchemeId}
                            onToggleReadAloud={handleToggleReadAloud}
                            docStatus={docStatus}
                            topSchemeIds={topMatchedSchemes.map((e) => e.scheme.id)}
                          />

                          {/* Verified Civic Pass Card */}
                          <VerificationExportCard
                            persona={pdfPersona}
                            categoryLabel={CATEGORY_LABELS[activeCategory]}
                            profile={session.profile}
                            evaluations={evaluations}
                            isConfirmed={session.isConfirmed}
                            canConfirm={canConfirm}
                            locale={locale}
                            onConfirm={handleConfirm}
                            onDownloadPdf={handleDownloadPdf}
                          />
                        </>
                      )}
                    </motion.main>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
