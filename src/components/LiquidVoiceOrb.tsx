import { motion, useReducedMotion } from 'framer-motion';
import { Mic, MicOff, Sparkles, Volume2 } from 'lucide-react';
import { VoiceState } from '../types';

interface LiquidVoiceOrbProps {
  voiceState: VoiceState;
  speechSupported: boolean;
  micVolume?: number;
  holdToTalk?: boolean;
  onClick: () => void;
  onHoldStart?: () => void;
  onHoldEnd?: () => void;
}

const EQUALIZER_BARS = [0.45, 0.95, 1.0, 0.75, 0.5];

export function LiquidVoiceOrb({
  voiceState,
  speechSupported,
  micVolume = 0,
  holdToTalk = false,
  onClick,
  onHoldStart,
  onHoldEnd
}: LiquidVoiceOrbProps) {
  const prefersReduced = useReducedMotion();
  const isListening = voiceState === 'listening';
  const isActive = isListening || voiceState === 'speaking' || voiceState === 'processing';
  const clampedVol = Math.max(0, Math.min(1, micVolume));

  return (
    <div className="relative mt-9 flex items-center justify-center">
      {/* Live Volume-Reactive Ring */}
      {isListening && !prefersReduced && (
        <span
          aria-hidden="true"
          style={{
            transform: `scale(${1 + clampedVol * 0.48})`,
            opacity: 0.25 + clampedVol * 0.65,
            boxShadow: `0 0 ${16 + clampedVol * 32}px rgba(232, 93, 42, ${0.28 + clampedVol * 0.5})`
          }}
          className="pointer-events-none absolute h-28 w-28 rounded-full border-2 border-[#E85D2A] transition-transform duration-75 will-change-transform"
        />
      )}
      {/* Concentric Orbital Ring 1 */}
      <motion.span
        aria-hidden="true"
        className={`absolute h-36 w-36 rounded-full border will-change-transform ${
          isActive ? 'border-[#E85D2A]/45' : 'border-[#E85D2A]/20'
        }`}
        animate={
          prefersReduced
            ? undefined
            : isActive
              ? { scale: [1, 1.48, 1], opacity: [0.8, 0, 0.8] }
              : { scale: [1, 1.12, 1], opacity: [0.45, 0.15, 0.45] }
        }
        transition={{
          duration: isActive ? 1.35 : 3.2,
          repeat: Infinity,
          ease: 'easeOut'
        }}
      />

      {/* Concentric Orbital Ring 2 */}
      <motion.span
        aria-hidden="true"
        className={`absolute h-32 w-32 rounded-full border will-change-transform ${
          isActive ? 'border-[#F59E0B]/55' : 'border-white/80 bg-white/30 backdrop-blur-md'
        }`}
        animate={
          prefersReduced
            ? undefined
            : isActive
              ? { scale: [1, 1.72, 1], opacity: [0.75, 0, 0.75] }
              : { scale: [1, 1.07, 1], opacity: [0.7, 0.95, 0.7] }
        }
        transition={{
          duration: isActive ? 1.35 : 3.2,
          delay: isActive ? 0.35 : 0.4,
          repeat: Infinity,
          ease: 'easeOut'
        }}
      />

      {/* Liquid Morphing Voice Orb (w-28 h-28) */}
      <motion.button
        type="button"
        onClick={holdToTalk ? undefined : onClick}
        onPointerDown={holdToTalk ? onHoldStart : undefined}
        onPointerUp={holdToTalk ? onHoldEnd : undefined}
        onPointerCancel={holdToTalk ? onHoldEnd : undefined}
        onContextMenu={holdToTalk ? (e) => e.preventDefault() : undefined}
        style={holdToTalk ? { touchAction: 'none' } : undefined}
        whileHover={prefersReduced ? undefined : { scale: 1.08 }}
        whileTap={prefersReduced ? undefined : { scale: 0.94 }}
        aria-label={
          holdToTalk
            ? isListening
              ? 'Release to send'
              : 'Hold to speak'
            : isListening
              ? 'Stop listening'
              : 'Tap to speak'
        }
        className="group relative z-10 flex h-28 w-28 cursor-pointer select-none items-center justify-center overflow-hidden rounded-full bg-[#E85D2A] shadow-[0_14px_38px_rgba(232,93,42,0.38)] ring-2 ring-white/80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E85D2A]/50"
      >
        {/* Counter-rotating blurred radial gradient blobs */}
        <motion.span
          aria-hidden="true"
          className="absolute -left-4 -top-4 h-20 w-20 rounded-full bg-[#FBBF24] opacity-85 blur-xl will-change-transform"
          animate={
            prefersReduced
              ? undefined
              : {
                  rotate: [0, 360],
                  x: [0, 12, -6, 0],
                  y: [0, 8, -8, 0],
                  scale: isActive ? [1, 1.25, 1] : [1, 1.1, 1]
                }
          }
          transition={{ duration: isActive ? 3.5 : 8, repeat: Infinity, ease: 'linear' }}
        />

        <motion.span
          aria-hidden="true"
          className="absolute -bottom-5 -right-4 h-24 w-24 rounded-full bg-[#F43F5E] opacity-85 blur-xl will-change-transform"
          animate={
            prefersReduced
              ? undefined
              : {
                  rotate: [360, 0],
                  x: [0, -10, 8, 0],
                  y: [0, -10, 6, 0],
                  scale: isActive ? [1.1, 0.95, 1.2] : [1, 1.12, 1]
                }
          }
          transition={{ duration: isActive ? 4 : 9, repeat: Infinity, ease: 'linear' }}
        />

        <motion.span
          aria-hidden="true"
          className="absolute inset-2 rounded-full bg-[#E85D2A]/75 blur-md will-change-transform"
          animate={
            prefersReduced
              ? undefined
              : { scale: isActive ? [0.92, 1.15, 0.92] : [0.96, 1.05, 0.96] }
          }
          transition={{ duration: isActive ? 1.2 : 4, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Glossy inner highlight & specular crescent */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/45 via-transparent to-black/15"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-1/2 h-4 w-14 -translate-x-1/2 rounded-full bg-white/40 blur-[2px]"
        />

        {/* Crisp white icon / 5-bar live equalizer */}
        <span className="relative z-10 flex items-center justify-center text-white drop-shadow-sm">
          {isListening ? (
            <div className="flex h-8 items-center gap-1.5">
              {EQUALIZER_BARS.map((h, i) => (
                <motion.span
                  key={i}
                  className="w-1.5 rounded-full bg-white"
                  style={{ height: 24 * h }}
                  animate={
                    prefersReduced ? undefined : { scaleY: [0.35, 1.4, 0.5, 1.2, 0.35] }
                  }
                  transition={{
                    duration: 0.75,
                    delay: i * 0.08,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  }}
                />
              ))}
            </div>
          ) : voiceState === 'speaking' ? (
            <Volume2 className="h-9 w-9 animate-pulse" />
          ) : voiceState === 'processing' ? (
            <Sparkles className="h-9 w-9 animate-spin" />
          ) : speechSupported ? (
            <Mic className="h-9 w-9" />
          ) : (
            <MicOff className="h-9 w-9" />
          )}
        </span>
      </motion.button>
    </div>
  );
}

