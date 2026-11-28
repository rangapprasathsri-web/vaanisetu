import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Home, LayoutDashboard, LogOut, User } from 'lucide-react';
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
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const currentLangMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const currentLangLabel =
    language === 'en' ? 'EN' : currentLangMeta?.nativeLabel || 'EN';

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 border-b border-white/70 bg-white/65 shadow-sm backdrop-blur-xl overflow-x-clip"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        {/* Left: Brand title + tiny online dot on mobile (full pill on md+) */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[36px] cursor-pointer font-serif text-xl sm:text-2xl leading-none tracking-tight text-[#141413] transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
          >
            VaaniSetu
          </button>

          <button
            type="button"
            onClick={onToggleSimulatedOffline}
            aria-pressed={simulatedOffline}
            title={
              isEffectiveOnline
                ? 'Online · IndexedDB Synced (Tap to test Offline Edge Mode)'
                : 'Offline Edge Mode · IndexedDB Active (Tap to go Online)'
            }
            aria-label={isEffectiveOnline ? 'Online status' : 'Offline status'}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full md:hidden"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isEffectiveOnline ? 'bg-[#157A54]' : 'animate-pulse bg-[#C87A14]'
              }`}
            />
          </button>
        </div>

        {/* Right: Compact group with gap-2 */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Mobile (< md): Single compact language dropdown pill */}
          <div className="relative md:hidden">
            <button
              type="button"
              onClick={() => {
                setLangMenuOpen((prev) => !prev);
                setProfileMenuOpen(false);
              }}
              aria-expanded={langMenuOpen}
              aria-label="Select language"
              className="inline-flex min-h-[36px] min-w-[36px] items-center gap-1 whitespace-nowrap rounded-full border border-[#141413]/15 bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#141413] shadow-xs backdrop-blur-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
            >
              <span>{currentLangLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#57534E]" />
            </button>

            {langMenuOpen && (
              <div
                role="menu"
                aria-label="Language options"
                className="absolute right-0 top-full z-50 mt-2 w-36 overflow-hidden rounded-2xl border border-[#141413]/12 bg-white/95 p-1.5 shadow-lg backdrop-blur-xl"
              >
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const active = lang.code === language;
                  const labelText = lang.code === 'en' ? 'English (EN)' : lang.nativeLabel;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onLanguageChange(lang.code);
                        setLangMenuOpen(false);
                      }}
                      className={`flex min-h-[36px] w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition ${
                        active
                          ? 'bg-[#141413] text-[#FAF8F4]'
                          : 'text-[#141413] hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <span>{labelText}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop (md+): 3-pill language toggle */}
          <div
            role="group"
            aria-label="Language selection"
            className="hidden items-center rounded-full border border-[#141413]/10 bg-white/70 p-0.5 backdrop-blur-md md:inline-flex"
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

          {/* Desktop (md+): Full Online/Offline pill */}
          <button
            type="button"
            onClick={onToggleSimulatedOffline}
            aria-pressed={simulatedOffline}
            title={
              isEffectiveOnline
                ? 'Online · IndexedDB Synced (Click to test Offline Edge Mode)'
                : 'Offline Edge Mode · IndexedDB Active (Click to go Online)'
            }
            className={`hidden items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87A14] md:inline-flex ${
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
            <div className="relative flex items-center">
              {/* Mobile (< md): Circular initials avatar button + Desktop inline pill */}
              <div className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/80 p-0.5 sm:pl-1 sm:pr-2 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen((prev) => !prev);
                    setLangMenuOpen(false);
                  }}
                  aria-expanded={profileMenuOpen}
                  aria-label={`Account menu for ${authUser.name}`}
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center gap-1.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#141413] font-mono text-[10px] font-bold text-[#FAF8F4]">
                    {getInitials(authUser.name)}
                  </span>
                  <span className="hidden max-w-[96px] truncate text-xs font-semibold text-[#141413] sm:inline">
                    {authUser.name.split(' ')[0]}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onGoLanding}
                  title="Landing Page"
                  aria-label="Return to Landing Page"
                  className="hidden rounded-full p-1 text-[#57534E] transition hover:bg-[#141413]/10 hover:text-[#141413] md:inline-flex"
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                  className="hidden rounded-full p-1 text-[#57534E] transition hover:bg-[#141413]/10 hover:text-[#141413] md:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="User profile menu"
                  className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-[#141413]/12 bg-white/95 p-2 shadow-lg backdrop-blur-xl"
                >
                  <div className="border-b border-[#E5E0D5] px-2.5 py-2">
                    <div className="truncate text-xs font-bold text-[#141413]">
                      {authUser.name}
                    </div>
                    <button
                      type="button"
                      onClick={onToggleSimulatedOffline}
                      className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#57534E] hover:text-[#141413]"
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isEffectiveOnline ? 'bg-[#157A54]' : 'animate-pulse bg-[#C87A14]'
                        }`}
                      />
                      <span>{isEffectiveOnline ? 'Online' : 'Offline Edge Mode'}</span>
                    </button>
                  </div>

                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onGoLanding();
                      }}
                      className="flex min-h-[36px] w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#141413] transition hover:bg-[#FAF8F4]"
                    >
                      <Home className="h-3.5 w-3.5 text-[#57534E]" />
                      <span>Home</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onGoHome();
                      }}
                      className="flex min-h-[36px] w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#141413] transition hover:bg-[#FAF8F4]"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-[#57534E]" />
                      <span>Dashboard</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onSignOut();
                      }}
                      className="flex min-h-[36px] w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#B43D13] transition hover:bg-[#E85D2A]/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onGoLanding}
                title="Landing Page"
                aria-label="Return to Landing Page"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-[#141413]/10 bg-white/70 p-1.5 text-xs font-semibold text-[#57534E] backdrop-blur-md transition hover:bg-white/95 hover:text-[#141413]"
              >
                <Home className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/10 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#141413] backdrop-blur-md transition hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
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
