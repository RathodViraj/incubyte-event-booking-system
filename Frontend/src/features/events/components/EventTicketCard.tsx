import { Button } from '../../../components/Button';
import { CalendarIcon, FlameIcon, MapPinIcon } from '../../../components/Icons';
import type { EventItem } from '../../../types/api';
import { formatCurrency, formatEventDateTime } from '../../../utils/formatters';
import {
  getBookingUrgencyState,
  resolveEventBookingPercentage,
} from '../bookingPopularity';
import { EventImageCarousel } from './EventImageCarousel';

interface EventTicketCardProps {
  event: EventItem;
  nowMs?: number;
  isAdmin?: boolean;
  isHyping?: boolean;
  onSelectBook?: (event: EventItem) => void;
  onHype?: (event: EventItem) => Promise<void> | void;
}

export function EventTicketCard({
  event,
  nowMs = Date.now(),
  isAdmin = false,
  isHyping = false,
  onSelectBook,
  onHype,
}: EventTicketCardProps) {
  const startMs = Date.parse(event.eventStart);
  const hasStarted = !Number.isNaN(startMs) && startMs <= nowMs;
  const isSoldOut = event.availableSeats <= 0;
  const isLowSeats = !hasStarted && !isSoldOut && event.availableSeats <= 10;
  const canBook = !hasStarted && !isSoldOut && !isAdmin;
  const hypeCount = event.hypeCount ?? 0;
  const hasHyped = Boolean(event.hasHyped);
  const canHype =
    !isAdmin && !hasStarted && !hasHyped && !isHyping && Boolean(onHype);

  const bookingPercentage = resolveEventBookingPercentage(event);
  const urgency = getBookingUrgencyState(bookingPercentage);

  const classes = event.ticketClasses ?? [];
  const hasMultiplePrices =
    classes.length > 1 && new Set(classes.map((tc) => tc.price)).size > 1;
  const gstRate = event.gstRate ?? 0;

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
      {/* Main event media + metadata */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <EventImageCarousel eventId={event.id} eventName={event.name} />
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

            {event.description && (
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)] line-clamp-3">
                {event.description}
              </p>
            )}
          </div>

          <div className="mt-4 space-y-2 text-sm text-[var(--ink-muted)]">
            <div className="flex items-center gap-2">
              <MapPinIcon className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
              {event.googleMapsUrl ? (
                <a
                  href={event.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open venue in Google Maps"
                  className="truncate underline decoration-dotted underline-offset-4 hover:text-[var(--accent)] transition-colors"
                >
                  {event.venue}
                </a>
              ) : (
                <span className="truncate">{event.venue}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
              <span className="font-mono text-xs">
                {date}
                {time ? ` · ${time}` : ''}
              </span>
            </div>

            {classes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {classes.map((tc) => (
                  <span
                    key={tc.id}
                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-muted)]"
                  >
                    {tc.name} · {formatCurrency(tc.price)} ({tc.availableSeats})
                  </span>
                ))}
              </div>
            )}

            {/* Booking capacity progress & Hype meter */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)]/70">
              <div className="min-w-[140px] flex-1 space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                  <span className="text-[var(--ink-subtle)]">
                    Capacity Filled
                  </span>
                  <span
                    className={`font-semibold ${
                      urgency.level === 'critical'
                        ? 'text-rose-600 dark:text-rose-400'
                        : urgency.level === 'warning'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {bookingPercentage}% booked
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      urgency.level === 'critical'
                        ? 'bg-rose-600'
                        : urgency.level === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-[var(--accent)]'
                    }`}
                    style={{ width: `${bookingPercentage}%` }}
                  />
                </div>
              </div>

              {!isAdmin && onHype ? (
                <button
                  type="button"
                  disabled={!canHype}
                  onClick={() => void onHype(event)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                    hasHyped
                      ? 'border-orange-500/45 bg-gradient-to-r from-orange-500/15 to-[var(--accent-soft)] text-orange-600 dark:text-orange-400'
                      : 'border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 disabled:opacity-50'
                  }`}
                >
                  <FlameIcon
                    filled={hasHyped}
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      hasHyped ? 'scale-110 text-orange-500' : ''
                    }`}
                  />
                  <span>{hasHyped ? 'Hyped' : 'Hype'}</span>
                  <span>·</span>
                  <span>{hypeCount}</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
                  <FlameIcon
                    filled={hypeCount > 0}
                    className={`h-3.5 w-3.5 ${
                      hypeCount > 0
                        ? 'text-orange-500'
                        : 'text-[var(--ink-subtle)]'
                    }`}
                  />
                  <span>Hype</span>
                  <span>·</span>
                  <span>{hypeCount}</span>
                </span>
              )}
            </div>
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
      <div className="sm:w-52 shrink-0 p-5 sm:p-6 flex sm:flex-col items-center sm:items-stretch justify-between gap-4 bg-[var(--surface-subtle)]/45 rounded-b-2xl sm:rounded-b-none sm:rounded-r-2xl">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-subtle)]">
            {hasMultiplePrices ? 'Starting From' : 'Ticket Price'}
          </p>
          <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            {formatCurrency(event.ticketPrice)}
          </p>
          {gstRate > 0 && (
            <p className="font-mono text-[10px] text-[var(--ink-subtle)]">
              + {gstRate}% GST
            </p>
          )}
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
          {canBook && urgency.message && (
            <p
              className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold leading-snug ${
                urgency.level === 'critical'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300'
              }`}
            >
              {urgency.message}
            </p>
          )}
        </div>

        {isAdmin ? (
          <p className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-center font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            Admin View Only
          </p>
        ) : (
          <Button
            type="button"
            variant={canBook ? urgency.buttonVariant : 'primary'}
            disabled={!canBook}
            showArrow={canBook}
            onClick={() => onSelectBook?.(event)}
            className="sm:w-full px-4 py-2.5 text-xs"
          >
            {buttonLabel}
          </Button>
        )}
      </div>
    </article>
  );
}
