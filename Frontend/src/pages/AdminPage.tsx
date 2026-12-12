import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClientError } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import { Button } from '../components/Button';
import { AdminEventFormModal } from '../features/admin/components/AdminEventFormModal';
import { AdminEventRow } from '../features/admin/components/AdminEventRow';
import { AdminStaffSection } from '../features/admin/components/AdminStaffSection';
import { useAuth } from '../features/auth/AuthContext';
import type { EventItem, PaginationMeta } from '../types/api';

type AdminTab = 'events' | 'staff';

export function AdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);
  const [modalState, setModalState] = useState<
    { mode: 'create' } | { mode: 'edit'; event: EventItem } | null
  >(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const isFetchingMoreRef = useRef(false);
  const hasNextPageRef = useRef(false);
  const currentPageRef = useRef(1);

  const loadInitialEvents = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await eventsApi.listUpcoming({
        page: 1,
        limit: 10,
        signal,
      });
      setEvents(result.events);
      const hasMore = result.pagination.hasNextPage && result.events.length > 0;
      hasNextPageRef.current = hasMore;
      currentPageRef.current = result.pagination.page;
      setPagination({ ...result.pagination, hasNextPage: hasMore });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load events for administration.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadInitialEvents(controller.signal);
    return () => controller.abort();
  }, [loadInitialEvents]);

  const loadNextPage = useCallback(async () => {
    if (isFetchingMoreRef.current || !hasNextPageRef.current) {
      return;
    }
    isFetchingMoreRef.current = true;
    setIsLoadingMore(true);
    try {
      const result = await eventsApi.listUpcoming({
        page: currentPageRef.current + 1,
        limit: 10,
      });
      const hasMore = result.pagination.hasNextPage && result.events.length > 0;
      hasNextPageRef.current = hasMore;
      currentPageRef.current = result.pagination.page;
      setPagination({ ...result.pagination, hasNextPage: hasMore });
      setEvents((prev) => {
        const seen = new Set(prev.map((e) => e.id));
        const merged = [...prev];
        for (const item of result.events) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            merged.push(item);
          }
        }
        return merged;
      });
    } catch {
      hasNextPageRef.current = false;
    } finally {
      isFetchingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (!pagination?.hasNextPage) {
      return;
    }
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadNextPage();
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [pagination?.hasNextPage, loadNextPage]);

  const totalSeats = useMemo(
    () => events.reduce((sum, evt) => sum + Math.max(0, evt.availableSeats), 0),
    [events]
  );

  const handleAddSeats = async (
    eventId: string,
    seats: number,
    ticketClassId?: string
  ) => {
    setBusyEventId(eventId);
    setFeedback(null);
    try {
      const updated = await eventsApi.addSeats(eventId, seats, ticketClassId);
      setEvents((prev) =>
        prev.map((item) => (item.id === eventId ? updated : item))
      );
      setFeedback({
        tone: 'success',
        message: `Added ${seats} seats to ${updated.eventCode} (now ${updated.availableSeats} available).`,
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Failed to add seats.',
      });
    } finally {
      setBusyEventId(null);
    }
  };

  const handleDelete = async (eventId: string) => {
    setBusyEventId(eventId);
    setFeedback(null);
    try {
      await eventsApi.deleteEvent(eventId);
      setEvents((prev) => prev.filter((item) => item.id !== eventId));
      setFeedback({
        tone: 'success',
        message: 'Event deleted from ledger.',
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Unable to delete event.',
      });
    } finally {
      setBusyEventId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            Admin Studio · Organizer Controls
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            Event &amp; Seat Administration
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Signed in as{' '}
            <span className="font-medium text-[var(--ink-primary)]">
              {user?.email}
            </span>
            . Publish upcoming events, adjust inventory, or retire unused
            schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Loaded Shows
            </p>
            <p className="font-mono text-lg font-bold text-[var(--ink-primary)]">
              {pagination?.totalItems ?? events.length}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Open Seats
            </p>
            <p className="font-mono text-lg font-bold text-[var(--accent)]">
              {totalSeats}
            </p>
          </div>
          <Button
            type="button"
            showArrow
            onClick={() => setModalState({ mode: 'create' })}
          >
            + Create Event
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className={`rounded-lg px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
            activeTab === 'events'
              ? 'bg-[var(--accent)] text-white'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Events &amp; Inventory
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('staff')}
          className={`rounded-lg px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
            activeTab === 'staff'
              ? 'bg-[var(--accent)] text-white'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Event Staff
        </button>
      </div>

      {activeTab === 'staff' ? (
        <AdminStaffSection events={events} />
      ) : (
        <>
          {feedback && (
            <div
              role={feedback.tone === 'error' ? 'alert' : 'status'}
              className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                feedback.tone === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {isLoading ? (
            <div aria-label="Loading admin events" className="space-y-4">
              {[0, 1, 2].map((slot) => (
                <div
                  key={slot}
                  className="h-32 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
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
                <Button type="button" onClick={() => void loadInitialEvents()}>
                  Retry Studio Load
                </Button>
              </div>
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
              <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                No upcoming events yet
              </h2>
              <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                Publish your first upcoming event to open ticket reservations.
              </p>
              <div className="mt-6">
                <Button
                  type="button"
                  onClick={() => setModalState({ mode: 'create' })}
                >
                  + Create Event
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {events.map((eventItem) => (
                  <AdminEventRow
                    key={eventItem.id}
                    event={eventItem}
                    isBusy={busyEventId === eventItem.id}
                    onEdit={(item) =>
                      setModalState({ mode: 'edit', event: item })
                    }
                    onAddSeats={handleAddSeats}
                    onDelete={handleDelete}
                  />
                ))}
              </div>

              {pagination?.hasNextPage && (
                <div
                  ref={sentinelRef}
                  className="py-4 text-center font-mono text-xs uppercase tracking-wider text-[var(--ink-subtle)]"
                >
                  {isLoadingMore ? 'Loading more events...' : 'Scroll for more'}
                </div>
              )}
            </>
          )}
        </>
      )}

      {modalState && (
        <AdminEventFormModal
          mode={modalState.mode}
          initialEvent={
            modalState.mode === 'edit' ? modalState.event : undefined
          }
          onClose={() => setModalState(null)}
          onSuccess={(savedEvent) => {
            if (modalState.mode === 'create') {
              setEvents((prev) =>
                [...prev, savedEvent].sort(
                  (a, b) => Date.parse(a.eventStart) - Date.parse(b.eventStart)
                )
              );
              setFeedback({
                tone: 'success',
                message: `Published ${savedEvent.eventCode} (${savedEvent.name}).`,
              });
            } else {
              setEvents((prev) =>
                prev.map((item) =>
                  item.id === savedEvent.id ? savedEvent : item
                )
              );
              setFeedback({
                tone: 'success',
                message: `Updated ${savedEvent.eventCode} (${savedEvent.name}).`,
              });
            }
            setModalState(null);
          }}
        />
      )}
    </section>
  );
}
