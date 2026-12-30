import { useState, type FormEvent } from 'react';
import { authService, AuthError, type AuthUser } from '../services/auth';

type Mode = 'login' | 'signup';
type BusyAction = 'submit' | 'guest' | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6;

export default function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyAction>(null);

  const isBusy = busy !== null;
  const isSignup = mode === 'signup';

  function switchMode(next: Mode) {
    setMode(next);
    setFormError(null);
    setFieldErrors({});
  }

  function validate(): boolean {
    const errors: { email?: string; password?: string } = {};
    if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD)
      errors.password = `Use at least ${MIN_PASSWORD} characters.`;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function run(action: BusyAction, fn: () => Promise<AuthUser>) {
    setBusy(action);
    setFormError(null);
    try {
      const user = await fn();
      onAuthenticated(user);
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (isBusy || !validate()) return;
    void run('submit', () =>
      isSignup ? authService.signup(email, password) : authService.login(email, password),
    );
  }

  const inputCls = (invalid: boolean) =>
    `w-full rounded-xl border bg-[#162038] px-4 py-3.5 text-base text-[#F8FAFC] placeholder:text-[#8B9BB4] outline-none transition-colors focus:border-[#A78BFA] ${
      invalid ? 'border-[#FB7185]' : 'border-[rgba(148,163,184,0.12)]'
    }`;

  const tabCls = (active: boolean) =>
    `flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition-colors ${
      active ? 'bg-[#7C3AED]/25 text-[#EDE9FE] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]' : 'text-[#8B9BB4] hover:text-[#CBD5E1]'
    }`;

  return (
    <div
      className="moggle-atmosphere mx-auto flex min-h-dvh w-full max-w-md flex-col px-5"
      style={{
        paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Brand */}
      <div className="moggle-enter pt-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#A78BFA]/35 bg-gradient-to-br from-[#7C3AED] to-[#38BDF8] text-lg font-extrabold text-white shadow-[0_10px_28px_-10px_rgba(124,58,237,0.9)]">
          M
        </div>
        <div className="mt-3 text-[11px] font-semibold uppercase tracking-widest text-[#C4B5FD]">Moggle</div>
        <h1 className="mt-1.5 text-3xl font-extrabold leading-tight text-[#F8FAFC]">Your face, measured locally.</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]/75">
          {isSignup ? 'Create an account to save your scans on this device.' : 'Welcome back. Pick up right where you left off.'}
        </p>
      </div>

      {/* Mode toggle */}
      <div className="mt-7 flex rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#10172A] p-1 shadow-card" role="tablist" aria-label="Log in or sign up">
        <button type="button" role="tab" aria-selected={!isSignup} className={tabCls(!isSignup)} onClick={() => switchMode('login')}>
          Log In
        </button>
        <button type="button" role="tab" aria-selected={isSignup} className={tabCls(isSignup)} onClick={() => switchMode('signup')}>
          Sign Up
        </button>
      </div>

      {formError && (
        <div role="alert" className="mt-4 rounded-xl border border-[#FB7185]/40 bg-[rgba(244,63,94,0.14)] p-3 text-sm text-[#FB7185]">
          {formError}
        </div>
      )}

      {/* Email + password */}
      <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
        <div>
          <label htmlFor="auth-email" className="mb-1.5 block text-sm font-semibold text-[#CBD5E1]">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete={isSignup ? 'email' : 'username'}
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            disabled={isBusy}
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
            }}
            onBlur={() => {
              if (email && !EMAIL_RE.test(email.trim()))
                setFieldErrors((f) => ({ ...f, email: 'Enter a valid email address.' }));
            }}
            className={inputCls(!!fieldErrors.email)}
          />
          {fieldErrors.email && (
            <p id="auth-email-error" className="mt-1.5 text-xs text-[#FB7185]">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label htmlFor="auth-password" className="mb-1.5 block text-sm font-semibold text-[#CBD5E1]">
            Password
          </label>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              placeholder={isSignup ? `At least ${MIN_PASSWORD} characters` : 'Your password'}
              value={password}
              disabled={isBusy}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
              }}
              onBlur={() => {
                if (password && password.length < MIN_PASSWORD)
                  setFieldErrors((f) => ({ ...f, password: `Use at least ${MIN_PASSWORD} characters.` }));
              }}
              className={`${inputCls(!!fieldErrors.password)} pr-20`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 px-4 text-sm font-semibold text-[#A78BFA] disabled:opacity-50"
              disabled={isBusy}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="auth-password-error" className="mt-1.5 text-xs text-[#FB7185]">{fieldErrors.password}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className="moggle-btn-primary w-full px-6 py-4 text-base disabled:opacity-60"
        >
          {busy === 'submit' ? 'Please wait…' : isSignup ? 'Create Account' : 'Log In'}
        </button>
      </form>

      {/* Divider */}
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-[#8B9BB4]">
        <span className="h-px flex-1 bg-[rgba(148,163,184,0.12)]" />
        or
        <span className="h-px flex-1 bg-[rgba(148,163,184,0.12)]" />
      </div>

      <div className="space-y-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void run('guest', () => authService.continueAsGuest())}
          className="moggle-btn-secondary w-full px-6 py-3.5 font-semibold disabled:opacity-60"
        >
          {busy === 'guest' ? 'Please wait…' : 'Continue as Guest'}
        </button>
        <p className="text-center text-[11px] leading-relaxed text-[#8B9BB4]">
          Guest mode keeps everything on this device. Create an account to keep a local login.
        </p>
      </div>

      {/* Privacy note (exact wording) */}
      <p className="mt-auto pt-8 text-center text-xs leading-relaxed text-[#8B9BB4]">
        Photos are analyzed 100% on-device and never uploaded.
      </p>
    </div>
  );
}
