import { useState } from 'react';

interface GatePassDeckProps {
  portal?: 'user' | 'admin' | 'event_staff';
  hasInput: boolean;
  isSubmitting: boolean;
  hasError: boolean;
}

interface SamplePass {
  code: string;
  category: string;
  title: string;
  venue: string;
  dateLabel: string;
  price: string;
  seatsLeft: number;
}

const SAMPLE_PASSES: SamplePass[] = [
  {
    code: 'EVT-402',
    category: 'SOUND DESIGN',
    title: 'Sonic Architecture & Spatial Audio Live',
    venue: 'Hall B · Barbican Annex',
    dateLabel: 'SAT · 20:00 UTC',
    price: '$48.00',
    seatsLeft: 18,
  },
  {
    code: 'EVT-118',
    category: 'SYMPOSIUM',
    title: 'Systems Craft: Distributed Ledger Night',
    venue: 'Foundry Auditorium',
    dateLabel: 'THU · 18:30 UTC',
    price: '$32.00',
    seatsLeft: 42,
  },
  {
    code: 'EVT-709',
    category: 'EXHIBITION',
    title: 'Monolith & Motion — Kinetic Print Show',
    venue: 'Turbine Gallery 04',
    dateLabel: 'SUN · 17:00 UTC',
    price: '$24.00',
    seatsLeft: 7,
  },
];

export function GatePassDeck({
  portal = 'user',
  hasInput,
  isSubmitting,
  hasError,
}: GatePassDeckProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const currentPass = SAMPLE_PASSES[activeIndex];
  const isAdminPortal = portal === 'admin';
  const isStaffPortal = portal === 'event_staff';

  const gateState = isSubmitting
    ? {
        label: isAdminPortal
          ? 'SCANNING // VERIFYING ADMIN KEY'
          : isStaffPortal
            ? 'SCANNING // VERIFYING STAFF BADGE'
            : 'SCANNING // VERIFYING TOKEN',
        tone: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
      }
    : hasError
      ? {
          label: 'GATE ALERT // CHECK CREDENTIALS',
          tone: 'text-rose-300 bg-rose-500/15 border-rose-400/30',
        }
      : hasInput
        ? {
            label: isAdminPortal
              ? 'ADMIN GATE // READY TO VERIFY'
              : isStaffPortal
                ? 'STAFF GATE // READY TO VERIFY'
                : 'PASS READY // AWAITING ENTRY',
            tone: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
          }
        : {
            label: isAdminPortal
              ? 'ADMIN GATE // ORGANIZER CLEARANCE'
              : isStaffPortal
                ? 'STAFF GATE // CHECK-IN CLEARANCE'
                : 'GATE STANDBY // ENTER PASS',
            tone: 'text-stone-300 bg-white/10 border-white/15',
          };

  const cyclePass = () => {
    setActiveIndex((prev) => (prev + 1) % SAMPLE_PASSES.length);
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#FF5A3C]">
          {isAdminPortal
            ? 'Organizer Clearance'
            : isStaffPortal
              ? 'Event Staff Clearance'
              : 'Gate Check-In'}
        </p>
        <h2 className="mt-2 font-display text-3xl xl:text-4xl font-extrabold tracking-tight text-[#F5F2EB]">
          {isAdminPortal
            ? 'Enter the Admin Studio ledger.'
            : isStaffPortal
              ? 'Launch the Gate QR Check-In desk.'
              : 'Step back into the live seat ledger.'}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-stone-400">
          {isAdminPortal
            ? 'Authenticated through the dedicated admin sign-in endpoint to manage events, schedules, staff accounts, and seat capacity.'
            : isStaffPortal
              ? 'Authenticated through the dedicated event staff endpoint to scan attendee QR passes and record atomic event attendance.'
              : 'Reserve seats with concurrency-safe transactions, inspect upcoming venues, or manage your active bookings.'}
        </p>
      </div>

      {/* Stacked Deck with interactive cycle */}
      <div className="relative pt-4 pb-6">
        {/* Back stacked ticket layers */}
        <div
          aria-hidden="true"
          className="absolute inset-x-5 top-0 h-full rounded-2xl border border-white/10 bg-white/[0.03] -rotate-2 translate-y-1 transition-transform duration-300"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-2.5 top-2 h-full rounded-2xl border border-white/10 bg-white/[0.04] rotate-1 transition-transform duration-300"
        />

        {/* Active front ticket */}
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[var(--surface-showcase-card)] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.85)] ticket-notch-left ticket-notch-right">
          {/* Animated scanner sweep line while verifying or standby */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-20"
          >
            <div
              className={`h-0.5 w-full animate-scan-sweep ${
                isSubmitting
                  ? 'bg-[#FF5A3C] shadow-[0_0_16px_#FF5A3C]'
                  : 'bg-white/25'
              }`}
            />
          </div>

          <div className="p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest ${gateState.tone}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {gateState.label}
              </span>

              <button
                type="button"
                onClick={cyclePass}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-stone-200 hover:bg-white/10 hover:border-white/30 transition-colors cursor-pointer active:scale-95"
              >
                Cycle Stub ({activeIndex + 1}/{SAMPLE_PASSES.length})
              </button>
            </div>

            <div className="mt-6 flex items-baseline justify-between gap-4">
              <span className="font-mono text-xs font-semibold tracking-widest text-[#FF5A3C]">
                {currentPass.code} · {currentPass.category}
              </span>
              <span className="font-mono text-xs text-stone-400">
                {currentPass.dateLabel}
              </span>
            </div>

            <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#F5F2EB]">
              {currentPass.title}
            </h3>
            <p className="mt-1 text-sm text-stone-400">{currentPass.venue}</p>

            <div className="mt-6 pt-5 border-t border-dashed border-white/15 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                  Single Seat
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#F5F2EB]">
                  {currentPass.price}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                  Availability
                </p>
                <p className="mt-0.5 font-mono text-sm font-medium text-emerald-300">
                  {currentPass.seatsLeft} seats open
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
