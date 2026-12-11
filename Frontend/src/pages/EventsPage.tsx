import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';

export function EventsPage() {
  const { isAuthenticated, user } = useAuth();

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 sm:p-10 shadow-[var(--shadow-ticket)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Upcoming Events Ledger
          </span>
          <span className="font-mono text-xs text-[var(--ink-muted)]">
            {isAuthenticated && user
              ? `Signed in as ${user.name} (${user.role})`
              : 'Public Catalog'}
          </span>
        </div>

        <h1 className="mt-5 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
          Upcoming Events &amp; Live Seat Inventory
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[var(--ink-muted)]">
          Authentication foundation and cookie-backed JWT session persistence
          are active. Next up in Phase 9: live upcoming events, multi-criteria
          search, and instant seat booking.
        </p>

        {!isAuthenticated && (
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/register"
              className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              Create Your Pass -&gt;
            </Link>
            <Link
              to="/login"
              className="btn-ticket inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)]"
            >
              Sign In
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
