import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../../api/client';
import { Button } from '../../../components/Button';
import { EyeIcon, EyeOffIcon } from '../../../components/Icons';
import { useAuth } from '../AuthContext';
import { AuthShell } from '../components/AuthShell';
import { LiveTicketPass } from '../components/LiveTicketPass';
import { validateRegisterForm, type RegisterFormErrors } from '../validation';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverDetails, setServerDetails] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateRegisterForm({ name, email, password });
    setFieldErrors(errors);
    setServerError(null);
    setServerDetails([]);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/events', { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
        setServerDetails(error.details.map((detail) => detail.message));
      } else {
        setServerError('Unable to create account right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="New Account"
      title="Create your account"
      subtitle="Sign up once to unlock instant seat reservations, booking history, and ticket cancellation."
      footerPrompt="Already have an account?"
      footerLinkLabel="Sign in"
      footerLinkTo="/login"
      showcase={
        <LiveTicketPass
          name={name}
          email={email}
          passwordLength={password.length}
          isSubmitting={isSubmitting}
        />
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
          >
            <p className="font-medium">{serverError}</p>
            {serverDetails.length > 0 && (
              <ul className="mt-1.5 list-disc pl-4 text-xs space-y-0.5">
                {serverDetails.map((detail, idx) => (
                  <li key={idx}>{detail}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="register-name"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Full Name
          </label>
          <input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) {
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
              }
            }}
            placeholder="Ada Lovelace"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? 'register-name-error' : undefined
            }
            className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-4 py-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 transition-all"
          />
          {fieldErrors.name && (
            <p
              id="register-name-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Email Address
          </label>
          <input
            id="register-email"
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
            placeholder="ada@example.com"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? 'register-email-error' : undefined
            }
            className="mt-2 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-4 py-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 transition-all"
          />
          {fieldErrors.email && (
            <p
              id="register-email-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="register-password"
              className="block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
            >
              Password
            </label>
            <span
              className={`font-mono text-[10px] uppercase tracking-wider ${
                password.length >= 8
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[var(--ink-subtle)]'
              }`}
            >
              {password.length}/8+ chars
            </span>
          </div>
          <div className="relative mt-2">
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder="At least 8 characters"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'register-password-error' : undefined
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
              id="register-password-error"
              className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {fieldErrors.password}
            </p>
          )}
        </div>

        <Button
          type="submit"
          isLoading={isSubmitting}
          loadingLabel="Creating Account..."
          showArrow
          className="w-full mt-2"
        >
          Create Account
        </Button>
      </form>
    </AuthShell>
  );
}
