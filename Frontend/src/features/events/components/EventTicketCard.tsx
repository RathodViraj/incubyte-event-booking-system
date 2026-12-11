import { Button } from '../../../components/Button';
import { CalendarIcon, MapPinIcon } from '../../../components/Icons';
import type { EventItem } from '../../../types/api';

interface EventTicketCardProps {
  event: EventItem;
  nowMs?: number;
  onSelectBook?: (event: EventItem) => void;
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

function formatEventDateTime(isoDate: string): { date: string; time: string } {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return { date: isoDate, time: '' };
  }
  return {
    date: parsed.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    time: parsed.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

export function EventTicketCard({
  event,
  nowMs = Date.now(),
  onSelectBook,
}: EventTicketCardProps) {
  const startMs = Date.parse(event.eventStart);
  const hasStarted = !Number.isNaN(startMs) && startMs <= nowMs;
  const isSoldOut = event.availableSeats <= 0;
  const isLowSeats = !hasStarted && !isSoldOut && event.availableSeats <= 10;
  const canBook = !hasStarted && !isSoldOut;

  const { date, time } = formatEventDateTime(event.eventStart);

  const statusBadge = hasStarted
    ? {
        label: 'Event Started',
        classes: 'border-stone-400/30 bg-stone-500/10 text-[var(--ink-muted)]',
      }
    : isSoldOut
      ? {
          label: 'Sold Out',
          classes:
            'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-400',
        }
      : isLowSeats
        ? {
            label: 'Low Seats',
            classes:
              'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300',
          }
        : {
            label: 'Available',
            classes:
              'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
          };

  const buttonLabel = hasStarted
    ? 'Event Started'
    : isSoldOut
      ? 'Sold Out'
      : 'Reserve Pass';

  return (
    <article className="group relative flex flex-col sm:flex-row rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-xs transition-all duration-200 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-ticket)]">
      {/* Main event metadata */}
      <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-wider text-[var(--accent)]">
                {event.eventCode}
              </span>
              <span className="text-[var(--border-strong)]">/</span>
              <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                {event.category}
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadge.classes}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {statusBadge.label}
            </span>
          </div>

          <h3 className="mt-3.5 font-display text-xl font-bold tracking-tight text-[var(--ink-primary)] leading-snug">
            {event.name}
          </h3>
        </div>

        <div className="mt-5 space-y-2 text-sm text-[var(--ink-muted)]">
          <div className="flex items-center gap-2">
            <MapPinIcon className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
            <span className="font-mono text-xs">
              {date}
              {time ? ` · ${time}` : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Perforated tear-off divider */}
      <div
        aria-hidden="true"
        className="relative flex sm:flex-col items-center justify-between border-t sm:border-t-0 sm:border-l border-dashed border-[var(--border-strong)]"
      >
        <span className="h-4 w-4 -ml-2 sm:ml-0 sm:-mt-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)]" />
        <span className="h-4 w-4 -mr-2 sm:mr-0 sm:-mb-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)]" />
      </div>

      {/* Tear-off pricing & booking stub */}
      <div className="sm:w-48 shrink-0 p-5 sm:p-6 flex sm:flex-col items-center sm:items-stretch justify-between gap-4 bg-[var(--surface-subtle)]/45 rounded-b-2xl sm:rounded-b-none sm:rounded-r-2xl">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-subtle)]">
            Ticket Price
          </p>
          <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            {currencyFormatter.format(event.ticketPrice)}
          </p>
          <p
            className={`mt-1 font-mono text-xs font-medium ${
              isSoldOut || hasStarted
                ? 'text-[var(--ink-subtle)]'
                : isLowSeats
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {event.availableSeats} seats left
          </p>
        </div>

        <Button
          type="button"
          disabled={!canBook}
          showArrow={canBook}
          onClick={() => onSelectBook?.(event)}
          className="sm:w-full px-4 py-2.5 text-xs"
        >
          {buttonLabel}
        </Button>
      </div>
    </article>
  );
}
