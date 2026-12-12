import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../../api/client';
import { useAuth } from '../AuthContext';
import { AuthShell } from '../components/AuthShell';
import { CredentialLoginForm } from '../components/CredentialLoginForm';
import { GatePassDeck } from '../components/GatePassDeck';

type OperationsPortal = 'event_staff' | 'admin';

interface OperationsLoginPageProps {
  defaultPortal?: OperationsPortal;
}

export function OperationsLoginPage({
  defaultPortal = 'event_staff',
}: OperationsLoginPageProps) {
  const { staffLogin, adminLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;

  const [portal, setPortal] = useState<OperationsPortal>(defaultPortal);
  const [hasInput, setHasInput] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setPortal(defaultPortal);
    setServerError(null);
  }, [defaultPortal]);

  const isAdminPortal = portal === 'admin';
  const redirectTo =
    state?.from?.pathname || (isAdminPortal ? '/admin' : '/staff');

  const switchPortal = (nextPortal: OperationsPortal) => {
    if (isSubmitting || nextPortal === portal) return;
    setPortal(nextPortal);
    setServerError(null);
  };

  const handleSubmit = async (credentials: {
    email: string;
    password: string;
  }) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      if (isAdminPortal) {
        await adminLogin(credentials);
      } else {
        await staffLogin(credentials);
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
      badge={isAdminPortal ? 'Admin Sign In' : 'Event Staff Sign In'}
      title={
        isAdminPortal ? 'Sign in to Admin Studio' : 'Sign in to Staff Check-In'
      }
      subtitle={
        isAdminPortal
          ? 'Dedicated organizer endpoint for publishing events, managing staff assignments, and adjusting seat inventory.'
          : 'Dedicated event staff endpoint for scanning attendee QR codes and marking event attendance.'
      }
      footerPrompt="Looking for standard member access?"
      footerLinkLabel="Member Sign In"
      footerLinkTo="/login"
      showcase={
        <GatePassDeck
          portal={portal}
          hasInput={hasInput}
          isSubmitting={isSubmitting}
          hasError={Boolean(serverError)}
        />
      }
    >
      <div
        role="group"
        aria-label="Select operations portal"
        className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-1"
      >
        <button
          type="button"
          onClick={() => switchPortal('event_staff')}
          aria-pressed={!isAdminPortal}
          className={`rounded-lg px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition-all cursor-pointer ${
            !isAdminPortal
              ? 'bg-[var(--accent)] text-white shadow-xs'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Event Staff Sign In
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

      <CredentialLoginForm
        emailPlaceholder={
          isAdminPortal ? 'admin@billet.dev' : 'staff@billet.dev'
        }
        submitLabel={
          isAdminPortal ? 'Verify & Enter Admin' : 'Verify & Enter Staff Portal'
        }
        loadingLabel={
          isAdminPortal ? 'Verifying Admin...' : 'Verifying Staff Badge...'
        }
        isSubmitting={isSubmitting}
        serverError={serverError}
        onInputChange={setHasInput}
        onSubmitCredentials={handleSubmit}
      />
    </AuthShell>
  );
}
