import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../../../api/bookingsApi';
import { ApiClientError } from '../../../api/client';
import { Button } from '../../../components/Button';
import { CloseIcon } from '../../../components/Icons';
import type { Booking, EventItem } from '../../../types/api';
import {
  formatCurrency,
  formatEventDateTime,
  formatTimestamp,
} from '../../../utils/formatters';
import {
  MAX_TICKETS_PER_BOOKING,
  MIN_TICKETS_PER_BOOKING,
  validateTicketQuantity,
} from '../bookingValidation';

interface BookingCheckoutModalProps {
  event: EventItem;
  onBooked: (booking: Booking) => void;
  onClose: () => void;
}

export function BookingCheckoutModal({
  event,
  onBooked,
  onClose,
}: BookingCheckoutModalProps) {
  const [ticketInput, setTicketInput] = useState('1');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const maxAllowed = Math.min(
    MAX_TICKETS_PER_BOOKING,
    Math.max(1, event.availableSeats)
  );
  const numericQty = Number(ticketInput);
  const validDisplayQty =
    Number.isFinite(numericQty) &&
    Number.isInteger(numericQty) &&
    numericQty >= 1
      ? numericQty
      : 0;
  const estimatedTotal = validDisplayQty * event.ticketPrice;
  const { date, time } = formatEventDateTime(event.eventStart);

  const adjustQty = (delta: number) => {
    const current = Number.isFinite(numericQty) ? Math.trunc(numericQty) : 1;
    const next = Math.min(
      maxAllowed,
      Math.max(MIN_TICKETS_PER_BOOKING, current + delta)
    );
    setTicketInput(String(next));
    setValidationError(null);
    setServerError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validation = validateTicketQuantity(
      ticketInput,
      event.availableSeats
    );
    setValidationError(validation);
    setServerError(null);
    if (validation) {
      return;
    }

    const tickets = Number(ticketInput);
    setIsSubmitting(true);
    try {
      const booking = await bookingsApi.bookTickets(event.id, tickets);
      setConfirmedBooking(booking);
      onBooked(booking);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError(
          'Unable to complete booking right now. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Close booking dialog"
          className="absolute right-5 top-5 rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        {confirmedBooking ? (
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Booking Confirmed
            </div>

            <div>
              <h2
                id="booking-modal-title"
                className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]"
              >
                Your seats are locked in
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {event.name} · {event.venue}
              </p>
            </div>

            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-canvas)] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-[var(--ink-subtle)]">
                  Booking ID
                </span>
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  {confirmedBooking.id}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-[var(--ink-subtle)]">
                  Tickets Reserved
                </span>
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  {confirmedBooking.tickets}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-[var(--ink-subtle)]">
                  Total Paid
                </span>
                <span className="font-mono text-base font-bold text-[var(--accent)]">
                  {formatCurrency(confirmedBooking.totalPrice)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono uppercase tracking-wider text-[var(--ink-subtle)]">
                  Booked At
                </span>
                <span className="font-mono text-[var(--ink-muted)]">
                  {formatTimestamp(confirmedBooking.bookedAt)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Done
              </Button>
              <Link
                to="/bookings"
                className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
              >
                View My Bookings -&gt;
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                {event.eventCode} · {event.category}
              </span>
              <h2
                id="booking-modal-title"
                className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] pr-8"
              >
                {event.name}
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {event.venue} · {date}
                {time ? ` · ${time}` : ''}
              </p>
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
              >
                {serverError}
              </div>
            )}

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="booking-ticket-qty"
                    className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
                  >
                    Ticket Quantity
                  </label>
                  <p className="mt-0.5 text-xs text-[var(--ink-subtle)]">
                    {event.availableSeats} seats available · max{' '}
                    {MAX_TICKETS_PER_BOOKING} per booking
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease tickets"
                    onClick={() => adjustQty(-1)}
                    disabled={isSubmitting || validDisplayQty <= 1}
                    className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] font-mono text-base font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-40 cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    id="booking-ticket-qty"
                    type="number"
                    min={1}
                    max={maxAllowed}
                    step={1}
                    value={ticketInput}
                    onChange={(e) => {
                      setTicketInput(e.target.value);
                      if (validationError) setValidationError(null);
                      if (serverError) setServerError(null);
                    }}
                    className="h-9 w-16 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-center font-mono text-sm font-bold text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase tickets"
                    onClick={() => adjustQty(1)}
                    disabled={isSubmitting || validDisplayQty >= maxAllowed}
                    className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] font-mono text-base font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {validationError && (
                <p
                  role="alert"
                  className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {validationError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
                  Price Calculation
                </p>
                <p className="mt-0.5 font-mono text-xs text-[var(--ink-muted)]">
                  {validDisplayQty} × {formatCurrency(event.ticketPrice)}
                </p>
              </div>
              <p className="font-mono text-2xl font-bold text-[var(--ink-primary)]">
                {formatCurrency(estimatedTotal)}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                isLoading={isSubmitting}
                loadingLabel="Locking Seats..."
                showArrow
              >
                Confirm {validDisplayQty || 1}{' '}
                {validDisplayQty === 1 ? 'Ticket' : 'Tickets'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
