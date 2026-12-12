import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button';
import { EyeIcon, EyeOffIcon } from '../../../components/Icons';
import { validateLoginForm, type LoginFormErrors } from '../validation';

interface CredentialLoginFormProps {
  emailPlaceholder: string;
  submitLabel: string;
  loadingLabel: string;
  isSubmitting: boolean;
  serverError: string | null;
  onInputChange?: (hasInput: boolean) => void;
  onSubmitCredentials: (credentials: {
    email: string;
    password: string;
  }) => Promise<void>;
}

export function CredentialLoginForm({
  emailPlaceholder,
  submitLabel,
  loadingLabel,
  isSubmitting,
  serverError,
  onInputChange,
  onSubmitCredentials,
}: CredentialLoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFormErrors>({});

  const updateInputState = (nextEmail: string, nextPassword: string) => {
    onInputChange?.(Boolean(nextEmail.trim() || nextPassword));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    await onSubmitCredentials({ email: email.trim(), password });
  };

  return (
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
            const nextEmail = e.target.value;
            setEmail(nextEmail);
            updateInputState(nextEmail, password);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          placeholder={emailPlaceholder}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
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
              const nextPassword = e.target.value;
              setPassword(nextPassword);
              updateInputState(email, nextPassword);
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
        loadingLabel={loadingLabel}
        showArrow
        className="w-full mt-2"
      >
        {submitLabel}
      </Button>
    </form>
  );
}
