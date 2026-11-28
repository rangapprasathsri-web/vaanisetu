import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowRight,
  Mic,
  Pencil,
  RotateCcw,
  Volume2,
  VolumeX
} from 'lucide-react';
import { AcousticWaveCanvas } from './components/AcousticWaveCanvas';
import { Header, LocalAuthUser } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { LiquidVoiceOrb } from './components/LiquidVoiceOrb';
import { LiveProfileForm } from './components/LiveProfileForm';
import { LoginPage } from './components/LoginPage';
import { ScholarshipResults } from './components/ScholarshipResults';
import { VerificationExportCard } from './components/VerificationExportCard';
import { evaluateSchemes, hasMinimumProfileSignal } from './engine/eligibilityEngine';
import { extractSlotsFromUtterance } from './engine/slotExtractor';
import {
  LOCALE_PACKS,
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
  createVoiceProvider,
  detectTranscriptLanguage,
  normalizeSpeechTranscript,
  VoiceEngineKind
} from './services/voiceProvider';
import {
  mapDetectedLangToCode,
  speakQuestion,
  stopSpeaking
} from './utils/speakText';
import {
  CitizenProfile,
  LanguageCode,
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

const PENDING_FIELD_LABELS: Record<string, { en: string; ta: string; hi: string }> = {
  state: { en: 'state', ta: 'மாநிலம்', hi: 'राज्य' },
  income: { en: 'annual family income', ta: 'குடும்ப ஆண்டு வருமானம்', hi: 'वार्षिक पारिवारिक आय' },
  marks: { en: 'exam marks percentage', ta: 'மதிப்பெண் சதவீதம்', hi: 'परीक्षा प्रतिशत' },
  category: { en: 'social category', ta: 'சமூகப் பிரிவு', hi: 'सामाजिक श्रेणी' },
  gender: { en: 'gender', ta: 'பாலினம்', hi: 'लिंग' },
  landholding: { en: 'landholding in acres', ta: 'நில அளவு', hi: 'भूमि क्षेत्रफल' },
  crop: { en: 'crop type', ta: 'பயிர் வகை', hi: 'फसल का प्रकार' },
  trade: { en: 'trade or business type', ta: 'தொழில் வகை', hi: 'व्यवसाय का प्रकार' },
  age: { en: 'age', ta: 'வயது', hi: 'आयु' },
  govt_school: {
    en: 'government school background',
    ta: 'அரசுப் பள்ளி விவரம்',
    hi: 'सरकारी स्कूल की जानकारी'
  },
  first_gen: {
    en: 'first-generation graduate status',
    ta: 'முதல் தலைமுறை பட்டதாரி விவரம்',
    hi: 'पहली पीढ़ी के स्नातक की स्थिति'
  }
};

const FIELD_PRIORITY = ['state', 'income', 'marks', 'category', 'gender'];

/** Build a concise multilingual follow-up question for the top 1-2 missing fields of partially eligible schemes. */
function buildPendingFollowUp(
  evaluations: ReturnType<typeof evaluateSchemes>,
  lang: 'en' | 'ta' | 'hi'
): string | null {
  const potential = evaluations.filter((e) => e.status === 'potential');
  if (potential.length === 0) return null;

  const missingIds = new Set<string>();
  for (const ev of potential.slice(0, 4)) {
    for (const check of ev.ruleChecks) {
      if (check.passed === null && PENDING_FIELD_LABELS[check.id]) {
        missingIds.add(check.id);
      }
    }
  }
  if (missingIds.size === 0) return null;

  const ordered = [...missingIds].sort((a, b) => {
    const ia = FIELD_PRIORITY.indexOf(a);
    const ib = FIELD_PRIORITY.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  const topFields = ordered.slice(0, 2).map((id) => PENDING_FIELD_LABELS[id][lang]);

  if (lang === 'ta') {
    const joined = topFields.length === 2 ? `${topFields[0]} மற்றும் ${topFields[1]}` : topFields[0];
    return `பொருந்தும் ${potential.length} திட்டங்களை உறுதிப்படுத்த, உங்கள் ${joined} விவரங்களைக் கூறவும்.`;
  }
  if (lang === 'hi') {
    const joined = topFields.length === 2 ? `${topFields[0]} और ${topFields[1]}` : topFields[0];
    return `मिलान करने वाली ${potential.length} योजनाओं की पुष्टि के लिए, कृपया अपनी ${joined} बताएं।`;
  }
  const joined = topFields.length === 2 ? `${topFields[0]} and ${topFields[1]}` : topFields[0];
  return `Found ${potential.length} matching scheme${potential.length > 1 ? 's' : ''}. Please share your ${joined} to confirm eligibility.`;
}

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
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngineKind>('streaming');
  const [cloudTurboAvailable, setCloudTurboAvailable] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [recentlyUpdatedSlots, setRecentlyUpdatedSlots] = useState<SlotKey[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [showEditDrawer, setShowEditDrawer] = useState(false);
  const [followUpQuestion, setFollowUpQuestion] = useState<string | null>(null);
  const [followUpLang, setFollowUpLang] = useState<LanguageCode>('en');
  const [authUser, setAuthUser] = useState<LocalAuthUser | null>(() => loadSavedAuthUser());
  const [view, setView] = useState<'landing' | 'login' | 'dashboard'>(() =>
    loadSavedAuthUser() ? 'dashboard' : 'landing'
  );

  const abortMicRef = useRef<(() => void) | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const locale = LOCALE_PACKS[session.language];
  const activeVoiceProvider = useMemo(() => createVoiceProvider(voiceEngine), [voiceEngine]);
  const speechSupported = useMemo(() => activeVoiceProvider.isSupported(), [activeVoiceProvider]);
  const activeCategory: ScreeningCategory = session.counselorCategory || 'general';
  const isEffectiveOnline = isBrowserOnline && !session.simulatedOffline;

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

  const triggerSlotPulse = useCallback((slots: SlotKey[]) => {
    if (slots.length === 0) return;
    setRecentlyUpdatedSlots(slots);
    if (pulseTimerRef.current) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setRecentlyUpdatedSlots([]);
    }, 1400);
  }, []);

  const speakAndUpdateState = useCallback(
    (text: string, langCode: LanguageCode, enabled: boolean) => {
      if (!enabled) {
        stopSpeaking();
        setVoiceState('idle');
        return;
      }
      speakQuestion(
        text,
        langCode,
        () => setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr)),
        () => setVoiceState('speaking')
      );
    },
    []
  );

  const processUtterance = useCallback(
    (rawText: string, langTag?: string, confidenceRatio = 0.94) => {
      const text = normalizeSpeechTranscript(rawText);
      if (!text) return;

      const resolvedLang = langTag || detectTranscriptLanguage(text);
      const confPercent = Math.round(confidenceRatio * 100);
      setInterimText('');

      setSession((prev) => {
        const activeLocale = LOCALE_PACKS[prev.language];
        const result = extractSlotsFromUtterance(text, prev.profile);

        const nextCategory: ScreeningCategory =
          result.detectedCategory ?? prev.counselorCategory ?? 'general';

          if (result.isResetCommand) {
            stopSpeaking();
            setFollowUpQuestion(null);
            setVoiceState('idle');
            return {
              ...prev,
              counselorCategory: 'student',
              profile: { ...EMPTY_PROFILE },
              slotConfidence: {},
              confirmedLowConfSlots: [],
              isConfirmed: false,
              transcript: []
            };
          }

        triggerSlotPulse(result.extractedSlots);

        const updatedConfidence = { ...prev.slotConfidence };
        result.extractedSlots.forEach((slot) => {
          updatedConfidence[slot] = confPercent;
        });

        const nextConfirmedLowConf = prev.confirmedLowConfSlots.filter(
          (slot) => !result.extractedSlots.includes(slot)
        );

        const hasUnconfirmedLowConf =
          confPercent < 80 && result.extractedSlots.length > 0;

        const nextConfirmed =
          result.isConfirmCommand && !hasUnconfirmedLowConf
            ? true
            : result.extractedSlots.length > 0
              ? false
              : prev.isConfirmed;

          const spokenLangCode = mapDetectedLangToCode(resolvedLang, prev.language);
        const nextEvals = evaluateSchemes(result.updatedProfile, nextCategory);
        const eligibleCount = nextEvals.filter((e) => e.status === 'eligible').length;
        const almostMatch = nextEvals.find((e) => e.status === 'almost_eligible');
        const pendingFollowUp = buildPendingFollowUp(nextEvals, spokenLangCode);

        let replyText =
          eligibleCount > 0
            ? `Found ${eligibleCount} eligible scheme${eligibleCount > 1 ? 's' : ''} under ${CATEGORY_LABELS[nextCategory]}.`
            : pendingFollowUp || activeLocale.prompts.askConfirm;
          let nextFollowUp: string | null =
            eligibleCount === 0 ? pendingFollowUp || activeLocale.prompts.askConfirm : null;

          if (hasUnconfirmedLowConf) {
            replyText = `Low audio clarity (${confPercent}% confidence). Please confirm highlighted fields.`;
            nextFollowUp = replyText;
          } else if (eligibleCount === 0 && pendingFollowUp) {
            replyText = pendingFollowUp;
            nextFollowUp = pendingFollowUp;
          } else if (almostMatch?.almostEligibleReason) {
            replyText = `${almostMatch.almostEligibleReason}.`;
            nextFollowUp = replyText;
          }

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

          speakAndUpdateState(replyText, spokenLangCode, prev.ttsEnabled);

        return {
          ...prev,
          counselorCategory: nextCategory,
          profile: result.updatedProfile,
          slotConfidence: updatedConfidence,
          confirmedLowConfSlots: nextConfirmedLowConf,
          isConfirmed: nextConfirmed,
          transcript: [...prev.transcript, userEntry]
        };
      });
    },
    [speakAndUpdateState, triggerSlotPulse]
  );

  const startCapture = useCallback(() => {
    if (voiceState === 'listening') {
      abortMicRef.current?.();
      abortMicRef.current = null;
      setVoiceState(voiceEngine === 'cloud-turbo' ? 'processing' : 'idle');
      return;
    }

    stopSpeaking();
    activeVoiceProvider.stopSpeaking();
    setMicError(null);
    setVoiceState('listening');
    setInterimText('');

    abortMicRef.current = activeVoiceProvider.startListening({
      lang: locale.meta.speechLang,
      onInterim: (text) => setInterimText(text),
      onFinal: (finalText, confidence, detectedLang) => {
        abortMicRef.current = null;
        processUtterance(
          finalText,
          detectedLang || detectTranscriptLanguage(finalText),
          confidence
        );
      },
      onError: (reason) => {
        abortMicRef.current = null;
        setVoiceState('idle');
        setMicError(reason);
      },
      onEnd: () => {
        abortMicRef.current = null;
        setVoiceState((curr) => (curr === 'listening' ? 'idle' : curr));
      }
    });
  }, [
    voiceState,
    voiceEngine,
    activeVoiceProvider,
    locale.meta.speechLang,
    processUtterance
  ]);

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

  const handleUpdateField = useCallback(
    <K extends keyof CitizenProfile>(field: K, value: CitizenProfile[K]) => {
      setSession((prev) => ({
        ...prev,
        isConfirmed: false,
        slotConfidence: {
          ...prev.slotConfidence,
          [field]: 100
        },
        confirmedLowConfSlots: [...new Set([...prev.confirmedLowConfSlots, field as SlotKey])],
        profile: {
          ...prev.profile,
          [field]: value
        }
      }));
    },
    []
  );

  const handleConfirmLowConfSlot = useCallback((slot: SlotKey) => {
    setSession((prev) => ({
      ...prev,
      slotConfidence: {
        ...prev.slotConfidence,
        [slot]: 100
      },
      confirmedLowConfSlots: [...new Set([...prev.confirmedLowConfSlots, slot])]
    }));
  }, []);

  const handleStartOver = useCallback(() => {
    stopSpeaking();
    abortMicRef.current?.();
    abortMicRef.current = null;
    setVoiceState('idle');
    setInterimText('');
    setMicError(null);
    setShowEditDrawer(false);
    setFollowUpQuestion(null);
    setSession((prev) => ({
      ...prev,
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
      const activeLocale = LOCALE_PACKS[prev.language];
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
  const canConfirm = hasMinimumProfileSignal(session.profile, activeCategory);
  const pdfPersona =
    activeCategory === 'farmer' || activeCategory === 'artisan' ? activeCategory : 'student';

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="relative min-h-screen text-[#141413]">
        <AcousticWaveCanvas voiceState={voiceState} />

        <div className="relative z-10">
          <AnimatePresence mode="wait">
            {view === 'landing' ? (
              <LandingPage
                language={session.language}
                onLanguageChange={(lang: LanguageCode) =>
                  setSession((prev) => ({ ...prev, language: lang }))
                }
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
                  language={session.language}
                  onLanguageChange={(lang: LanguageCode) =>
                    setSession((prev) => ({ ...prev, language: lang }))
                  }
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
                      {MARGIN_VOICE_CHIPS.map((chip) => (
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
                          className={`absolute ${chip.positionClass} z-20 hidden xl:flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-2xl border border-[#141413]/10 bg-white/60 px-4 py-2.5 text-xs shadow-sm backdrop-blur-md transition-all will-change-transform hover:scale-105 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]`}
                        >
                          <span className="font-mono text-[10.5px] font-bold text-[#E85D2A]">
                            {chip.lang}
                          </span>
                          <span className="text-[#57534E]">·</span>
                          <span className="font-medium text-[#141413]">{chip.quote}</span>
                        </motion.button>
                      ))}

                      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-white/80 bg-white/45 px-6 py-10 shadow-[0_12px_48px_rgba(20,20,19,0.08)] backdrop-blur-2xl sm:px-10 sm:py-12">
                        {/* Specular top-edge highlight */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
                        />

                        <h1 className="font-serif text-4xl tracking-tight text-[#141413] sm:text-5xl">
                          Speak your need. <span className="italic text-[#E85D2A]">Skip the form.</span>
                        </h1>

                        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#57534E] sm:text-base">
                          Voice-first access to Indian government &amp; civic services — in your language, even offline.
                        </p>

                        {/* Liquid Morphing Voice Orb */}
                        <LiquidVoiceOrb
                          voiceState={voiceState}
                          speechSupported={speechSupported}
                          onClick={startCapture}
                        />

                        {/* Read-Only Auto-Detect Status + Optional Cloud Turbo Toggle */}
                        <div className="mt-6 flex flex-col items-center gap-2.5">
                          <p className="font-mono text-[11px] font-medium text-[#57534E]">
                            Auto-detects Tamil, Hindi &amp; English
                          </p>

                          {cloudTurboAvailable && (
                            <div
                              role="group"
                              aria-label="Transcription Engine"
                              className="inline-flex items-center rounded-full border border-[#141413]/10 bg-white/70 p-0.5 backdrop-blur-md"
                            >
                              <button
                                type="button"
                                onClick={() => setVoiceEngine('streaming')}
                                aria-pressed={voiceEngine === 'streaming'}
                                className={`whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition ${voiceEngine === 'streaming'
                                  ? 'bg-[#141413] text-[#FAF8F4]'
                                  : 'text-[#57534E]'
                                  }`}
                              >
                                Instant Streaming
                              </button>
                              <button
                                type="button"
                                onClick={() => setVoiceEngine('cloud-turbo')}
                                aria-pressed={voiceEngine === 'cloud-turbo'}
                                className={`whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition ${voiceEngine === 'cloud-turbo'
                                  ? 'bg-[#E85D2A] text-white'
                                  : 'text-[#57534E]'
                                  }`}
                              >
                                Cloud Turbo
                              </button>
                            </div>
                          )}

                          {isListening && (
                            <button
                              type="button"
                              onClick={startCapture}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#141413] px-4 py-1.5 font-mono text-[11px] font-bold text-[#FAF8F4] shadow-sm transition hover:bg-[#E85D2A]"
                            >
                              <span>Done Speaking · Process</span>
                            </button>
                          )}
                        </div>

                        {(interimText || micError) && (
                          <p className="mt-4 text-xs font-medium text-[#141413]" aria-live="polite">
                            {micError ? (
                              <span className="text-[#9A3311]">{micError}</span>
                            ) : (
                              <span>“{renderFillerAnnotatedText(interimText)}”</span>
                            )}
                          </p>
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
                          {UNIVERSAL_QUICK_SAMPLES.map((chip) => (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => handleSampleChip(chip)}
                              className="whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/70 px-3.5 py-1.5 text-xs font-medium text-[#141413] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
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
                          100% Local · Zero API Keys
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
                            {latestUserEntry?.langTag && (
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#157A54]/25 bg-[#157A54]/8 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[#157A54]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#157A54]" />
                                Detected: {latestUserEntry.langTag}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={startCapture}
                              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${isListening
                                ? 'bg-[#141413] text-[#FAF8F4]'
                                : 'bg-[#E85D2A] text-white hover:bg-[#d24f20]'
                                }`}
                            >
                              <Mic className="h-3.5 w-3.5" />
                              <span>{isListening ? 'Done Speaking' : 'Speak more'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setShowEditDrawer((v) => !v)}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#141413] transition hover:border-[#141413]"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>{showEditDrawer ? 'Done editing' : 'Edit details'}</span>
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
                          <p className="mt-3 text-xs font-medium text-[#9A3311]" role="status">
                            {micError}
                          </p>
                        )}

                        {(interimText || latestUserEntry?.text) && (
                          <p className="mt-3 text-sm leading-relaxed text-[#141413]" aria-live="polite">
                            “{renderFillerAnnotatedText(interimText || latestUserEntry?.text || '')}”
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

                      {/* Extracted Profile Strip (Only extracted fields, zero empty pills) */}
                      <LiveProfileForm
                        activeCategory={activeCategory}
                        profile={session.profile}
                        recentlyUpdatedSlots={recentlyUpdatedSlots}
                        slotConfidence={session.slotConfidence}
                        confirmedLowConfSlots={session.confirmedLowConfSlots}
                        showEditDrawer={showEditDrawer}
                        onUpdateField={handleUpdateField}
                        onConfirmLowConfSlot={handleConfirmLowConfSlot}
                      />

              {/* Auto-Spoken Follow-Up Assistant Strip */}
              {followUpQuestion && (
                <section
                  aria-label="Follow-up Voice Assistant"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E85D2A]/30 bg-[#E85D2A]/8 px-5 py-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#E85D2A]">
                      {voiceState === 'speaking' ? (
                        <>
                          <span className="h-2 w-2 animate-ping rounded-full bg-[#E85D2A]" />
                          <span>Speaking...</span>
                        </>
                      ) : (
                        <>
                          <span className="h-2 w-2 rounded-full bg-[#E85D2A]" />
                          <span>Follow-Up Question</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-medium text-[#141413]">{followUpQuestion}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakAndUpdateState(followUpQuestion, followUpLang, true)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/15 bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#141413] transition hover:border-[#141413]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#E85D2A]" />
                      <span>Replay</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setVoiceState((curr) => (curr === 'speaking' ? 'idle' : curr));
                        setSession((prev) => ({ ...prev, ttsEnabled: !prev.ttsEnabled }));
                      }}
                      aria-pressed={!session.ttsEnabled}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/15 bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-[#57534E] transition hover:border-[#141413] hover:text-[#141413]"
                    >
                      {session.ttsEnabled ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" />
                          <span>Mute</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Unmute</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={startCapture}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E85D2A] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#d24f20]"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{isListening ? 'Done Speaking' : 'Reply by Voice'}</span>
                    </button>
                  </div>
                </section>
              )}

                      {/* Zero-Hallucination Eligibility Audit List */}
                      <ScholarshipResults evaluations={evaluations} />

                      {/* Verified Civic Pass Card */}
                      <VerificationExportCard
                        persona={pdfPersona}
                        profile={session.profile}
                        evaluations={evaluations}
                        isConfirmed={session.isConfirmed}
                        canConfirm={canConfirm}
                        locale={locale}
                        onConfirm={handleConfirm}
                        onDownloadPdf={handleDownloadPdf}
                      />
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
