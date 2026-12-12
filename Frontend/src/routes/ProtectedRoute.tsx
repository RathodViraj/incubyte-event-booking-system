import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import type { UserRole } from '../types/api';

interface ProtectedRouteProps {
  requiredRole?: UserRole;
}

function getHomePathForRole(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'event_staff') return '/staff';
  return '/events';
}

function getLoginPathForRole(requiredRole?: UserRole): string {
  if (requiredRole === 'admin') return '/admin/login';
  if (requiredRole === 'event_staff') return '/staff/login';
  return '/login';
}

export function ProtectedRoute({ requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to={getLoginPathForRole(requiredRole)}
        replace
        state={{ from: location }}
      />
    );
  }

  if (requiredRole && user.role !== requiredRole) {
    const homePath = getHomePathForRole(user.role);
    const homeLabel =
      user.role === 'admin'
        ? 'Open Admin Studio'
        : user.role === 'event_staff'
          ? 'Open Staff Check-In'
          : 'Return to Upcoming Events';

    const title =
      requiredRole === 'admin'
        ? 'Admin access required'
        : requiredRole === 'event_staff'
          ? 'Event staff access required'
          : 'Standard user access required';

    const description =
      requiredRole === 'admin'
        ? `Your current pass (${user.email}) is not scoped for Admin Studio. Event management and staff provisioning require an administrator account.`
        : requiredRole === 'event_staff'
          ? `Your current pass (${user.email}) does not have Event Staff permissions. Ticket scanning and attendance check-in require an assigned event_staff account.`
          : `Operational accounts (${user.email}) cannot create or hold personal ticket bookings.`;

    return (
      <section className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-stone-300 dark:border-zinc-800 bg-[var(--surface-elevated)] p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 font-mono text-xs uppercase tracking-widest text-rose-600 dark:text-rose-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            403 · Clearance Insufficient
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            {description}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={homePath}
              className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-all"
            >
              {homeLabel}
              <span aria-hidden="true">-&gt;</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <Outlet />;
}

export function GuestOnlyRoute() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;
  const fallbackDestination = user ? getHomePathForRole(user.role) : '/events';
  const destination = state?.from?.pathname || fallbackDestination;

  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
