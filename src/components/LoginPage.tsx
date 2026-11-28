import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ConfirmationResult,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { firebaseAuth, isFirebaseConfigured } from '../services/firebase';
import { LocalAuthUser } from './Header';

interface LoginPageProps {
  onSuccess: (user: LocalAuthUser) => void;
  onContinueGuest: () => void;
  onGoHome: () => void;
}

type LoginTab = 'phone' | 'quick';

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-verification-code':
      return 'Invalid OTP code. Please check the 6-digit SMS code and try again.';
    case 'auth/too-many-requests':
      return 'Too many OTP attempts. Please wait a few minutes or continue as Guest.';
    case 'auth/billing-not-enabled':
      return 'SMS billing is not enabled on this Firebase project. Use Quick Citizen Sign-In or Guest mode.';
    case 'auth/quota-exceeded':
      return 'SMS OTP quota exceeded for today. Use Quick Citizen Sign-In or Guest mode.';
    case 'auth/invalid-phone-number':
      return 'Please enter a valid 10-digit Indian mobile number.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing sign-in.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication Settings.';
    default:
      return err instanceof Error ? err.message : 'Unable to verify OTP. Please try again.';
  }
}

export function LoginPage({ onSuccess, onContinueGuest, onGoHome }: LoginPageProps) {
  const [tab, setTab] = useState<LoginTab>('phone');
  const [phone, setPhone] = useState(isFirebaseConfigured ? '' : '9876543210');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickState, setQuickState] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  const cleanupRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupRecaptcha();
    };
  }, []);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const digits = phone.replace(/\D/g, '');

    if (!otpSent) {
      if (digits.length !== 10) {
        setError('Enter a valid 10-digit Indian mobile number.');
        return;
      }

      if (isFirebaseConfigured && firebaseAuth) {
        setSubmitting(true);
        try {
          cleanupRecaptcha();
          const verifier = new RecaptchaVerifier(firebaseAuth, 'recaptcha-container', {
            size: 'invisible'
          });
          recaptchaRef.current = verifier;
          const formattedPhone = `+91${digits}`;
          const confirmation = await signInWithPhoneNumber(firebaseAuth, formattedPhone, verifier);
          confirmationRef.current = confirmation;
          setOtpSent(true);
        } catch (err) {
          cleanupRecaptcha();
          setError(formatFirebaseAuthError(err));
        } finally {
          setSubmitting(false);
        }
        return;
      }

      // Zero-Key Local Demo Mode fallback
      setOtpSent(true);
      setOtp('123456');
      return;
    }

    if (isFirebaseConfigured && confirmationRef.current) {
      if (otp.trim().length < 6) {
        setError('Enter the 6-digit SMS verification code.');
        return;
      }
      setSubmitting(true);
      try {
        const cred = await confirmationRef.current.confirm(otp.trim());
        onSuccess({
          uid: cred.user.uid,
          name:
            phoneName.trim() ||
            cred.user.displayName ||
            `Citizen (${digits.slice(-4)})`,
          phone: cred.user.phoneNumber || `+91 ${digits}`,
          signedInAt: Date.now()
        });
      } catch (err) {
        setError(formatFirebaseAuthError(err));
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

    onSuccess({
      name: phoneName.trim() || `Citizen (${digits.slice(-4)})`,
      phone: `+91 ${digits}`,
      signedInAt: Date.now()
    });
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
      setError(formatFirebaseAuthError(err));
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
      <div id="recaptcha-container" />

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
            {isFirebaseConfigured
              ? 'SMS Phone Verification · Pre-fills your Verified Civic Pass'
              : 'Zero-key local sign-in · Pre-fills your Verified Civic Pass'}
          </p>
          {!isFirebaseConfigured && (
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#141413]/10 bg-white/75 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#57534E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#157A54]" />
              Local Demo Mode
            </span>
          )}
        </div>

        {/* Two Simple Tabs */}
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
            <span>Phone + OTP</span>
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

        {tab === 'phone' ? (
          <form onSubmit={handlePhoneSubmit} className="mt-5 space-y-4">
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
                  disabled={otpSent && isFirebaseConfigured}
                  className="w-full bg-transparent font-mono text-sm font-semibold text-[#141413] outline-none disabled:opacity-60"
                />
              </div>
            </div>

            {otpSent && (
              <>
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

                <div>
                  <div className="flex items-center justify-between">
                    <label className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
                      {isFirebaseConfigured ? 'SMS OTP' : 'Demo OTP'}
                    </label>
                    {!isFirebaseConfigured && (
                      <span className="font-mono text-[10.5px] font-semibold text-[#157A54]">
                        Demo code: 123456
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder={isFirebaseConfigured ? '6-digit SMS code' : '123456'}
                    maxLength={6}
                    className="mt-1.5 w-full rounded-xl border border-[#141413]/10 bg-white/75 px-3.5 py-2 font-mono text-sm font-bold tracking-widest text-[#141413] outline-none backdrop-blur-md focus:border-[#141413]"
                  />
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
                  <span>Verify &amp; Sign In</span>
                </>
              ) : (
                <>
                  <span>{isFirebaseConfigured ? 'Send SMS OTP' : 'Send Demo OTP'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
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
