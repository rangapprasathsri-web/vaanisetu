import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { LocalAuthUser } from './Header';

interface LoginPageProps {
  onSuccess: (user: LocalAuthUser) => void;
  onContinueGuest: () => void;
  onGoHome: () => void;
}

type LoginTab = 'phone' | 'quick';

export function LoginPage({ onSuccess, onContinueGuest, onGoHome }: LoginPageProps) {
  const [tab, setTab] = useState<LoginTab>('phone');
  const [phone, setPhone] = useState('9876543210');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickState, setQuickState] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!otpSent) {
      const cleaned = phone.replace(/\D/g, '');
      if (cleaned.length < 10) {
        setError('Enter a valid 10-digit Indian mobile number.');
        return;
      }
      setOtpSent(true);
      setOtp('123456');
      return;
    }

    if (otp.trim() !== '123456') {
      setError('Invalid demo OTP. Use 123456 for instant local verification.');
      return;
    }

    onSuccess({
      name: phoneName.trim() || `Citizen (${phone.slice(-4)})`,
      phone: `+91 ${phone.replace(/\D/g, '').slice(-10)}`,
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
            Zero-key local sign-in · Pre-fills your Verified Civic Pass
          </p>
        </div>

        {/* Two Simple Zero-Key Tabs */}
        <div
          role="tablist"
          aria-label="Local Sign-In Method"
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
                  className="w-full bg-transparent font-mono text-sm font-semibold text-[#141413] outline-none"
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
                      Demo OTP
                    </label>
                    <span className="font-mono text-[10.5px] font-semibold text-[#157A54]">
                      Demo code: 123456
                    </span>
                  </div>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    maxLength={6}
                    className="mt-1.5 w-full rounded-xl border border-[#141413]/10 bg-white/75 px-3.5 py-2 font-mono text-sm font-bold tracking-widest text-[#141413] outline-none backdrop-blur-md focus:border-[#141413]"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#E85D2A] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#d24f20]"
            >
              {otpSent ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Verify &amp; Sign In</span>
                </>
              ) : (
                <>
                  <span>Send Demo OTP</span>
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

        {/* Prominent Guest Link */}
        <div className="mt-6 border-t border-[#141413]/10 pt-4 text-center">
          <button
            type="button"
            onClick={onContinueGuest}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#57534E] transition hover:text-[#141413]"
          >
            <span>Continue without signing in</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.main>
  );
}

