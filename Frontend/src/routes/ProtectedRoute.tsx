import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import type { UserRole } from '../types/api';

interface ProtectedRouteProps {
  requiredRole?: UserRole;
}

export function ProtectedRoute({ requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    const loginPath = requiredRole === 'admin' ? '/admin/login' : '/login';
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }

  if (requiredRole && user.role !== requiredRole) {
    const isAdminRequired = requiredRole === 'admin';
    return (
      <section className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-stone-300 dark:border-zinc-800 bg-[var(--surface-elevated)] p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 font-mono text-xs uppercase tracking-widest text-rose-600 dark:text-rose-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            403 · Clearance Insufficient
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            {isAdminRequired
              ? 'Admin access required'
              : 'Standard user access required'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            {isAdminRequired
              ? `Your current pass (${user.email}) is scoped to standard member actions. Event management and seat allocation require an administrator pass verified by the server.`
              : `Administrator accounts (${user.email}) manage events in Admin Studio and cannot create or hold personal ticket bookings.`}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={isAdminRequired ? '/events' : '/admin'}
              className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-all"
            >
              {isAdminRequired
                ? 'Return to Upcoming Events'
                : 'Open Admin Studio'}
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
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;
  const destination = state?.from?.pathname || '/events';

  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}
