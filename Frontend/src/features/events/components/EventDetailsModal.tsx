import { useEffect } from 'react';
import { Button } from '../../../components/Button';
import {
  CalendarIcon,
  CloseIcon,
  FlameIcon,
  MapPinIcon,
} from '../../../components/Icons';
import type { EventItem } from '../../../types/api';
import {
  formatCurrency,
  formatEventDateTime,
  formatTimestamp,
} from '../../../utils/formatters';
import { getLowestAvailableTicketPrice } from '../../../utils/pricing';
import {
  getBookingUrgencyState,
  resolveEventBookingPercentage,
} from '../bookingPopularity';
import { EventImageCarousel } from './EventImageCarousel';

interface EventDetailsModalProps {
  event: EventItem;
  nowMs?: number;
  isAdmin?: boolean;
  isHyping?: boolean;
  onHype?: (event: EventItem) => Promise<void> | void;
  onSelectBook?: (event: EventItem) => void;
  onClose: () => void;
}

export function EventDetailsModal({
  event,
  nowMs = Date.now(),
  isAdmin = false,
  isHyping = false,
  onHype,
  onSelectBook,
  onClose,
}: EventDetailsModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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
  const lowestPrice = getLowestAvailableTicketPrice(event);
  const currency = event.currency ?? 'INR';
  const gstRate = event.gstRate ?? 0;
  const classes = event.ticketClasses ?? [];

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Event details for ${event.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-2xl flex flex-col max-h-[90vh]">
        <div className="overflow-y-auto flex-1">
          <EventImageCarousel eventId={event.id} eventName={event.name} />

          <div className="p-6 space-y-5">
            {/* Top identity & status bar (no internal event ID or percentage filled) */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold tracking-wider text-[var(--accent)]">
                    {event.eventCode}
                  </span>
                  <span className="text-[var(--border-strong)]">/</span>
                  <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                    {event.category}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadge.classes}`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {statusBadge.label}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
                  {event.name}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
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
                      className={`h-3.5 w-3.5 ${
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
                    <span>Hype · {hypeCount}</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close event details"
                  className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {event.description && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  About This Event
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-primary)] whitespace-pre-line">
                  {event.description}
                </p>
              </div>
            )}

            {/* Structured metadata grid (Schedule, Venue, Pricing, Seats) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5 space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  Date &amp; Schedule
                </p>
                <div className="flex items-center gap-2 text-sm text-[var(--ink-primary)]">
                  <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span className="font-mono text-xs font-medium">
                    {date}
                    {time ? ` · ${time}` : ''}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5 space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  Venue Location
                </p>
                <div className="flex items-center gap-2 text-sm text-[var(--ink-primary)]">
                  <MapPinIcon className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  {event.googleMapsUrl ? (
                    <a
                      href={event.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open venue in Google Maps"
                      className="truncate font-medium underline decoration-dotted underline-offset-4 hover:text-[var(--accent)] transition-colors"
                    >
                      {event.venue}
                    </a>
                  ) : (
                    <span className="truncate font-medium">{event.venue}</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5 space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  Seat Inventory
                </p>
                <p className="font-mono text-sm font-semibold text-[var(--ink-primary)]">
                  {event.availableSeats} seats left
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3.5 space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  Pricing &amp; Tax
                </p>
                <p className="font-mono text-sm font-semibold text-[var(--ink-primary)]">
                  {formatCurrency(lowestPrice)} {currency}
                  {gstRate > 0 ? ` (+ ${gstRate}% GST)` : ' (0% GST)'}
                </p>
              </div>
            </div>

            {classes.length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  Available Ticket Tiers
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {classes.map((tc) => (
                    <div
                      key={tc.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {tc.name}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                          {tc.availableSeats > 0
                            ? `${tc.availableSeats} seats left`
                            : 'Sold Out'}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[var(--ink-primary)]">
                        {formatCurrency(tc.price)} {tc.currency ?? currency}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(event.createdAt || event.updatedAt) && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-[var(--border-hairline)] pt-3 font-mono text-[10px] text-[var(--ink-subtle)]">
                {event.createdAt && (
                  <span>Listed: {formatTimestamp(event.createdAt)}</span>
                )}
                {event.updatedAt && (
                  <span>Updated: {formatTimestamp(event.updatedAt)}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Lowest Available Pass
            </p>
            <p className="font-mono text-base font-bold text-[var(--ink-primary)]">
              Book @ {formatCurrency(lowestPrice)} {currency}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              className="px-4 py-2 text-xs"
            >
              Close
            </Button>
            {!isAdmin && (
              <Button
                type="button"
                variant={canBook ? urgency.buttonVariant : 'primary'}
                disabled={!canBook}
                showArrow={canBook}
                onClick={() => onSelectBook?.(event)}
                className="px-5 py-2 text-xs"
              >
                {buttonLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
