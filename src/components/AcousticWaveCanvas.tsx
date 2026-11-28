import { useEffect, useRef } from 'react';
import { VoiceState } from '../types';

interface AcousticWaveCanvasProps {
  voiceState: VoiceState;
}

interface WaveConfig {
  color: string;
  alpha: number;
  baseAmp: number;
  freq: number;
  speed: number;
  phaseOffset: number;
  lineWidth: number;
}

const WAVES: WaveConfig[] = [
  {
    color: '#E85D2A',
    alpha: 0.42,
    baseAmp: 34,
    freq: 0.0052,
    speed: 0.024,
    phaseOffset: 0,
    lineWidth: 2.6
  },
  {
    color: '#F59E0B',
    alpha: 0.34,
    baseAmp: 28,
    freq: 0.0068,
    speed: -0.019,
    phaseOffset: 1.4,
    lineWidth: 2.2
  },
  {
    color: '#FB7185',
    alpha: 0.32,
    baseAmp: 40,
    freq: 0.0041,
    speed: 0.015,
    phaseOffset: 2.8,
    lineWidth: 2.4
  },
  {
    color: '#10B981',
    alpha: 0.24,
    baseAmp: 24,
    freq: 0.0079,
    speed: 0.028,
    phaseOffset: 4.1,
    lineWidth: 1.8
  },
  {
    color: '#E85D2A',
    alpha: 0.22,
    baseAmp: 46,
    freq: 0.0033,
    speed: -0.013,
    phaseOffset: 5.3,
    lineWidth: 2.0
  }
];

export function AcousticWaveCanvas({ voiceState }: AcousticWaveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const voiceStateRef = useRef<VoiceState>(voiceState);
  voiceStateRef.current = voiceState;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const pointer = { x: width * 0.5, y: height * 0.5, targetX: width * 0.5, targetY: height * 0.5, active: 0 };
    const onMouseMove = (e: MouseEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = 1;
    };
    const onMouseLeave = () => {
      pointer.active = 0;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);

    let time = 0;
    let energy = 1;
    let rafId = 0;

    const drawFrame = () => {
      const state = voiceStateRef.current;
      const targetEnergy =
        state === 'listening' ? 2.6 : state === 'speaking' ? 2.2 : state === 'processing' ? 1.75 : 1.0;
      energy += (targetEnergy - energy) * 0.08;

      pointer.x += (pointer.targetX - pointer.x) * 0.06;
      pointer.y += (pointer.targetY - pointer.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const centerY = height * 0.52;
      const step = Math.max(4, Math.floor(width / 220));

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let w = 0; w < WAVES.length; w++) {
        const wave = WAVES[w];
        const phase = time * wave.speed + wave.phaseOffset;
        const dynamicAmp =
          wave.baseAmp *
          energy *
          (1 + 0.18 * Math.sin(time * 0.03 + w * 1.3));

        ctx.beginPath();
        ctx.strokeStyle = wave.color;
        ctx.globalAlpha = Math.min(0.75, wave.alpha * (0.85 + 0.15 * energy));
        ctx.lineWidth = wave.lineWidth * (0.95 + 0.12 * energy);
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = state === 'idle' ? 10 : 22;

        for (let x = 0; x <= width + step; x += step) {
          const normX = x / width;
          // Gentle edge taper so waves breathe in the center-to-edge corridor
          const envelope = 0.55 + 0.45 * Math.sin(normX * Math.PI);

          // Multi-harmonic wave synthesis
          const y1 = Math.sin(x * wave.freq + phase) * dynamicAmp;
          const y2 = Math.sin(x * wave.freq * 2.15 - phase * 1.35) * (dynamicAmp * 0.36);
          const y3 = Math.cos(x * wave.freq * 0.55 + phase * 0.7) * (dynamicAmp * 0.24);

          // Subtle cursor attraction / bend
          const dx = x - pointer.x;
          const distFactor = Math.exp(-(dx * dx) / (width * width * 0.06));
          const cursorPull =
            pointer.active * (pointer.y - centerY) * 0.22 * distFactor;

          const y = centerY + (y1 + y2 + y3) * envelope + cursorPull;

          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // Soft ribbon fill below the primary wave for luminous refraction
        if (w < 2) {
          ctx.lineTo(width, centerY + 140);
          ctx.lineTo(0, centerY + 140);
          ctx.closePath();
          const grad = ctx.createLinearGradient(0, centerY - dynamicAmp, 0, centerY + 140);
          grad.addColorStop(0, wave.color);
          grad.addColorStop(1, 'rgba(250, 248, 244, 0)');
          ctx.fillStyle = grad;
          ctx.globalAlpha = 0.06 * energy;
          ctx.shadowBlur = 0;
          ctx.fill();
        }
      }

      ctx.restore();

      if (!prefersReduced) {
        time += state === 'idle' ? 0.9 : 1.8;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FAF8F4]"
      style={{
        backgroundImage: 'radial-gradient(rgba(20, 20, 19, 0.07) 0.75px, transparent 0.75px)',
        backgroundSize: '24px 24px'
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

