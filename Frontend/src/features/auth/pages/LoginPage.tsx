import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../../api/client';
import { Button } from '../../../components/Button';
import { EyeIcon, EyeOffIcon } from '../../../components/Icons';
import { useAuth } from '../AuthContext';
import { AuthShell } from '../components/AuthShell';
import { GatePassDeck } from '../components/GatePassDeck';
import { validateLoginForm, type LoginFormErrors } from '../validation';

interface LoginPageProps {
  defaultPortal?: 'user' | 'admin';
}

export function LoginPage({ defaultPortal = 'user' }: LoginPageProps) {
  const { login, adminLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;

  const [portal, setPortal] = useState<'user' | 'admin'>(defaultPortal);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setPortal(defaultPortal);
    setServerError(null);
    setFieldErrors({});
  }, [defaultPortal]);

  const isAdminPortal = portal === 'admin';
  const redirectTo =
    state?.from?.pathname || (isAdminPortal ? '/admin' : '/events');

  const switchPortal = (nextPortal: 'user' | 'admin') => {
    if (isSubmitting || nextPortal === portal) return;
    setPortal(nextPortal);
    setServerError(null);
    setFieldErrors({});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);
    setServerError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const credentials = { email: email.trim(), password };
      if (isAdminPortal) {
        await adminLogin(credentials);
      } else {
        await login(credentials);
      }
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge={isAdminPortal ? 'Admin Sign In' : 'Sign In'}
      title={
        isAdminPortal ? 'Sign in to Admin Studio' : 'Sign in to your account'
      }
      subtitle={
        isAdminPortal
          ? 'Dedicated organizer endpoint for publishing events, managing inventory, and adjusting seat counts.'
          : 'Enter your registered credentials to book seats, inspect your bookings, or manage passes.'
      }
      footerPrompt={
        isAdminPortal
          ? 'Looking for standard member access?'
          : "Don't have an account?"
      }
      footerLinkLabel={
        isAdminPortal ? 'Create member account' : 'Create an account'
      }
      footerLinkTo="/register"
      showcase={
        <GatePassDeck
          portal={portal}
          hasInput={Boolean(email.trim() || password)}
          isSubmitting={isSubmitting}
          hasError={Boolean(serverError)}
        />
      }
    >
      {/* Separate User vs Admin Login Portal Switcher */}
      <div
        role="group"
        aria-label="Select sign in portal"
        className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-1"
      >
        <button
          type="button"
          onClick={() => switchPortal('user')}
          aria-pressed={!isAdminPortal}
          className={`rounded-lg px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
            !isAdminPortal
              ? 'bg-[var(--accent)] text-white shadow-xs'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Member Sign In
        </button>
        <button
          type="button"
          onClick={() => switchPortal('admin')}
          aria-pressed={isAdminPortal}
          className={`rounded-lg px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
            isAdminPortal
              ? 'bg-[var(--accent)] text-white shadow-xs'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Admin Sign In
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
          >
            {serverError}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Email Address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            placeholder={isAdminPortal ? 'admin@billet.dev' : 'you@example.com'}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? 'login-email-error' : undefined
            }
            className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-4 py-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 transition-all"
          />
          {fieldErrors.email && (
            <p
              id="login-email-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Password
          </label>
          <div className="relative mt-2">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'login-password-error' : undefined
              }
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-4 py-3 pr-11 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p
              id="login-password-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.password}
            </p>
          )}
        </div>

        <Button
          type="submit"
          isLoading={isSubmitting}
          loadingLabel={
            isAdminPortal ? 'Verifying Admin...' : 'Verifying Pass...'
          }
          showArrow
          className="w-full mt-2"
        >
          {isAdminPortal ? 'Verify & Enter Admin' : 'Verify & Enter'}
        </Button>
      </form>
    </AuthShell>
  );
}
