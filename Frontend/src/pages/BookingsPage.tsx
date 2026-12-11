import { useAuth } from '../features/auth/AuthContext';

export function BookingsPage() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 sm:p-10 shadow-[var(--shadow-ticket)]">
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
          Protected Member Route
        </span>
        <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-[var(--ink-primary)]">
          My Bookings
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--ink-muted)]">
          Verified session for{' '}
          <span className="font-semibold text-[var(--ink-primary)]">
            {user?.email}
          </span>
          . Your personal booking history and cancellation controls will be
          wired in Phase 10.
        </p>
      </div>
    </section>
  );
}
