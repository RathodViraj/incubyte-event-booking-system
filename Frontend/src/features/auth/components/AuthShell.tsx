import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../../../components/BrandMark';
import { ThemeToggle } from '../../../components/ThemeToggle';

interface AuthShellProps {
  badge: string;
  title: string;
  subtitle: string;
  showcase: ReactNode;
  footerPrompt: string;
  footerLinkLabel: string;
  footerLinkTo: string;
  children: ReactNode;
}

export function AuthShell({
  badge,
  title,
  subtitle,
  showcase,
  footerPrompt,
  footerLinkLabel,
  footerLinkTo,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Left Interactive Showcase Panel */}
      <aside className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-[var(--surface-showcase)] bg-showcase-grid p-10 xl:p-14 text-[#F5F2EB] border-r border-white/10">
        {/* Subtle architectural corner glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -left-24 h-80 w-80 rounded-full bg-[#E04326]/16 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 right-0 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative z-10 flex items-center justify-between">
          <BrandMark inverted />
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.18em] text-stone-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Gate Online
          </div>
        </div>

        <div className="relative z-10 my-auto py-8">{showcase}</div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-stone-400">
          <span>Cookie-Bound JWT</span>
          <span className="text-stone-600">/</span>
          <span>Atomic Seat Locks</span>
          <span className="text-stone-600">/</span>
          <Link
            to="/events"
            className="text-stone-200 underline decoration-white/30 underline-offset-4 hover:text-[#FF5A3C] transition-colors"
          >
            Browse Events -&gt;
          </Link>
        </div>
      </aside>

      {/* Right Credential Form Panel */}
      <section className="relative lg:col-span-6 xl:col-span-5 flex flex-col justify-between bg-[var(--surface-canvas)] bg-drafting-grid px-6 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between gap-4">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <div className="hidden lg:block font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--ink-subtle)]">
            {badge}
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/events"
              className="hidden sm:inline-block font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors"
            >
              Events
            </Link>
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-10">
          <div className="mb-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              {badge}
            </span>
            <h1 className="mt-4 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
              {subtitle}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 sm:p-7 shadow-[var(--shadow-ticket)]">
            {children}
          </div>

          <p className="mt-6 text-center text-sm text-[var(--ink-muted)]">
            {footerPrompt}{' '}
            <Link
              to={footerLinkTo}
              className="font-semibold text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-4 hover:decoration-[var(--accent)] transition-colors"
            >
              {footerLinkLabel}
            </Link>
          </p>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
          <span>BILLET TICKET LEDGER</span>
          <span>UTC SYNCED</span>
        </div>
      </section>
    </div>
  );
}
