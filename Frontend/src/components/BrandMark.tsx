import { Link } from 'react-router-dom';
import { TicketStubIcon } from './Icons';

interface BrandMarkProps {
  to?: string;
  inverted?: boolean;
}

export function BrandMark({
  to = '/events',
  inverted = false,
}: BrandMarkProps) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-2.5 focus:outline-none"
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:-rotate-6 group-active:scale-95 ${
          inverted
            ? 'border-white/20 bg-white/10 text-[#FF5A3C]'
            : 'border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--accent)] shadow-xs'
        }`}
      >
        <TicketStubIcon className="h-5 w-5" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-lg font-extrabold tracking-tight ${
            inverted ? 'text-[#F5F2EB]' : 'text-[var(--ink-primary)]'
          }`}
        >
          BILLET
        </span>
        <span
          className={`font-mono text-[9px] font-medium uppercase tracking-[0.22em] ${
            inverted ? 'text-stone-400' : 'text-[var(--ink-subtle)]'
          }`}
        >
          Seat Ledger
        </span>
      </span>
    </Link>
  );
}
