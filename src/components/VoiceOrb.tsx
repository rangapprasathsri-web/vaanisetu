import { Fragment, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, AudioWaveform, Mic, MicOff, Send, Sparkles, Volume2 } from 'lucide-react';
import { LocalePack } from '../locales';
import { CitizenProfile, TranscriptEntry, VoiceState } from '../types';

interface VoiceOrbProps {
  voiceState: VoiceState;
  interimText: string;
  latestUserEntry?: TranscriptEntry;
  profile: CitizenProfile;
  speechSupported: boolean;
  micError: string | null;
  providerName: string;
  locale: LocalePack;
  onOrbClick: () => void;
  onSimulateNoisyInput: () => void;
  onRunCustomText: (text: string) => void;
}

const EQUALIZER_BARS = [0.45, 0.9, 1.0, 0.7, 0.5, 0.85, 0.4];
const FILLER_REGEX = /^(\s*)(um+|uh+|ah+|er+|like|basically|actually|noise\.{0,3}|maybe)(\s*[,!.]*)$/i;

export function formatVoiceTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function renderFillerAnnotatedText(raw: string) {
  const tokens = raw.split(/(\s+)/);
  return tokens.map((tok, i) => {
    if (FILLER_REGEX.test(tok.trim())) {
      return (
        <span
          key={i}
          className="mx-0.5 rounded bg-[#E5E0D5]/70 px-1 text-[#57534E] line-through opacity-50"
        >
          {tok}
        </span>
      );
    }
    return <Fragment key={i}>{tok}</Fragment>;
  });
}

function buildExtractedMeaning(profile: CitizenProfile, latestUserEntry?: TranscriptEntry): string {
  const parts: string[] = [];
  if (profile.citizenName) parts.push(`Name: ${profile.citizenName}`);
  if (profile.landholdingAcres !== null) parts.push(`${profile.landholdingAcres} acres`);
  if (profile.cropType) parts.push(profile.cropType);
  if (profile.courseLabel) parts.push(profile.courseLabel);
  if (profile.tradeType) parts.push(`Trade: ${profile.tradeType}`);
  if (profile.age !== null) parts.push(`Age ${profile.age}`);
  if (profile.state) parts.push(profile.state);
  if (profile.category) parts.push(profile.category);
  if (profile.marksPercent !== null) parts.push(`${profile.marksPercent}% marks`);
  if (profile.familyIncome !== null) {
    parts.push(`Income Rs. ${new Intl.NumberFormat('en-IN').format(profile.familyIncome)}`);
  }
  if (profile.familyInGovtService !== null) {
    parts.push(profile.familyInGovtService ? 'Govt employee in family' : 'No govt employee in family');
  }

  if (parts.length > 0) return parts.join(' · ');
  if (latestUserEntry?.extractedSlots?.length) {
    return `Updated: ${latestUserEntry.extractedSlots.join(', ')}`;
  }
  return 'Awaiting voice input — filler words are automatically stripped into structured citizen fields.';
}

export function VoiceOrb({
  voiceState,
  interimText,
  latestUserEntry,
  profile,
  speechSupported,
  micError,
  providerName,
  locale,
  onOrbClick,
  onSimulateNoisyInput,
  onRunCustomText
}: VoiceOrbProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(8);
  const [customUtterance, setCustomUtterance] = useState('');
  const isListening = voiceState === 'listening';
  const isBusy = voiceState === 'processing' || voiceState === 'speaking';

  useEffect(() => {
    if (!isListening) return;
    setElapsedSeconds(1);
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isListening]);

  const rawTranscriptText = interimText || latestUserEntry?.text || '';
  const extractedMeaning = buildExtractedMeaning(profile, latestUserEntry);

  const statusLabel = isListening
    ? locale.ui.listeningText
    : voiceState === 'processing'
      ? locale.ui.processingText
      : voiceState === 'speaking'
        ? locale.ui.speakingText
        : locale.ui.tapToSpeak;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUtterance.trim()) return;
    onRunCustomText(customUtterance.trim());
    setCustomUtterance('');
  };

  return (
    <section aria-label="Voice Stage" className="space-y-4">
      {/* Tactile Circular Voice Mic + Simulate Noisy Input */}
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative flex items-center justify-center">
          {isListening && (
            <>
              <motion.span
                aria-hidden="true"
                className="absolute h-20 w-20 rounded-full bg-[#E85D2A]/25"
                animate={{ scale: [1, 1.45, 1], opacity: [0.65, 0, 0.65] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
              />
              <motion.span
                aria-hidden="true"
                className="absolute h-20 w-20 rounded-full border border-[#E85D2A]/40"
                animate={{ scale: [1, 1.7, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ duration: 1.6, delay: 0.35, repeat: Infinity, ease: 'easeOut' }}
              />
            </>
          )}

          <motion.button
            type="button"
            onClick={onOrbClick}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            aria-label={statusLabel}
            className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full shadow-editorial transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] ${
              isListening
                ? 'bg-[#141413] text-[#FAF8F4]'
                : 'bg-[#E85D2A] text-white hover:bg-[#d24f20]'
            }`}
          >
            {isListening ? (
              <div className="flex h-6 items-center gap-1">
                {EQUALIZER_BARS.map((h, i) => (
                  <motion.span
                    key={i}
                    className="w-1 rounded-full bg-[#FAF8F4]"
                    style={{ height: 18 * h }}
                    animate={{ scaleY: [0.4, 1.35, 0.5, 1.15, 0.4] }}
                    transition={{
                      duration: 0.85,
                      delay: i * 0.08,
                      repeat: Infinity,
                      ease: 'easeInOut'
                    }}
                  />
                ))}
              </div>
            ) : voiceState === 'speaking' ? (
              <Volume2 className="h-7 w-7 animate-pulse" />
            ) : voiceState === 'processing' ? (
              <Sparkles className="h-7 w-7 animate-spin" />
            ) : speechSupported ? (
              <Mic className="h-7 w-7" />
            ) : (
              <MicOff className="h-7 w-7" />
            )}
          </motion.button>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#141413]">
              {isListening ? 'Listening… Tap to stop' : statusLabel}
            </span>
            <span className="whitespace-nowrap rounded-full border border-[#E5E0D5] bg-[#F3EFE6] px-2 py-0.5 font-mono text-[10px] font-medium text-[#57534E]">
              {formatVoiceTimer(elapsedSeconds)}
            </span>
          </div>

          <button
            type="button"
            onClick={onSimulateNoisyInput}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5E0D5] bg-[#F3EFE6] px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#141413] transition hover:border-[#141413] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87A14]"
          >
            <AudioWaveform className="h-3.5 w-3.5 text-[#C87A14]" />
            {locale.ui.simulateNoisyBtn}
          </button>
        </div>
      </div>

      {/* Text Fallback Input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          aria-label="Custom spoken phrase simulator"
          value={customUtterance}
          onChange={(e) => setCustomUtterance(e.target.value)}
          placeholder={locale.ui.quickInputPlaceholder}
          className="flex-1 rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2 text-xs text-[#141413] placeholder-[#57534E]/65 outline-none transition focus:border-[#141413]"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#141413] px-3.5 py-2 text-xs font-bold text-[#FAF8F4] transition hover:bg-[#E85D2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
        >
          <Send className="h-3.5 w-3.5" />
          <span>{locale.ui.quickInputSend}</span>
        </button>
      </form>

      {/* Graceful Degradation Banner */}
      {(!speechSupported || micError) && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-[#C87A14]/40 bg-[#C87A14]/10 px-3 py-2 text-xs text-[#7A4707]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C87A14]" />
          <span>{micError || locale.ui.micUnsupportedBanner}</span>
        </div>
      )}

      {/* Live "Filler Removed" Transcript & Extracted Meaning */}
      <div className="rounded-2xl border border-[#E5E0D5] bg-[#F3EFE6]/60 p-4">
        <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#57534E]">
            Filler Removed · {providerName.split('(')[0].trim()}
          </span>
          {isBusy && (
            <span className="whitespace-nowrap rounded-full bg-[#E85D2A]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#E85D2A]">
              {voiceState.toUpperCase()}
            </span>
          )}
        </div>

        <div className="mt-2.5 min-h-[42px] text-sm leading-relaxed text-[#141413]" aria-live="polite">
          {rawTranscriptText ? (
            <p>“{renderFillerAnnotatedText(rawTranscriptText)}”</p>
          ) : (
            <p className="text-xs italic text-[#57534E]">
              “<span className="line-through opacity-50">um</span> maybe{' '}
              <span className="line-through opacity-50">uh</span> 2.5 acres paddy crop Tamil Nadu, income 1.5 lakh…”
            </p>
          )}
        </div>

        <div className="mt-3 border-t border-[#E5E0D5] pt-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#157A54]">
              Extracted Meaning
            </span>
            {typeof latestUserEntry?.confidence === 'number' && (
              <span
                className={`whitespace-nowrap font-mono text-[10px] font-bold ${
                  latestUserEntry.confidence < 80 ? 'text-[#C87A14]' : 'text-[#157A54]'
                }`}
              >
                {latestUserEntry.confidence}% ASR
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-semibold text-[#141413]">{extractedMeaning}</p>
        </div>
      </div>
    </section>
  );
}
