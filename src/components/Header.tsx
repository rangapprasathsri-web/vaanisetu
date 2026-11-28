import { motion } from 'framer-motion';
import { Home, LogOut, User } from 'lucide-react';
import { LOCALE_PACKS, SUPPORTED_LANGUAGES } from '../locales';
import { LanguageCode } from '../types';

export interface LocalAuthUser {
  uid?: string;
  name: string;
  phone?: string;
  state?: string;
  signedInAt: number;
}

interface HeaderProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  isEffectiveOnline: boolean;
  simulatedOffline: boolean;
  onToggleSimulatedOffline: () => void;
  onSimulateNoisyInput: () => void;
  onGoHome: () => void;
  onGoLanding: () => void;
  authUser: LocalAuthUser | null;
  onOpenLogin: () => void;
  onSignOut: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Header({
  language,
  onLanguageChange,
  isEffectiveOnline,
  simulatedOffline,
  onToggleSimulatedOffline,
  onSimulateNoisyInput,
  onGoHome,
  onGoLanding,
  authUser,
  onOpenLogin,
  onSignOut
}: HeaderProps) {
  const locale = LOCALE_PACKS[language];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-white/70 bg-white/60 shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Clean clickable VaaniSetu wordmark -> Home */}
        <button
          type="button"
          onClick={onGoHome}
          className="cursor-pointer font-serif text-2xl leading-none tracking-tight text-[#141413] transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
        >
          VaaniSetu
        </button>

        {/* Right: Language toggle + Online/Offline pill + Simulate Noise + Log in / User Avatar */}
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
                      layoutId="activeLangPill"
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
            onClick={onToggleSimulatedOffline}
            aria-pressed={simulatedOffline}
            title={
              isEffectiveOnline
                ? 'Online · IndexedDB Synced (Click to test Offline Edge Mode)'
                : 'Offline Edge Mode · IndexedDB Active (Click to go Online)'
            }
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87A14] ${
              isEffectiveOnline
                ? 'border-[#157A54]/25 bg-white/70 text-[#157A54] hover:bg-white/95'
                : 'border-[#C87A14]/40 bg-[#C87A14]/15 text-[#9A5B0B]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isEffectiveOnline ? 'bg-[#157A54]' : 'animate-pulse bg-[#C87A14]'
              }`}
            />
            <span>{isEffectiveOnline ? 'Online' : 'Offline'}</span>
          </button>

          <button
            type="button"
            onClick={onSimulateNoisyInput}
            title={locale.ui.simulateNoisyBtn}
            className="hidden whitespace-nowrap font-mono text-[11px] font-medium text-[#57534E] underline decoration-[#141413]/20 underline-offset-4 transition hover:text-[#141413] hover:decoration-[#141413] md:inline-block"
          >
            Simulate Noise
          </button>

          {authUser ? (
            <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/75 py-0.5 pl-1 pr-2 backdrop-blur-md">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141413] font-mono text-[10px] font-bold text-[#FAF8F4]">
                {getInitials(authUser.name)}
              </span>
              <span className="max-w-[84px] truncate text-xs font-semibold text-[#141413]">
                {authUser.name.split(' ')[0]}
              </span>
              <button
                type="button"
                onClick={onGoLanding}
                title="Landing Page"
                aria-label="Return to Landing Page"
                className="ml-0.5 rounded-full p-1 text-[#57534E] transition hover:bg-[#141413]/10 hover:text-[#141413]"
              >
                <Home className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-full p-1 text-[#57534E] transition hover:bg-[#141413]/10 hover:text-[#141413]"
              >
                <LogOut className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onGoLanding}
                title="Landing Page"
                aria-label="Return to Landing Page"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/70 p-1.5 text-xs font-semibold text-[#57534E] backdrop-blur-md transition hover:bg-white/95 hover:text-[#141413]"
              >
                <Home className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/70 px-3 py-1 text-xs font-semibold text-[#141413] backdrop-blur-md transition hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
              >
                <User className="h-3.5 w-3.5 text-[#57534E]" />
                <span>Log in</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
