import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../api/bookingsApi';
import { ApiClientError } from '../api/client';
import { ticketsApi } from '../api/ticketsApi';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/AuthContext';
import { BookingStubCard } from '../features/bookings/components/BookingStubCard';
import { ReceivedTicketCard } from '../features/bookings/components/ReceivedTicketCard';
import { SplitTicketsModal } from '../features/bookings/components/SplitTicketsModal';
import { downloadTicketImage } from '../features/bookings/ticketRenderer';
import type {
  Booking,
  OwnedTicketItem,
  ReceivedTicketGroup,
  TicketTransferRecord,
} from '../types/api';
import { formatTimestamp } from '../utils/formatters';

type BookingFilterTab =
  'all' | 'confirmed' | 'cancelled' | 'received' | 'shared';

interface SplitTarget {
  bookingId: string;
  eventName: string;
  eventCode: string;
  ownedTickets: OwnedTicketItem[];
}

export function BookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [receivedGroups, setReceivedGroups] = useState<ReceivedTicketGroup[]>(
    []
  );
  const [sentTransfers, setSentTransfers] = useState<TicketTransferRecord[]>(
    []
  );
  const [activeTab, setActiveTab] = useState<BookingFilterTab>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [splitTarget, setSplitTarget] = useState<SplitTarget | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadBookings = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [list, received, sent] = await Promise.all([
        bookingsApi.getMyBookings(signal),
        ticketsApi
          .getReceivedTicketGroups(signal)
          .catch(() => [] as ReceivedTicketGroup[]),
        ticketsApi
          .getSentTransfers(signal)
          .catch(() => [] as TicketTransferRecord[]),
      ]);
      setBookings(list);
      setReceivedGroups(received);
      setSentTransfers(sent);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load your bookings right now.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadBookings(controller.signal);
    return () => controller.abort();
  }, [loadBookings]);

  const counts = useMemo(() => {
    let confirmed = 0;
    let cancelled = 0;
    for (const item of bookings) {
      if (item.status === 'confirmed') confirmed += 1;
      if (item.status === 'cancelled') cancelled += 1;
    }
    return {
      all: bookings.length,
      confirmed,
      cancelled,
      received: receivedGroups.length,
      shared: sentTransfers.length,
    };
  }, [bookings, receivedGroups.length, sentTransfers.length]);

  const visibleBookings = useMemo(() => {
    if (activeTab === 'all') return bookings;
    if (activeTab === 'confirmed' || activeTab === 'cancelled') {
      return bookings.filter((item) => item.status === activeTab);
    }
    return [];
  }, [bookings, activeTab]);

  const handleCancelBooking = async (bookingId: string) => {
    setCancellingId(bookingId);
    setActionFeedback(null);
    try {
      const updated = await bookingsApi.cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? { ...updated, qrPayload: null, qrCodeDataUrl: null }
            : item
        )
      );
      setActionFeedback({
        tone: 'success',
        message: `Booking cancelled and ${updated.tickets} ${
          updated.tickets === 1 ? 'seat' : 'seats'
        } restored to the event.`,
      });
    } catch (error) {
      setActionFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Unable to cancel booking right now.',
      });
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadTicket = async (bookingId: string) => {
    setDownloadingId(bookingId);
    setActionFeedback(null);
    try {
      const ticket = await bookingsApi.getBookingTicket(bookingId);
      const filename = await downloadTicketImage(ticket);
      setActionFeedback({
        tone: 'success',
        message: `Downloaded ticket pass (${filename}) covering ${ticket.tickets} ${
          ticket.tickets === 1 ? 'ticket' : 'tickets'
        }.`,
      });
    } catch (error) {
      setActionFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Unable to generate downloadable ticket right now.',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const hasAnyPasses =
    bookings.length > 0 ||
    receivedGroups.length > 0 ||
    sentTransfers.length > 0;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Personal Booking Ledger
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            My Bookings
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Showing private reservations and shared passes for{' '}
            <span className="font-medium text-[var(--ink-primary)]">
              {user?.email}
            </span>
            . Split eligible passes or cancel before the event starts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-1.5">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
              { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
              {
                id: 'received',
                label: `Received Tickets (${counts.received})`,
              },
              { id: 'shared', label: `Shared History (${counts.shared})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {actionFeedback && (
        <div
          role={actionFeedback.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            actionFeedback.tone === 'success'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {actionFeedback.message}
        </div>
      )}

      {splitTarget && user && (
        <SplitTicketsModal
          bookingId={splitTarget.bookingId}
          eventName={splitTarget.eventName}
          eventCode={splitTarget.eventCode}
          currentUserEmail={user.email}
          ownedTickets={splitTarget.ownedTickets}
          onClose={() => setSplitTarget(null)}
          onSplitSuccess={(result) => {
            setSplitTarget(null);
            setActionFeedback({
              tone: 'success',
              message: `Shared ${result.transfer.ticketCount} ${
                result.transfer.ticketCount === 1 ? 'ticket' : 'tickets'
              } with ${result.transfer.recipient.email}.`,
            });
            void loadBookings();
          }}
        />
      )}

      {isLoading ? (
        <div aria-label="Loading bookings" className="space-y-4">
          {[0, 1, 2].map((slot) => (
            <div
              key={slot}
              className="h-44 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 sm:p-8"
        >
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            {errorMessage}
          </p>
          <div className="mt-4">
            <Button type="button" onClick={() => void loadBookings()}>
              Retry Bookings
            </Button>
          </div>
        </div>
      ) : activeTab === 'received' ? (
        receivedGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
              No received tickets yet
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Tickets shared with your account by other members will appear
              here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {receivedGroups.map((group) => (
              <ReceivedTicketCard
                key={group.bookingId}
                group={group}
                onSelectShare={(g) =>
                  setSplitTarget({
                    bookingId: g.bookingId,
                    eventName: g.event.name,
                    eventCode: g.event.eventCode,
                    ownedTickets: g.ownedTickets,
                  })
                }
              />
            ))}
          </div>
        )
      ) : activeTab === 'shared' ? (
        sentTransfers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
              No shared ticket history yet
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Transfers you send from your bookings will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sentTransfers.map((tr) => (
              <article
                key={tr.id}
                className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                      {tr.event.eventCode}
                    </span>
                    <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {tr.status}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                    {tr.event.name}
                  </h3>
                  <p className="font-mono text-xs text-[var(--ink-muted)]">
                    Sent {tr.ticketCount}{' '}
                    {tr.ticketCount === 1 ? 'ticket' : 'tickets'} (
                    {tr.tickets.map((t) => `Seat #${t.seatNumber}`).join(', ')})
                    · {tr.ticketClassName}
                  </p>
                </div>
                <div className="font-mono text-xs text-[var(--ink-muted)] sm:text-right">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    To: {tr.recipient.email}
                  </p>
                  <p>{formatTimestamp(tr.transferredAt)}</p>
                </div>
              </article>
            ))}
          </div>
        )
      ) : !hasAnyPasses ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--ink-subtle)]">
            Empty Stub Holder
          </p>
          <h2 className="mt-2 font-display text-xl font-bold text-[var(--ink-primary)]">
            No passes booked yet
          </h2>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Browse upcoming shows and lock your seats in seconds.
          </p>
          <div className="mt-6">
            <Link
              to="/events"
              className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Browse Upcoming Events -&gt;
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleBookings.length === 0 && activeTab !== 'all' ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
              <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                No {activeTab} bookings
              </h2>
              <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                Switch tabs above to inspect your other bookings.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleBookings.map((booking) => (
                <BookingStubCard
                  key={booking.id}
                  booking={booking}
                  isCancelling={cancellingId === booking.id}
                  isDownloading={downloadingId === booking.id}
                  onConfirmCancel={handleCancelBooking}
                  onDownloadTicket={handleDownloadTicket}
                  onSelectSplit={(b) =>
                    setSplitTarget({
                      bookingId: b.id,
                      eventName: b.event?.name ?? 'Event Booking',
                      eventCode: b.event?.eventCode ?? b.eventId,
                      ownedTickets: b.ownedTickets ?? [],
                    })
                  }
                />
              ))}
            </div>
          )}

          {activeTab === 'all' && receivedGroups.length > 0 && (
            <div className="space-y-3 pt-2">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Received Tickets ({receivedGroups.length})
              </h2>
              <div className="space-y-4">
                {receivedGroups.map((group) => (
                  <ReceivedTicketCard
                    key={group.bookingId}
                    group={group}
                    onSelectShare={(g) =>
                      setSplitTarget({
                        bookingId: g.bookingId,
                        eventName: g.event.name,
                        eventCode: g.event.eventCode,
                        ownedTickets: g.ownedTickets,
                      })
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
