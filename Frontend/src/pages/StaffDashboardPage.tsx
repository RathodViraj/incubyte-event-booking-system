import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../api/client';
import { staffApi } from '../api/staffApi';
import { Button } from '../components/Button';
import { CalendarIcon, MapPinIcon } from '../components/Icons';
import { useAuth } from '../features/auth/AuthContext';
import { QrCameraScanner } from '../features/staff/components/QrCameraScanner';
import type {
  StaffAssignedEventSummary,
  TicketVerificationResponseData,
} from '../types/api';
import {
  formatCurrency,
  formatEventDateTime,
  formatTimestamp,
} from '../utils/formatters';

export function StaffDashboardPage() {
  const { user } = useAuth();
  const [assignedEvents, setAssignedEvents] = useState<
    StaffAssignedEventSummary[]
  >([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [qrInput, setQrInput] = useState('');
  const [lastVerifiedQr, setLastVerifiedQr] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [verification, setVerification] =
    useState<TicketVerificationResponseData | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [checkInSuccessMessage, setCheckInSuccessMessage] = useState<
    string | null
  >(null);

  const loadAssignedEvents = useCallback(async (signal?: AbortSignal) => {
    setIsLoadingEvents(true);
    setEventsError(null);
    try {
      const events = await staffApi.getAssignedEvents(signal);
      setAssignedEvents(events);
      setSelectedEventId((prev) =>
        prev && events.some((ev) => ev.id === prev)
          ? prev
          : (events[0]?.id ?? '')
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setEventsError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load your assigned events.'
      );
    } finally {
      setIsLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadAssignedEvents(controller.signal);
    return () => controller.abort();
  }, [loadAssignedEvents]);

  const verifyQrPayload = useCallback(
    async (rawQr: string) => {
      const trimmed = rawQr.trim();
      if (!trimmed || isVerifying) {
        return;
      }

      setIsVerifying(true);
      setScanError(null);
      setCheckInSuccessMessage(null);
      setVerification(null);
      setLastVerifiedQr(trimmed);

      try {
        const result = await staffApi.verifyTicket(
          trimmed,
          selectedEventId || undefined
        );
        setVerification(result);
      } catch (error) {
        setScanError(
          error instanceof ApiClientError
            ? error.message
            : 'Unable to verify QR code right now.'
        );
      } finally {
        setIsVerifying(false);
      }
    },
    [isVerifying, selectedEventId]
  );

  const handleManualVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await verifyQrPayload(qrInput);
  };

  const handleCameraScan = useCallback(
    (decodedQr: string) => {
      setQrInput(decodedQr);
      void verifyQrPayload(decodedQr);
    },
    [verifyQrPayload]
  );

  const handleCheckIn = async () => {
    if (
      !lastVerifiedQr ||
      !verification?.canCheckIn ||
      isCheckingIn ||
      verification.booking.checkInStatus === 'checked_in'
    ) {
      return;
    }

    setIsCheckingIn(true);
    setScanError(null);
    setCheckInSuccessMessage(null);

    try {
      const result = await staffApi.checkInTicket(
        lastVerifiedQr,
        selectedEventId || undefined
      );
      setCheckInSuccessMessage(result.message);
      setVerification({
        verificationStatus: 'already_checked_in',
        canCheckIn: false,
        message: 'Attendance marked. Pass is now checked in.',
        booking: result.booking,
      });
      setAssignedEvents((prev) =>
        prev.map((ev) =>
          ev.id === result.booking.eventId
            ? {
                ...ev,
                checkedInBookingsCount: ev.checkedInBookingsCount + 1,
                checkedInTicketsCount:
                  ev.checkedInTicketsCount + result.booking.tickets,
              }
            : ev
        )
      );
    } catch (error) {
      setScanError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to complete check-in right now.'
      );
    } finally {
      setIsCheckingIn(false);
    }
  };

  const selectedEvent =
    assignedEvents.find((ev) => ev.id === selectedEventId) ?? null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            Event Staff · Gate Check-In Desk
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            QR Ticket Verification &amp; Check-In
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Signed in as{' '}
            <span className="font-medium text-[var(--ink-primary)]">
              {user?.email}
            </span>
            . Only events assigned to you are accessible from this desk.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
            Assigned Events
          </p>
          <p className="font-mono text-lg font-bold text-[var(--accent)]">
            {assignedEvents.length}
          </p>
        </div>
      </div>

      {isLoadingEvents ? (
        <div aria-label="Loading assigned events" className="space-y-3">
          {[0, 1].map((slot) => (
            <div
              key={slot}
              className="h-28 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
            />
          ))}
        </div>
      ) : eventsError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6"
        >
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            {eventsError}
          </p>
          <div className="mt-4">
            <Button type="button" onClick={() => void loadAssignedEvents()}>
              Retry Assigned Events
            </Button>
          </div>
        </div>
      ) : assignedEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            No events assigned yet
          </h2>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Ask an administrator to assign you to an event before scanning
            tickets.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Assigned Events List */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
              Your Assigned Events
            </h2>
            {assignedEvents.map((ev) => {
              const isSelected = ev.id === selectedEventId;
              const { date, time } = formatEventDateTime(ev.eventStart);
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setSelectedEventId(ev.id);
                    setVerification(null);
                    setScanError(null);
                    setCheckInSuccessMessage(null);
                  }}
                  className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35 shadow-xs'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                      {ev.eventCode}
                    </span>
                    <span className="rounded-full bg-[var(--surface-canvas)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                      {ev.checkedInTicketsCount}/{ev.confirmedTicketsCount}{' '}
                      checked in
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[var(--ink-primary)]">
                    {ev.name}
                  </h3>
                  <div className="mt-2 space-y-1 text-xs text-[var(--ink-muted)]">
                    <div className="flex items-center gap-1.5">
                      <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{ev.venue}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-mono">
                        {date}
                        {time ? ` · ${time}` : ''}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: QR Scanner & Verification Result */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    Scan Ticket Pass
                  </h2>
                  {selectedEvent && (
                    <p className="text-xs text-[var(--ink-muted)]">
                      Active gate:{' '}
                      <span className="font-mono font-semibold text-[var(--ink-primary)]">
                        {selectedEvent.eventCode} · {selectedEvent.name}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <QrCameraScanner
                disabled={isVerifying || isCheckingIn}
                onScanSuccess={handleCameraScan}
              />

              <form onSubmit={handleManualVerify} className="space-y-2.5">
                <label
                  htmlFor="manual-qr-payload"
                  className="block font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
                >
                  QR Payload (Camera Result or Manual Entry)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="manual-qr-payload"
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Paste scanned QR JSON payload..."
                    className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 font-mono text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)]"
                  />
                  <Button
                    type="submit"
                    isLoading={isVerifying}
                    loadingLabel="Verifying..."
                    disabled={!qrInput.trim()}
                  >
                    Verify Ticket
                  </Button>
                </div>
              </form>

              {scanError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
                >
                  {scanError}
                </div>
              )}

              {checkInSuccessMessage && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  {checkInSuccessMessage}
                </div>
              )}

              {verification && (
                <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider ${
                        verification.verificationStatus === 'valid'
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : verification.verificationStatus ===
                              'already_checked_in'
                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {verification.verificationStatus === 'valid'
                        ? 'Valid Ticket'
                        : verification.verificationStatus ===
                            'already_checked_in'
                          ? 'Already Checked In'
                          : 'Cancelled Booking'}
                    </span>
                    <span className="font-mono text-xs text-[var(--ink-subtle)]">
                      Booking {verification.booking.bookingId}
                    </span>
                  </div>

                  <p className="text-sm font-medium text-[var(--ink-primary)]">
                    {verification.message}
                  </p>

                  <div className="grid gap-3 border-t border-dashed border-[var(--border-hairline)] pt-3 sm:grid-cols-2 text-sm">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-subtle)]">
                        Attendee
                      </p>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {verification.booking.attendeeName}
                      </p>
                      <p className="font-mono text-xs text-[var(--ink-muted)]">
                        {verification.booking.attendeeEmail}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-subtle)]">
                        Pass Details
                      </p>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {verification.booking.tickets}{' '}
                        {verification.booking.tickets === 1
                          ? 'ticket'
                          : 'tickets'}{' '}
                        · {verification.booking.ticketClassName}
                      </p>
                      <p className="font-mono text-xs text-[var(--ink-muted)]">
                        {formatCurrency(verification.booking.totalPrice)} ·{' '}
                        {verification.booking.eventCode}
                      </p>
                    </div>
                  </div>

                  {verification.booking.checkedInAt && (
                    <p className="font-mono text-xs text-[var(--ink-muted)]">
                      Checked in at{' '}
                      {formatTimestamp(verification.booking.checkedInAt)}
                    </p>
                  )}

                  {verification.canCheckIn && (
                    <Button
                      type="button"
                      isLoading={isCheckingIn}
                      loadingLabel="Marking Attendance..."
                      onClick={() => void handleCheckIn()}
                      className="w-full"
                    >
                      Check In
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
