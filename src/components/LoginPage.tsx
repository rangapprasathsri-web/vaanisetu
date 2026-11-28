import { useState } from 'react';
import { motion } from 'framer-motion';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Lock, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { firebaseAuth, isFirebaseConfigured } from '../services/firebase';
import {
  accountExists,
  createPhoneAccount,
  signInWithPhonePassword
} from '../utils/authStore';
import { LocalAuthUser } from './Header';

interface LoginPageProps {
  onSuccess: (user: LocalAuthUser) => void;
  onContinueGuest: () => void;
  onGoHome: () => void;
}

type LoginTab = 'phone' | 'quick';
type PhoneAuthMode = 'signin' | 'signup';
type OtpMode = 'twilio' | 'demo';

function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing sign-in.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Authentication Settings.';
  }
  return err instanceof Error ? err.message : 'Unable to sign in with Google.';
}

export function LoginPage({ onSuccess, onContinueGuest, onGoHome }: LoginPageProps) {
  const [tab, setTab] = useState<LoginTab>('phone');
  const [phoneMode, setPhoneMode] = useState<PhoneAuthMode>('signin');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpMode, setOtpMode] = useState<OtpMode>('demo');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickState, setQuickState] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const switchPhoneMode = (mode: PhoneAuthMode) => {
    setPhoneMode(mode);
    setOtpSent(false);
    setOtp('');
    setPassword('');
    setError(null);
    setSentNotice(null);
    setIsDemoMode(false);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentNotice(null);

    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signInWithPhonePassword(digits, password);
      if (!result.ok) {
        setError(result.error || 'Incorrect password. Please try again.');
        return;
      }

      onSuccess({
        uid: result.uid,
        name: result.name || `Citizen (${digits.slice(-4)})`,
        phone: result.phone || `+91 ${digits}`,
        signedInAt: Date.now()
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const digits = phone.replace(/\D/g, '');

    if (!otpSent) {
      if (digits.length !== 10) {
        setError('Enter a valid 10-digit Indian mobile number.');
        return;
      }

      if (accountExists(digits)) {
        setError('An account already exists for this number. Switch to Sign In.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/otp-send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: digits })
        });

        if (res.ok) {
          setOtpMode('twilio');
          setIsDemoMode(false);
          setOtpSent(true);
          setOtp('');
          setSentNotice(`OTP sent via SMS to +91 ${digits}`);
          return;
        }

        if (res.status === 501 || res.status === 404 || res.status === 405) {
          setOtpMode('demo');
          setIsDemoMode(true);
          setOtpSent(true);
          setOtp('123456');
          setSentNotice(null);
          return;
        }

        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setError(errData.error || 'Could not send OTP. Please try again.');
      } catch {
        setOtpMode('demo');
        setIsDemoMode(true);
        setOtpSent(true);
        setOtp('123456');
        setSentNotice(null);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (otpMode === 'twilio') {
      if (otp.trim().length < 4) {
        setError('Enter the 6-digit SMS verification code.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/otp-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: digits, code: otp.trim() })
        });
        const data = (await res.json().catch(() => ({}))) as { verified?: boolean; error?: string };
        if (res.ok && data.verified) {
          const created = await createPhoneAccount(digits, password, phoneName.trim());
          if (!created.ok) {
            setError(created.error || 'Unable to create account.');
            return;
          }
          onSuccess({
            uid: created.uid,
            name: created.name || `Citizen (${digits.slice(-4)})`,
            phone: created.phone || `+91 ${digits}`,
            signedInAt: Date.now()
          });
          return;
        }
        setError(data.error || 'Invalid or expired OTP code. Please try again.');
      } catch {
        setError('Unable to verify OTP right now. Please try again.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Zero-Key Local Demo OTP verification
    if (otp.trim() !== '123456') {
      setError('Invalid demo OTP. Use 123456 for instant local verification.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPhoneAccount(digits, password, phoneName.trim());
      if (!created.ok) {
        setError(created.error || 'Unable to create account.');
        return;
      }
      onSuccess({
        uid: created.uid,
        name: created.name || `Citizen (${digits.slice(-4)})`,
        phone: created.phone || `+91 ${digits}`,
        signedInAt: Date.now()
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!quickName.trim()) {
      setError('Please enter your name to continue.');
      return;
    }
    onSuccess({
      name: quickName.trim(),
      state: quickState.trim() || undefined,
      signedInAt: Date.now()
    });
  };

  const handleGoogleSignIn = async () => {
    if (!isFirebaseConfigured || !firebaseAuth) return;
    setError(null);
    setSubmitting(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(firebaseAuth, provider);
      onSuccess({
        uid: cred.user.uid,
        name: cred.user.displayName || cred.user.email?.split('@')[0] || 'Citizen',
        phone: cred.user.phoneNumber || undefined,
        signedInAt: Date.now()
      });
    } catch (err) {
      setError(formatGoogleAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.main
      key="login-page"
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.985 }}
      transition={{ duration: 0.25 }}
      className="mx-auto flex min-h-[82vh] max-w-md flex-col items-center justify-center px-4 py-10"
    >
      <div className="relative w-full overflow-hidden rounded-3xl border border-white/80 bg-white/55 p-7 shadow-[0_8px_40px_rgba(20,20,19,0.06)] backdrop-blur-2xl sm:p-8">
        {/* Specular top-edge highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
        />

        {/* Wordmark returning home */}
        <div className="text-center">
          <button
            type="button"
            onClick={onGoHome}
            className="cursor-pointer font-serif text-3xl tracking-tight text-[#141413] transition-opacity hover:opacity-75"
          >
            VaaniSetu
          </button>
          <p className="mt-1.5 text-xs text-[#57534E]">
            {phoneMode === 'signin'
              ? 'Sign in with your mobile number & password'
              : 'Verify your number once via SMS OTP to create an account'}
          </p>
          {isDemoMode && (
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#141413]/10 bg-white/75 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#57534E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#157A54]" />
              Local Demo Mode
            </span>
          )}
        </div>

        {/* Two Top Tabs: Phone vs Quick Citizen */}
        <div
          role="tablist"
          aria-label="Sign-In Method"
          className="mt-6 grid grid-cols-2 gap-1 rounded-full border border-[#141413]/10 bg-white/70 p-1 backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'phone'}
            onClick={() => {
              setTab('phone');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'phone'
                ? 'bg-[#141413] text-[#FAF8F4]'
                : 'text-[#57534E] hover:text-[#141413]'
            }`}
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Phone</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quick'}
            onClick={() => {
              setTab('quick');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'quick'
                ? 'bg-[#141413] text-[#FAF8F4]'
                : 'text-[#57534E] hover:text-[#141413]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Quick Citizen</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#E85D2A]/35 bg-[#E85D2A]/10 px-3 py-2 text-xs font-medium text-[#9A3311]"
          >
            {error}
          </div>
        )}

        {sentNotice && !error && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#157A54]/30 bg-[#157A54]/10 px-3 py-2 text-xs font-medium text-[#157A54]"
          >
            {sentNotice}
          </div>
        )}

        {tab === 'phone' ? (
          <div className="mt-5 space-y-4">
            {/* 2-Mode Toggle: Sign In (default) | Create Account */}
            <div
              role="group"
              aria-label="Phone Authentication Mode"
              className="flex items-center justify-center gap-4 border-b border-[#141413]/10 pb-2.5 text-xs"
            >
              <button
                type="button"
                onClick={() => switchPhoneMode('signin')}
                className={`font-semibold transition ${
                  phoneMode === 'signin'
                    ? 'text-[#141413] underline decoration-[#E85D2A] decoration-2 underline-offset-8'
                    : 'text-[#57534E] hover:text-[#141413]'
                }`}
              >
                Sign In
              </button>
              <span className="text-[#141413]/20">|</span>
              <button
                type="button"
                onClick={() => switchPhoneMode('signup')}
                className={`font-semibold transition ${
                  phoneMode === 'signup'
                    ? 'text-[#141413] underline decoration-[#E85D2A] decoration-2 underline-offset-8'
                    : 'text-[#57534E] hover:text-[#141413]'
                }`}
              >
                Create Account (OTP)
              </button>
            </div>

            {phoneMode === 'signin' ? (
              <form onSubmit={handleSignInSubmit} className="space-y-4">
                <div>
                  <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                    Mobile Number
                  </label>
                  <div className="mt-1.5 flex items-center rounded-xl border border-[#141413]/10 bg-white/75 px-3 py-2 backdrop-blur-md focus-within:border-[#141413]">
                    <span className="mr-2 font-mono text-xs font-bold text-[#57534E]">+91</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      maxLength={10}
                      className="w-full bg-transparent font-mono text-sm font-semibold text-[#141413] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                    Password
                  </label>
                  <div className="mt-1.5 flex items-center rounded-xl border border-[#141413]/10 bg-white/75 px-3 py-2 backdrop-blur-md focus-within:border-[#141413]">
                    <Lock className="mr-2 h-3.5 w-3.5 text-[#57534E]" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full bg-transparent text-sm font-medium text-[#141413] outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#E85D2A] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#d24f20] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignUpSubmit} className="space-y-4">
                <div>
                  <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                    Mobile Number
                  </label>
                  <div className="mt-1.5 flex items-center rounded-xl border border-[#141413]/10 bg-white/75 px-3 py-2 backdrop-blur-md focus-within:border-[#141413]">
                    <span className="mr-2 font-mono text-xs font-bold text-[#57534E]">+91</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      maxLength={10}
                      disabled={otpSent}
                      className="w-full bg-transparent font-mono text-sm font-semibold text-[#141413] outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                {!otpSent && (
                  <div>
                    <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                      Your Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={phoneName}
                      onChange={(e) => setPhoneName(e.target.value)}
                      placeholder="e.g., Kanimozhi / Arjun"
                      className="mt-1.5 w-full rounded-xl border border-[#141413]/10 bg-white/75 px-3.5 py-2 text-sm font-medium text-[#141413] outline-none backdrop-blur-md focus:border-[#141413]"
                    />
                  </div>
                )}

                {otpSent && (
                  <>
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                          {otpMode === 'twilio' ? 'SMS OTP' : 'Demo OTP'}
                        </label>
                        {otpMode === 'demo' && (
                          <span className="font-mono text-[10.5px] font-semibold text-[#157A54]">
                            Demo code: 123456
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder={otpMode === 'twilio' ? '6-digit SMS code' : '123456'}
                        maxLength={6}
                        className="mt-1.5 w-full rounded-xl border border-[#141413]/10 bg-white/75 px-3.5 py-2 font-mono text-sm font-bold tracking-widest text-[#141413] outline-none backdrop-blur-md focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                        Create Password (min 6 chars)
                      </label>
                      <div className="mt-1.5 flex items-center rounded-xl border border-[#141413]/10 bg-white/75 px-3 py-2 backdrop-blur-md focus-within:border-[#141413]">
                        <Lock className="mr-2 h-3.5 w-3.5 text-[#57534E]" />
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Set a password for future logins"
                          className="w-full bg-transparent text-sm font-medium text-[#141413] outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#E85D2A] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#d24f20] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <span>Please wait...</span>
                  ) : otpSent ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Verify &amp; Create Account</span>
                    </>
                  ) : (
                    <>
                      <span>Send SMS OTP</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleQuickSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                Citizen Name
              </label>
              <input
                type="text"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="e.g., Priya Verma"
                className="mt-1.5 w-full rounded-xl border border-[#141413]/10 bg-white/75 px-3.5 py-2 text-sm font-medium text-[#141413] outline-none backdrop-blur-md focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                State / UT (Optional)
              </label>
              <input
                type="text"
                value={quickState}
                onChange={(e) => setQuickState(e.target.value)}
                placeholder="e.g., Tamil Nadu, Karnataka"
                className="mt-1.5 w-full rounded-xl border border-[#141413]/10 bg-white/75 px-3.5 py-2 text-sm font-medium text-[#141413] outline-none backdrop-blur-md focus:border-[#141413]"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#141413] px-5 py-2.5 text-sm font-bold text-[#FAF8F4] shadow-md transition hover:bg-[#E85D2A]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Sign In Locally</span>
            </button>
          </form>
        )}

        {/* Continue with Google (when Firebase is configured) + Guest Link */}
        <div className="mt-6 space-y-3 border-t border-[#141413]/10 pt-4 text-center">
          {isFirebaseConfigured && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#141413]/15 bg-white/85 px-4 py-2 text-xs font-semibold text-[#141413] shadow-sm transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          )}

          <button
            type="button"
            onClick={onContinueGuest}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] transition hover:text-[#141413]"
          >
            <span>Continue as Guest</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.main>
  );
}
