import { useMemo, useState, type MouseEvent } from 'react';
import { ShieldCheckIcon } from '../../../components/Icons';

interface LiveTicketPassProps {
  name: string;
  email: string;
  passwordLength: number;
  isSubmitting: boolean;
}

function buildBarcodeBars(seed: string): number[] {
  const source = seed.trim() || 'BILLET-PASS-0001';
  const widths: number[] = [];
  for (let i = 0; i < 28; i += 1) {
    const code = source.charCodeAt(i % source.length);
    widths.push(((code + i * 7) % 3) + 1);
  }
  return widths;
}

function buildSerialCode(name: string, email: string): string {
  const seed = `${name}${email}`.trim();
  if (!seed) {
    return 'BLT-2026-0000';
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 10000;
  }
  return `BLT-2026-${String(hash).padStart(4, '0')}`;
}

export function LiveTicketPass({
  name,
  email,
  passwordLength,
  isSubmitting,
}: LiveTicketPassProps) {
  const [tilt, setTilt] = useState({
    rotateX: 0,
    rotateY: 0,
    glareX: 50,
    glareY: 50,
  });

  const bars = useMemo(
    () => buildBarcodeBars(`${name}:${email}`),
    [name, email]
  );
  const serial = useMemo(() => buildSerialCode(name, email), [name, email]);
  const isPasswordSealed = passwordLength >= 8;

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - y) * 10,
      rotateY: (x - 0.5) * 12,
      glareX: x * 100,
      glareY: y * 100,
    });
  };

  const resetTilt = () => {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#FF5A3C]">
          Live Pass Preview
        </p>
        <h2 className="mt-2 font-display text-3xl xl:text-4xl font-extrabold tracking-tight text-[#F5F2EB]">
          Mint your personal event ledger pass.
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-stone-400">
          Every detail you enter on the right stamps directly onto your digital
          ticket stub. Your session JWT is stored in browser cookies.
        </p>
      </div>

      {/* Interactive 3D Ticket Stub */}
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        style={{
          transform: `perspective(950px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
          transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative rounded-2xl border border-white/15 bg-[var(--surface-showcase-card)] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.8)] ticket-notch-left ticket-notch-right"
      >
        {/* Specular pointer glare */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,90,60,0.18), transparent 55%)`,
          }}
          className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200"
        />

        <div className="relative grid grid-cols-12">
          {/* Left main ticket body */}
          <div className="col-span-8 p-6 sm:p-7 border-r border-dashed border-white/20">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-400">
                Serial // {serial}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                  isPasswordSealed
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isPasswordSealed ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {isPasswordSealed ? 'Seal Ready' : '8+ Chars Needed'}
              </span>
            </div>

            <div className="mt-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone-500">
                Pass Holder
              </p>
              <p
                data-testid="live-pass-holder"
                className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F2EB] truncate"
              >
                {name.trim() || 'YOUR NAME HERE'}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                  Dispatch Handle
                </p>
                <p
                  data-testid="live-pass-email"
                  className="mt-1 font-mono text-xs text-stone-200 truncate"
                >
                  {email.trim().toLowerCase() || 'member@domain.com'}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-500">
                  Clearance Tier
                </p>
                <p className="mt-1 font-mono text-xs text-[#FF5A3C]">
                  STANDARD // USER
                </p>
              </div>
            </div>

            {/* Deterministic SVG barcode */}
            <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-4">
              <svg
                viewBox="0 0 180 28"
                className="h-7 w-40 text-stone-200"
                aria-hidden="true"
              >
                {
                  bars.reduce<{ x: number; elements: React.ReactNode[] }>(
                    (acc, width, index) => {
                      const barWidth = width * 2;
                      acc.elements.push(
                        <rect
                          key={index}
                          x={acc.x}
                          y={2}
                          width={barWidth}
                          height={24}
                          fill="currentColor"
                          opacity={index % 3 === 0 ? 0.95 : 0.65}
                        />
                      );
                      acc.x += barWidth + 2.5;
                      return acc;
                    },
                    { x: 0, elements: [] }
                  ).elements
                }
              </svg>

              {isSubmitting && (
                <span className="animate-stamp rounded border-2 border-[#FF5A3C] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF5A3C]">
                  ISSUING
                </span>
              )}
            </div>
          </div>

          {/* Right tear-off stub */}
          <div className="col-span-4 flex flex-col justify-between p-5 bg-white/[0.02] rounded-r-2xl">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-stone-400">
                STUB
              </span>
              <ShieldCheckIcon className="h-4 w-4 text-[#FF5A3C]" />
            </div>

            <div className="my-4 space-y-2">
              <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
                  TOKEN STORE
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-stone-100">
                  HTTP COOKIE
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
                  BOOKING CAP
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-stone-100">
                  1 - 10 SEATS
                </p>
              </div>
            </div>

            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-stone-500">
              ADMIT ONE · BILLET
            </p>
          </div>
        </div>
      </div>

      {/* Venue system specs */}
      <div className="mt-8 grid grid-cols-3 gap-3">
        {[
          { label: 'SEAT ENGINE', value: 'Row-Locked SQL' },
          { label: 'CANCELLATION', value: 'Atomic Restore' },
          { label: 'AUTH TOKEN', value: 'Cookie Persisted' },
        ].map((spec) => (
          <div
            key={spec.label}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3"
          >
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-stone-500">
              {spec.label}
            </p>
            <p className="mt-1 font-mono text-xs font-medium text-stone-200">
              {spec.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
