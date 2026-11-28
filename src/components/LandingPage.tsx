import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Globe2,
  Mic,
  ShieldCheck,
  Sparkles,
  WifiOff
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../locales';
import { LanguageCode } from '../types';

interface LandingPageProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onGetStarted: () => void;
  onTryDemo: () => void;
}

const DEMO_SCENARIOS = [
  {
    id: 'student',
    langBadge: 'தமிழ் · Student',
    utterance: '“என் பெயர் கனிமொழி, தமிழ்நாடு, B.E., OBC, 88% மதிப்பெண்…”',
    category: 'Education / Student',
    chips: ['State: Tamil Nadu', 'Course: B.E.', 'Marks: 88%', 'Income: ₹1.5L'],
    matches: '3 Scholarships Eligible · Up to ₹1,12,000/yr',
    accent: '#4285F4'
  },
  {
    id: 'farmer',
    langBadge: 'हिन्दी · Farmer',
    utterance: '“मेरा नाम रमेश है, उत्तर प्रदेश, 2 हेक्टेयर जमीन, गेहूं की फसल…”',
    category: 'Agriculture / Farmer',
    chips: ['State: Uttar Pradesh', 'Land: 4.94 ac', 'Crop: Wheat', 'Income: ₹1.5L'],
    matches: '4 Farmer Schemes Eligible · PM-KISAN + PMFBY',
    accent: '#34A853'
  },
  {
    id: 'startup',
    langBadge: 'English · Builder',
    utterance: '“Building an AI SaaS prototype in Karnataka, age 24, income 4L…”',
    category: 'Startup / Skilling & Tech',
    chips: ['Sector: AI / SaaS', 'State: Karnataka', 'Age: 24', 'Income: ₹4L'],
    matches: 'Startup India Seed Fund (₹20L) + NIDHI-PRAYAS',
    accent: '#E85D2A'
  }
];

const BENTO_FEATURES = [
  {
    id: 'audit',
    icon: ShieldCheck,
    color: '#34A853',
    badge: '01 · ZERO HALLUCINATION',
    title: 'Deterministic Rule Audit',
    desc: 'Every scheme eligibility check runs on pure TypeScript rules with green/red criterion pills — zero LLM guesswork.',
    pill: 'Income <= ₹2.5L ✓'
  },
  {
    id: 'offline',
    icon: WifiOff,
    color: '#FBBC04',
    badge: '02 · OFFLINE-FIRST EDGE',
    title: 'IndexedDB Continuity',
    desc: 'Your voice profile, transcripts, and Civic Pass stay saved locally on-device even when rural mobile networks drop.',
    pill: 'IndexedDB Synced ✓'
  },
  {
    id: 'multilingual',
    icon: Globe2,
    color: '#4285F4',
    badge: '03 · MULTILINGUAL ASR',
    title: 'Vernacular & Code-Mixed',
    desc: 'Speak naturally in Tamil, Hindi, Tanglish, Hinglish, or English with confidence-gated clarification.',
    pill: 'தமிழ் · हिन्दी · EN'
  }
];

const PIPELINE_STEPS = [
  {
    num: '01',
    icon: Mic,
    title: 'Speak your need',
    desc: 'Tap the orb and talk naturally in your language — no forms to navigate.'
  },
  {
    num: '02',
    icon: Sparkles,
    title: 'Instant Rule Audit',
    desc: 'Slots are extracted locally and verified against 26+ Indian schemes.'
  },
  {
    num: '03',
    icon: FileCheck2,
    title: 'Verified Civic Pass',
    desc: 'Download a ready-to-submit PDF summary and document checklist.'
  }
];

const GOOGLE_DOTS = ['#4285F4', '#EA4335', '#FBBC04', '#34A853'];

export function LandingPage({
  language,
  onLanguageChange,
  onGetStarted,
  onTryDemo
}: LandingPageProps) {
  const prefersReduced = useReducedMotion();
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);

  useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setInterval(() => {
      setActiveScenarioIdx((prev) => (prev + 1) % DEMO_SCENARIOS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [prefersReduced]);

  const scenario = DEMO_SCENARIOS[activeScenarioIdx];

  return (
    <motion.div
      key="landing-page"
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
      transition={{ duration: 0.28 }}
      className="relative z-10 flex min-h-screen flex-col"
    >
      {/* Google-Product Style Frosted Top Navbar */}
      <header className="sticky top-0 z-30 h-16 border-b border-[#141413]/8 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: 4-Dot Animated Voice Mark + Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 focus-visible:outline-none"
          >
            <div className="flex items-center gap-1" aria-hidden="true">
              {GOOGLE_DOTS.map((color, idx) => (
                <motion.span
                  key={color}
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: color }}
                  animate={
                    prefersReduced
                      ? undefined
                      : { y: [0, -3.5, 0], scale: [1, 1.15, 1] }
                  }
                  transition={{
                    duration: 1.8,
                    delay: idx * 0.16,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  }}
                />
              ))}
            </div>
            <span className="font-serif text-2xl leading-none tracking-tight text-[#141413]">
              VaaniSetu
            </span>
          </a>

          {/* Center Nav Links (Desktop) */}
          <nav className="hidden items-center gap-6 text-xs font-medium text-[#57534E] md:flex">
            <a href="#features" className="transition hover:text-[#141413]">
              Capabilities
            </a>
            <a href="#how-it-works" className="transition hover:text-[#141413]">
              How it works
            </a>
            <button
              type="button"
              onClick={onTryDemo}
              className="transition hover:text-[#141413]"
            >
              Live Studio
            </button>
          </nav>

          {/* Right: Language Pill + Sign in + Get Started */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex items-center rounded-full border border-[#141413]/10 bg-white/80 p-0.5 backdrop-blur-md"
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
                    className={`relative whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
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
              className="hidden whitespace-nowrap px-2.5 py-1 text-xs font-semibold text-[#57534E] transition hover:text-[#141413] sm:inline-block"
            >
              Sign in
            </button>

            <motion.button
              type="button"
              onClick={onGetStarted}
              whileHover={prefersReduced ? undefined : { scale: 1.03 }}
              whileTap={prefersReduced ? undefined : { scale: 0.97 }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#141413] px-4 py-2 text-xs font-bold text-[#FAF8F4] shadow-sm transition hover:bg-[#E85D2A]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6">
        {/* Hero Section */}
        <section className="mx-auto max-w-4xl pb-10 pt-14 text-center sm:pt-20">
          <motion.div
            initial={prefersReduced ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/75 px-4 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#57534E] shadow-sm backdrop-blur-md"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E85D2A]" />
            <span>VOICE-FIRST CIVIC AI FOR BHARAT</span>
          </motion.div>

          <motion.h1
            initial={prefersReduced ? undefined : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="mt-6 font-serif text-5xl leading-[1.02] tracking-tight text-[#141413] sm:text-6xl lg:text-7xl"
          >
            India speaks.{' '}
            <span className="bg-gradient-to-r from-[#E85D2A] via-[#EA4335] to-[#F59E0B] bg-clip-text italic text-transparent">
              Forms shouldn&apos;t
            </span>{' '}
            get in the way.
          </motion.h1>

          <motion.p
            initial={prefersReduced ? undefined : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#57534E] sm:text-lg"
          >
            Access Indian government scholarships, farmer schemes, artisan loans, and startup grants by speaking naturally in Tamil, Hindi, or English — even offline.
          </motion.p>

          <motion.div
            initial={prefersReduced ? undefined : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3.5"
          >
            <motion.button
              type="button"
              onClick={onGetStarted}
              whileHover={prefersReduced ? undefined : { scale: 1.04, y: -2 }}
              whileTap={prefersReduced ? undefined : { scale: 0.96 }}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#E85D2A] px-7 py-3.5 text-sm font-bold text-white shadow-[0_10px_28px_rgba(232,93,42,0.3)] transition hover:bg-[#d24f20]"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" />
            </motion.button>

            <motion.button
              type="button"
              onClick={onTryDemo}
              whileHover={prefersReduced ? undefined : { scale: 1.03, y: -2 }}
              whileTap={prefersReduced ? undefined : { scale: 0.97 }}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#141413]/15 bg-white/80 px-6 py-3.5 text-sm font-semibold text-[#141413] shadow-sm backdrop-blur-md transition hover:bg-white"
            >
              <Mic className="h-4 w-4 text-[#E85D2A]" />
              <span>Try Live Demo</span>
            </motion.button>
          </motion.div>

          {/* Animated Google-Product Live Showcase Card */}
          <motion.div
            initial={prefersReduced ? undefined : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.32 }}
            className="mx-auto mt-12 max-w-3xl overflow-hidden rounded-3xl border border-white/85 bg-white/70 p-5 text-left shadow-[0_18px_60px_rgba(20,20,19,0.08)] backdrop-blur-2xl sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141413]/8 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 items-center gap-1 rounded-full bg-[#141413] px-3">
                  {[0.5, 1, 0.7, 0.95].map((h, i) => (
                    <motion.span
                      key={i}
                      className="w-1 rounded-full"
                      style={{ height: 12 * h, backgroundColor: GOOGLE_DOTS[i] }}
                      animate={
                        prefersReduced ? undefined : { scaleY: [0.45, 1.35, 0.55, 1.15, 0.45] }
                      }
                      transition={{
                        duration: 1.1,
                        delay: i * 0.12,
                        repeat: Infinity,
                        ease: 'easeInOut'
                      }}
                    />
                  ))}
                  <span className="ml-1.5 font-mono text-[10px] font-bold text-white">
                    LIVE ASR
                  </span>
                </div>

                <span className="font-mono text-[11px] font-semibold text-[#57534E]">
                  Auto-routing voice stream
                </span>
              </div>

              {/* Scenario Switcher Dots */}
              <div className="flex items-center gap-1.5">
                {DEMO_SCENARIOS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveScenarioIdx(idx)}
                    aria-label={`Preview ${item.langBadge}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeScenarioIdx
                        ? 'w-6 bg-[#141413]'
                        : 'w-2 bg-[#141413]/20 hover:bg-[#141413]/40'
                    }`}
                  />
                ))}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={scenario.id}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.28 }}
                className="mt-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F3EFE6] px-3 py-1 font-mono text-[11px] font-bold text-[#141413]">
                    {scenario.langBadge}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#57534E]">
                    Routed → <strong className="text-[#141413]">{scenario.category}</strong>
                  </span>
                </div>

                <p className="text-base font-medium leading-relaxed text-[#141413] sm:text-lg">
                  {scenario.utterance}
                </p>

                <div className="flex flex-wrap gap-2">
                  {scenario.chips.map((chip, idx) => (
                    <motion.span
                      key={chip}
                      initial={prefersReduced ? undefined : { opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.22, delay: idx * 0.05 }}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#157A54]/30 bg-[#157A54]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#157A54]"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {chip}
                    </motion.span>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-[#141413]/8 bg-white/85 px-4 py-3">
                  <span className="text-xs font-bold text-[#141413]">{scenario.matches}</span>
                  <button
                    type="button"
                    onClick={onTryDemo}
                    className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] font-bold text-[#E85D2A] hover:underline"
                  >
                    <span>Open in Studio</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </section>

        {/* Google-Style Animated Bento Feature Cards */}
        <section
          id="features"
          aria-label="Core Capabilities"
          className="mx-auto mt-10 grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-3"
        >
          {BENTO_FEATURES.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.id}
                initial={prefersReduced ? undefined : { opacity: 0, y: 20 }}
                whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                whileHover={prefersReduced ? undefined : { y: -6, scale: 1.01 }}
                className="group relative overflow-hidden rounded-3xl border border-white/85 bg-white/65 p-6 shadow-[0_8px_32px_rgba(20,20,19,0.05)] backdrop-blur-xl transition-shadow hover:bg-white/85 hover:shadow-[0_16px_44px_rgba(20,20,19,0.08)]"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm"
                    style={{ backgroundColor: card.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full border border-[#141413]/10 bg-white/80 px-2.5 py-1 font-mono text-[10px] font-bold text-[#141413]">
                    {card.pill}
                  </span>
                </div>

                <div className="mt-5 font-mono text-[10.5px] font-bold tracking-wider text-[#57534E]">
                  {card.badge}
                </div>
                <h2 className="mt-1.5 text-lg font-bold tracking-tight text-[#141413]">
                  {card.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{card.desc}</p>
              </motion.div>
            );
          })}
        </section>

        {/* Animated 3-Step Pipeline */}
        <section
          id="how-it-works"
          aria-label="How VaaniSetu Works"
          className="mx-auto mt-14 max-w-5xl rounded-3xl border border-white/85 bg-white/60 p-6 backdrop-blur-xl sm:p-8"
        >
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {PIPELINE_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={prefersReduced ? undefined : { opacity: 0, y: 14 }}
                  whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.1 }}
                  className="flex items-start gap-3.5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#141413] font-mono text-xs font-bold text-[#FAF8F4]">
                    <Icon className="h-4 w-4 text-[#E85D2A]" />
                  </div>
                  <div>
                    <div className="font-mono text-[10.5px] font-bold text-[#E85D2A]">
                      STEP {step.num}
                    </div>
                    <h3 className="text-sm font-bold text-[#141413]">{step.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{step.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-16 border-t border-[#141413]/10 bg-white/40 py-6 text-center font-mono text-[11px] text-[#57534E] backdrop-blur-md">
        VaaniSetu · Built for Bharat · 100% Local &amp; Zero API Keys
      </footer>
    </motion.div>
  );
}
