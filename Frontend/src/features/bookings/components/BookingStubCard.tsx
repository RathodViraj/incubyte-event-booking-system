import { useState } from 'react';
import { Button } from '../../../components/Button';
import { CalendarIcon, MapPinIcon } from '../../../components/Icons';
import type { Booking } from '../../../types/api';
import {
  formatCurrency,
  formatEventDateTime,
  formatTimestamp,
} from '../../../utils/formatters';

interface BookingStubCardProps {
  booking: Booking;
  nowMs?: number;
  isCancelling: boolean;
  isDownloading?: boolean;
  onConfirmCancel: (bookingId: string) => Promise<void>;
  onDownloadTicket?: (bookingId: string) => Promise<void>;
  onSelectSplit?: (booking: Booking) => void;
}

export function BookingStubCard({
  booking,
  nowMs = Date.now(),
  isCancelling,
  isDownloading = false,
  onConfirmCancel,
  onDownloadTicket,
  onSelectSplit,
}: BookingStubCardProps) {
  const [confirming, setConfirming] = useState(false);

  const event = booking.event;
  const startMs = event ? Date.parse(event.eventStart) : NaN;
  const hasStarted = !Number.isNaN(startMs) && startMs <= nowMs;
  const isConfirmed = booking.status === 'confirmed';
  const isCheckedIn = booking.checkInStatus === 'checked_in';
  const isSplit = Boolean(booking.isSplit);
  const ownedTickets = booking.ownedTickets ?? [];
  const ownedCount = booking.ownedTicketsCount ?? booking.tickets;
  const eligibleSplitCount = ownedTickets.filter(
    (t) => t.status === 'confirmed' && t.checkInStatus === 'not_checked_in'
  ).length;
  const canSplit =
    isConfirmed &&
    !hasStarted &&
    eligibleSplitCount > 0 &&
    Boolean(onSelectSplit);
  const canCancel = isConfirmed && !isCheckedIn && !isSplit && !hasStarted;

  const { date, time } = event
    ? formatEventDateTime(event.eventStart)
    : { date: 'Unknown date', time: '' };

  const statusBadge = isConfirmed
    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
    : 'border-stone-400/35 bg-stone-500/10 text-[var(--ink-muted)]';

  const baseAmount = booking.baseAmount ?? booking.totalPrice;
  const gstRate = booking.gstRate ?? 0;
  const gstAmount = booking.gstAmount ?? 0;

  return (
    <article className="flex flex-col sm:flex-row rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-xs">
      <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-wider text-[var(--accent)]">
                {event?.eventCode ?? booking.eventId}
              </span>
              {event?.category && (
                <>
                  <span className="text-[var(--border-strong)]">/</span>
                  <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                    {event.category}
                  </span>
                </>
              )}
              {booking.ticketClassName && (
                <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
                  {booking.ticketClassName}
                </span>
              )}
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusBadge}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {booking.status}
            </span>
            {isCheckedIn && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                Checked In
              </span>
            )}
          </div>

          <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-[var(--ink-primary)]">
            {event?.name ?? 'Event Booking'}
          </h2>
        </div>

        <div className="mt-4 space-y-1.5 text-sm text-[var(--ink-muted)]">
          {event?.venue && (
            <div className="flex items-center gap-2">
              <MapPinIcon className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
              {event.googleMapsUrl ? (
                <a
                  href={event.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-dotted underline-offset-4 hover:text-[var(--accent)]"
                >
                  {event.venue}
                </a>
              ) : (
                <span>{event.venue}</span>
              )}
            </div>
          )}
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
            <span className="font-mono text-xs">
              {date}
              {time ? ` · ${time}` : ''}
            </span>
          </div>
          <p className="font-mono text-[11px] text-[var(--ink-subtle)] pt-1">
            Booked {formatTimestamp(booking.bookedAt)} · ID {booking.id}
          </p>

          {booking.sharedTransfers && booking.sharedTransfers.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-subtle)]">
                Shared Tickets
              </p>
              {booking.sharedTransfers.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-muted)]"
                >
                  Shared {tr.ticketCount}{' '}
                  {tr.ticketCount === 1 ? 'ticket' : 'tickets'} (
                  {tr.seatNumbers.map((s) => `#${s}`).join(', ')}) with{' '}
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {tr.recipient.email}
                  </span>{' '}
                  · {formatTimestamp(tr.transferredAt)} ·{' '}
                  <span className="uppercase">{tr.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Perforated divider */}
      <div
        aria-hidden="true"
        className="relative flex sm:flex-col items-center justify-between border-t sm:border-t-0 sm:border-l border-dashed border-[var(--border-strong)]"
      >
        <span className="h-4 w-4 -ml-2 sm:ml-0 sm:-mt-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)]" />
        <span className="h-4 w-4 -mr-2 sm:mr-0 sm:-mb-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)]" />
      </div>

      {/* Stub summary + Gate QR + GST breakdown + download & cancellation */}
      <div className="sm:w-72 shrink-0 p-5 sm:p-6 flex flex-col justify-between gap-4 bg-[var(--surface-subtle)]/45 rounded-b-2xl sm:rounded-b-none sm:rounded-r-2xl">
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-subtle)]">
              Total Paid (INR)
            </p>
            <p className="font-mono text-2xl font-bold text-[var(--ink-primary)]">
              {formatCurrency(booking.totalPrice)}
            </p>
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
              {booking.ticketClassName ? ` · ${booking.ticketClassName}` : ''}
            </p>
            {isSplit && (
              <p className="font-mono text-xs font-semibold text-[var(--accent)]">
                Owned {ownedCount} of {booking.tickets}
              </p>
            )}
            <p className="font-mono text-[11px] text-[var(--ink-subtle)]">
              Base {formatCurrency(baseAmount)} + GST ({gstRate}%){' '}
              {formatCurrency(gstAmount)}
            </p>
          </div>

          {isConfirmed && booking.qrCodeDataUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-2.5">
              <div className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-white p-1.5 shadow-2xs">
                <img
                  src={booking.qrCodeDataUrl}
                  alt={`Entry pass QR code for ${event?.name ?? booking.eventId}`}
                  className="h-20 w-20 object-contain"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                  Gate Check-In QR
                </p>
                <p className="text-xs leading-snug text-[var(--ink-muted)]">
                  Scan at entry · admits{' '}
                  <span className="font-mono font-semibold text-[var(--ink-primary)]">
                    {booking.tickets}
                  </span>
                </p>
              </div>
            </div>
          )}

          {isConfirmed && isSplit && ownedTickets.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                Your Remaining Individual Passes ({ownedTickets.length})
              </p>
              {ownedTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-2"
                >
                  {ticket.qrCodeDataUrl && (
                    <div className="shrink-0 rounded-md border border-[var(--border-strong)] bg-white p-1">
                      <img
                        src={ticket.qrCodeDataUrl}
                        alt={`Seat #${ticket.seatNumber} QR code`}
                        className="h-14 w-14 object-contain"
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                      Seat #{ticket.seatNumber}
                    </p>
                    <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                      {ticket.checkInStatus === 'checked_in'
                        ? 'Checked In'
                        : 'Valid Pass'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {canSplit && onSelectSplit && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onSelectSplit(booking)}
              className="w-full px-3 py-2 text-xs"
            >
              Split Tickets
            </Button>
          )}

          {isConfirmed && !isSplit && onDownloadTicket && (
            <Button
              type="button"
              variant="primary"
              isLoading={isDownloading}
              loadingLabel="Generating Pass..."
              onClick={() => void onDownloadTicket(booking.id)}
              className="w-full px-3 py-2 text-xs"
            >
              Download Ticket
            </Button>
          )}

          {canCancel ? (
            confirming ? (
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Restore {booking.tickets} seats?
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isCancelling}
                    onClick={() => setConfirming(false)}
                    className="flex-1 px-2.5 py-2 text-xs"
                  >
                    Keep
                  </Button>
                  <Button
                    type="button"
                    isLoading={isCancelling}
                    loadingLabel="Cancelling..."
                    onClick={async () => {
                      await onConfirmCancel(booking.id);
                      setConfirming(false);
                    }}
                    className="flex-1 px-2.5 py-2 text-xs bg-rose-600 hover:bg-rose-700"
                  >
                    Confirm Cancellation
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirming(true)}
                className="w-full px-3 py-2 text-xs border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
              >
                Cancel Booking
              </Button>
            )
          ) : (
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-subtle)]">
              {booking.status === 'cancelled'
                ? 'Cancelled · Seats Restored'
                : isCheckedIn
                  ? 'Checked In · Pass Redeemed'
                  : isSplit
                    ? 'Split Booking · Cancellation Locked'
                    : 'Cancellation Closed · Event Started'}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
