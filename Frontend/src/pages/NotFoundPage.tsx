import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-xl px-4 py-16">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 shadow-[var(--shadow-ticket)]">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent)]">
          404 · Stub Not Found
        </p>
        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]">
          This route does not exist on the ledger
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Head back to upcoming events or check in with your pass.
        </p>
        <div className="mt-6">
          <Link
            to="/events"
            className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Go to Events -&gt;
          </Link>
        </div>
      </div>
    </section>
  );
}
