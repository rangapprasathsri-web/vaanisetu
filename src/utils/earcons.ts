// Zero-dependency Web Audio API earcon chimes for hands-free voice UX.
// Safely no-ops in environments without AudioContext (e.g., jsdom / SSR).

function playTone(startHz: number, endHz: number, durationSec = 0.12): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const now = ctx.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + durationSec);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.01);

    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore Web Audio errors (e.g., autoplay policy before gesture)
  }
}

/** Gentle rising chime (~120ms) when microphone opens for listening. */
export function playMicOpenChime(): void {
  playTone(440, 660, 0.12);
}

/** Gentle falling chime (~120ms) when VAD auto-stops and transcription starts. */
export function playMicCloseChime(): void {
  playTone(520, 360, 0.12);
}

