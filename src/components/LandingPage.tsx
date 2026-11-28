import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../locales';
import { LanguageCode } from '../types';

interface LandingPageProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onGetStarted: () => void;
  onTryDemo: () => void;
}

const VALUE_CARDS = [
  {
    num: '01',
    title: 'Zero-Hallucination Audit',
    desc: 'Deterministic rule-by-rule eligibility checks against verified Indian schemes — never guesses.'
  },
  {
    num: '02',
    title: 'Offline-First Continuity',
    desc: 'IndexedDB local persistence keeps your application alive even when mobile networks drop.'
  },
  {
    num: '03',
    title: 'Vernacular & Code-Mixed',
    desc: 'Speak naturally in Tamil, Hindi, Tanglish, Hinglish, or English with confidence-gated clarification.'
  }
];

const STEPS = [
  '1. Speak your need',
  '2. Instant Rule Audit',
  '3. Download Verified Civic Pass PDF'
];

export function LandingPage({
  language,
  onLanguageChange,
  onGetStarted,
  onTryDemo
}: LandingPageProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      key="landing-page"
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="flex min-h-screen flex-col"
    >
      {/* Minimal Top Navbar */}
      <header className="sticky top-0 z-30 h-14 border-b border-white/70 bg-white/60 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a
            href="#top"
            className="font-serif text-2xl leading-none tracking-tight text-[#141413] transition-opacity hover:opacity-75"
          >
            VaaniSetu
          </a>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex items-center rounded-full border border-[#141413]/10 bg-white/70 p-0.5 backdrop-blur-md"
            >
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = lang.code === language;
                const labelText = lang.code === 'en' ? 'EN' : lang.nativeLabel;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onLanguageChange(lang.code)}
                    aria-pressed={active}
                    className={`relative whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] ${
                      active ? 'text-[#FAF8F4]' : 'text-[#57534E] hover:text-[#141413]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="landingLangPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#141413]"
                      />
                    )}
                    <span className="relative z-10">{labelText}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onGetStarted}
              className="whitespace-nowrap px-2.5 py-1 text-xs font-semibold text-[#57534E] transition hover:text-[#141413]"
            >
              Log in
            </button>

            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#141413] px-4 py-1.5 text-xs font-bold text-[#FAF8F4] transition hover:bg-[#E85D2A]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6">
        {/* Clean Centered Hero */}
        <section className="mx-auto max-w-3xl pb-12 pt-16 text-center">
          <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/70 px-3.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#57534E] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E85D2A]" />
            <span>VOICE-FIRST CIVIC AI FOR BHARAT</span>
          </div>

          <h1 className="mt-6 font-serif text-5xl leading-[1.03] tracking-tight text-[#141413] sm:text-6xl">
            India speaks. <span className="italic text-[#E85D2A]">Forms shouldn&apos;t</span> get in the way.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#57534E]">
            Access Indian government scholarships, farmer schemes, artisan loans, and startup grants by speaking in Tamil, Hindi, or English — even offline.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#E85D2A] px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#d24f20] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] focus-visible:ring-offset-2"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onTryDemo}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#141413]/15 bg-white/70 px-6 py-3.5 text-sm font-semibold text-[#141413] backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
            >
              <span>Try Live Demo</span>
            </button>
          </div>
        </section>

        {/* 3 Frosted Glass Value Cards */}
        <section
          aria-label="Core Capabilities"
          className="mx-auto mt-8 grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-3"
        >
          {VALUE_CARDS.map((card) => (
            <div
              key={card.num}
              className="rounded-2xl border border-white/80 bg-white/55 p-6 shadow-[0_8px_32px_rgba(20,20,19,0.05)] backdrop-blur-xl transition hover:bg-white/75"
            >
              <div className="font-mono text-[11px] font-bold tracking-wider text-[#E85D2A]">
                {card.num} ·
              </div>
              <h2 className="mt-2 text-base font-bold tracking-tight text-[#141413]">
                {card.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{card.desc}</p>
            </div>
          ))}
        </section>

        {/* Compact 3-Step Horizontal Strip */}
        <section
          aria-label="How VaaniSetu Works"
          className="mx-auto mt-12 max-w-4xl rounded-2xl border border-white/80 bg-white/45 px-5 py-4 backdrop-blur-lg"
        >
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-[#141413] sm:justify-between">
            {STEPS.map((step, i) => (
              <div key={step} className="flex items-center gap-3">
                <span className="whitespace-nowrap font-mono font-semibold">{step}</span>
                {i < STEPS.length - 1 && (
                  <ArrowRight className="hidden h-3.5 w-3.5 text-[#E85D2A] sm:inline-block" />
                )}
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-14 border-t border-[#141413]/10 py-6 text-center font-mono text-[11px] text-[#57534E]">
        VaaniSetu · Built for Bharat · 100% Local &amp; Zero API Keys
      </footer>
    </motion.div>
  );
}

