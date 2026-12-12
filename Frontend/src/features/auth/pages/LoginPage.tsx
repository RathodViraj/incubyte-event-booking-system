import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../../api/client';
import { useAuth } from '../AuthContext';
import { AuthShell } from '../components/AuthShell';
import { CredentialLoginForm } from '../components/CredentialLoginForm';
import { GatePassDeck } from '../components/GatePassDeck';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;

  const [hasInput, setHasInput] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = state?.from?.pathname || '/events';

  const handleSubmit = async (credentials: {
    email: string;
    password: string;
  }) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      await login(credentials);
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
      badge="Sign In"
      title="Sign in to your account"
      subtitle="Enter your registered credentials to book seats, inspect your bookings, or manage passes."
      footerPrompt="Don't have an account?"
      footerLinkLabel="Create an account"
      footerLinkTo="/register"
      showcase={
        <GatePassDeck
          portal="user"
          hasInput={hasInput}
          isSubmitting={isSubmitting}
          hasError={Boolean(serverError)}
        />
      }
    >
      <CredentialLoginForm
        emailPlaceholder="you@example.com"
        submitLabel="Verify & Enter"
        loadingLabel="Verifying Pass..."
        isSubmitting={isSubmitting}
        serverError={serverError}
        onInputChange={setHasInput}
        onSubmitCredentials={handleSubmit}
      />

      <div className="mt-5 border-t border-[var(--border-hairline)] pt-4 text-center">
        <p className="text-xs text-[var(--ink-muted)]">
          Organizer or gate check-in team?{' '}
          <Link
            to="/staff/login"
            className="font-semibold text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-4 hover:decoration-[var(--accent)]"
          >
            Staff &amp; Admin Portal
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
