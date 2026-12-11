import { useAuth } from '../features/auth/AuthContext';

export function AdminPage() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 sm:p-10 shadow-[var(--shadow-ticket)]">
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
          Admin Studio · Role-Gated
        </span>
        <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-[var(--ink-primary)]">
          Event &amp; Seat Administration
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--ink-muted)]">
          Organizer console active for{' '}
          <span className="font-semibold text-[var(--ink-primary)]">
            {user?.email}
          </span>
          . Event creation, editing, deletion, and seat allocation tools arrive
          in Phase 10 (enforced on the backend).
        </p>
      </div>
    </section>
  );
}
