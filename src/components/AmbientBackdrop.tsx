import { motion, useReducedMotion } from 'framer-motion';

export function AmbientBackdrop() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FAF8F4]"
      style={{
        backgroundImage: 'radial-gradient(rgba(20, 20, 19, 0.07) 0.75px, transparent 0.75px)',
        backgroundSize: '24px 24px'
      }}
    >
      {/* Orb 1: Warm Saffron */}
      <motion.div
        className="absolute -top-24 right-[-4%] h-[480px] w-[480px] rounded-full bg-[#F97316]/25 blur-3xl will-change-transform"
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, -42, 18, 0],
                y: [0, 32, -16, 0],
                scale: [1, 1.08, 0.96, 1]
              }
        }
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut'
        }}
      />

      {/* Orb 2: Golden Amber */}
      <motion.div
        className="absolute top-[18%] -left-24 h-[440px] w-[440px] rounded-full bg-[#F59E0B]/20 blur-3xl will-change-transform"
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 48, -14, 0],
                y: [0, -28, 24, 0],
                scale: [1, 0.95, 1.08, 1]
              }
        }
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: 'easeInOut'
        }}
      />

      {/* Orb 3: Soft Emerald */}
      <motion.div
        className="absolute -bottom-28 left-[32%] h-[460px] w-[460px] rounded-full bg-[#10B981]/20 blur-3xl will-change-transform"
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, -30, 36, 0],
                y: [0, -34, 14, 0],
                scale: [1, 1.06, 0.94, 1]
              }
        }
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: 'easeInOut'
        }}
      />
    </div>
  );
}
