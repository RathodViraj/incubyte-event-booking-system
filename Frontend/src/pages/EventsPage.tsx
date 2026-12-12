import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiClientError } from '../api/client';
import { DEFAULT_EVENTS_LIMIT, eventsApi } from '../api/eventsApi';
import { Button } from '../components/Button';
import { useAuth } from '../features/auth/AuthContext';
import { BookingCheckoutModal } from '../features/bookings/components/BookingCheckoutModal';
import { EventFilterBar } from '../features/events/components/EventFilterBar';
import { EventTicketCard } from '../features/events/components/EventTicketCard';
import {
  EMPTY_EVENT_FILTERS,
  hasActiveEventFilters,
  validateEventFilters,
  type EventFilterErrors,
} from '../features/events/filterValidation';
import type {
  Booking,
  EventItem,
  EventSearchFilters,
  EventSortBy,
  HypeInterval,
  PaginationMeta,
} from '../types/api';

type EventsViewMode = 'upcoming' | 'hyped';

const HYPE_INTERVAL_OPTIONS: Array<{ id: HypeInterval; label: string }> = [
  { id: '24h', label: 'Last 24 Hours' },
  { id: '3d', label: 'Last 3 Days' },
  { id: '7d', label: 'Last 7 Days' },
];

function mergeUniqueEvents(
  existing: EventItem[],
  incoming: EventItem[]
): EventItem[] {
  if (incoming.length === 0) {
    return existing;
  }

  const seenIds = new Set(existing.map((item) => item.id));
  const next = [...existing];
  for (const item of incoming) {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      next.push(item);
    }
  }
  return next;
}

export function EventsPage() {
  const { isAuthenticated, isAdmin } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [filters, setFilters] =
    useState<EventSearchFilters>(EMPTY_EVENT_FILTERS);
  const [appliedFilters, setAppliedFilters] =
    useState<EventSearchFilters>(EMPTY_EVENT_FILTERS);
  const [filterErrors, setFilterErrors] = useState<EventFilterErrors>({});
  const [sortBy, setSortBy] = useState<EventSortBy>('date');
  const [hypeInterval, setHypeInterval] = useState<HypeInterval>('7d');
  const [viewMode, setViewMode] = useState<EventsViewMode>('upcoming');
  const [hypedEvents, setHypedEvents] = useState<EventItem[]>([]);
  const [isLoadingHyped, setIsLoadingHyped] = useState(false);
  const [hypedError, setHypedError] = useState<string | null>(null);
  const [hypingEventId, setHypingEventId] = useState<string | null>(null);
  const [hypeFeedback, setHypeFeedback] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const isFetchingRef = useRef(false);
  const hasNextPageRef = useRef(false);
  const currentPageRef = useRef(1);
  const generationRef = useRef(0);
  const appliedFiltersRef = useRef<EventSearchFilters>(EMPTY_EVENT_FILTERS);
  const sortByRef = useRef<EventSortBy>('date');
  const hypeIntervalRef = useRef<HypeInterval>('7d');

  const fetchPage = useCallback(
    async (
      targetFilters: EventSearchFilters,
      page: number,
      mode: 'replace' | 'append',
      targetSortBy: EventSortBy = sortByRef.current,
      targetHypeInterval: HypeInterval = hypeIntervalRef.current
    ) => {
      if (!isAuthenticated) {
        return;
      }

      if (mode === 'append') {
        if (isFetchingRef.current || !hasNextPageRef.current) {
          return;
        }
      } else {
        abortControllerRef.current?.abort();
        generationRef.current += 1;
        hasNextPageRef.current = false;
        currentPageRef.current = 1;
        appliedFiltersRef.current = targetFilters;
        sortByRef.current = targetSortBy;
        hypeIntervalRef.current = targetHypeInterval;
      }

      const requestGeneration = generationRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;
      isFetchingRef.current = true;

      if (mode === 'replace') {
        setIsLoading(true);
        setIsLoadingMore(false);
        setErrorMessage(null);
        setLoadMoreError(null);
      } else {
        setIsLoadingMore(true);
        setLoadMoreError(null);
      }

      const queryOptions = {
        page,
        limit: DEFAULT_EVENTS_LIMIT,
        ...(targetSortBy === 'most_hyped'
          ? { sortBy: targetSortBy, hypeInterval: targetHypeInterval }
          : {}),
        signal: controller.signal,
      };

      try {
        const result = hasActiveEventFilters(targetFilters)
          ? await eventsApi.search(targetFilters, queryOptions)
          : await eventsApi.listUpcoming(queryOptions);

        if (requestGeneration !== generationRef.current) {
          return;
        }

        // Prevent continuous requests if server returned empty page or hasNextPage is false
        const hasMore =
          result.pagination.hasNextPage && result.events.length > 0;

        hasNextPageRef.current = hasMore;
        currentPageRef.current = result.pagination.page;
        setPagination({
          ...result.pagination,
          hasNextPage: hasMore,
        });
        setAppliedFilters(targetFilters);
        appliedFiltersRef.current = targetFilters;

        if (mode === 'replace') {
          setEvents(result.events);
        } else {
          setEvents((prev) => mergeUniqueEvents(prev, result.events));
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (requestGeneration !== generationRef.current) {
          return;
        }

        const message =
          error instanceof ApiClientError
            ? error.message
            : 'Unable to load upcoming events right now. Please try again.';

        if (mode === 'replace') {
          setErrorMessage(message);
        } else {
          setLoadMoreError(message);
        }
      } finally {
        if (requestGeneration === generationRef.current) {
          isFetchingRef.current = false;
          if (mode === 'replace') {
            setIsLoading(false);
          } else {
            setIsLoadingMore(false);
          }
        }
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      abortControllerRef.current?.abort();
      generationRef.current += 1;
      isFetchingRef.current = false;
      hasNextPageRef.current = false;
      currentPageRef.current = 1;
      setEvents([]);
      setPagination(null);
      setErrorMessage(null);
      setLoadMoreError(null);
      setIsLoading(false);
      setIsLoadingMore(false);
      return;
    }

    void fetchPage(EMPTY_EVENT_FILTERS, 1, 'replace');
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [isAuthenticated, fetchPage]);

  const loadNextPage = useCallback(() => {
    if (
      !isAuthenticated ||
      isFetchingRef.current ||
      !hasNextPageRef.current ||
      loadMoreError !== null
    ) {
      return;
    }

    void fetchPage(
      appliedFiltersRef.current,
      currentPageRef.current + 1,
      'append',
      sortByRef.current,
      hypeIntervalRef.current
    );
  }, [isAuthenticated, fetchPage, loadMoreError]);

  useEffect(() => {
    if (
      !isAuthenticated ||
      !pagination?.hasNextPage ||
      loadMoreError !== null
    ) {
      return;
    }

    const sentinel = sentinelRef.current;
    if (!sentinel) {
      return;
    }

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            loadNextPage();
          }
        },
        { rootMargin: '200px 0px' }
      );
      observer.observe(sentinel);
    }

    const handleScroll = () => {
      if (typeof window === 'undefined' || !sentinelRef.current) {
        return;
      }
      const rect = sentinelRef.current.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 250) {
        loadNextPage();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isAuthenticated, pagination?.hasNextPage, loadMoreError, loadNextPage]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const item of events) {
      if (item.category.trim()) {
        unique.add(item.category.trim());
      }
    }
    return Array.from(unique).slice(0, 8);
  }, [events]);

  const totalOpenSeats = useMemo(
    () =>
      events.reduce((sum, item) => sum + Math.max(0, item.availableSeats), 0),
    [events]
  );

  const handleFilterSubmit = () => {
    const validation = validateEventFilters(filters);
    setFilterErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }
    void fetchPage(filters, 1, 'replace');
  };

  const handleClearFilters = () => {
    setFilters(EMPTY_EVENT_FILTERS);
    setFilterErrors({});
    void fetchPage(EMPTY_EVENT_FILTERS, 1, 'replace');
  };

  const handleQuickCategory = (category: string) => {
    const isSame =
      filters.category.trim().toLowerCase() === category.toLowerCase();
    const nextFilters: EventSearchFilters = {
      ...filters,
      category: isSame ? '' : category,
    };
    setFilters(nextFilters);
    setFilterErrors({});
    void fetchPage(nextFilters, 1, 'replace');
  };

  const handleSelectSort = (nextSortBy: EventSortBy) => {
    setSortBy(nextSortBy);
    setViewMode('upcoming');
    void fetchPage(
      appliedFiltersRef.current,
      1,
      'replace',
      nextSortBy,
      hypeInterval
    );
  };

  const handleSelectInterval = (nextInterval: HypeInterval) => {
    setHypeInterval(nextInterval);
    setSortBy('most_hyped');
    setViewMode('upcoming');
    void fetchPage(
      appliedFiltersRef.current,
      1,
      'replace',
      'most_hyped',
      nextInterval
    );
  };

  const loadMyHypedEvents = async () => {
    setViewMode('hyped');
    setIsLoadingHyped(true);
    setHypedError(null);
    try {
      const items = await eventsApi.getMyHypedEvents();
      setHypedEvents(items);
    } catch (error) {
      setHypedError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load your hyped events right now.'
      );
    } finally {
      setIsLoadingHyped(false);
    }
  };

  const handleHypeEvent = async (eventItem: EventItem) => {
    setHypingEventId(eventItem.id);
    setHypeFeedback(null);
    try {
      const result = await eventsApi.hypeEvent(eventItem.id);
      const applyHype = (list: EventItem[]) =>
        list.map((item) =>
          item.id === eventItem.id
            ? {
                ...item,
                hypeCount: result.hypeCount,
                hasHyped: true,
              }
            : item
        );
      setEvents(applyHype);
      setHypedEvents(applyHype);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setHypeFeedback(error.message);
        if (error.status === 409) {
          setEvents((prev) =>
            prev.map((item) =>
              item.id === eventItem.id ? { ...item, hasHyped: true } : item
            )
          );
        }
      } else {
        setHypeFeedback('Unable to record hype right now. Please try again.');
      }
    } finally {
      setHypingEventId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-8 sm:p-12 shadow-[var(--shadow-ticket)]">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Pass Required
          </span>

          <h1 className="mt-5 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            Sign in to unlock the live event ledger
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[var(--ink-muted)]">
            Upcoming event schedules, real-time seat inventory, and multi-filter
            search are protected behind your cookie-stored pass token. Sign in
            or mint a pass to browse available events.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/login"
              className="btn-ticket inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="btn-ticket inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-6 py-3 text-sm font-semibold text-[var(--ink-primary)]"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const filtersApplied = hasActiveEventFilters(appliedFilters);
  const totalShows = pagination?.totalItems ?? events.length;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
      {/* Masthead & Telemetry */}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Upcoming Events Ledger
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            Live Events &amp; Seat Releases
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Filter upcoming events by title, venue, category, date window, or
            ticket price range.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Upcoming Shows
            </p>
            <p className="font-mono text-lg font-bold text-[var(--ink-primary)]">
              {totalShows}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Loaded Seats
            </p>
            <p className="font-mono text-lg font-bold text-[var(--accent)]">
              {totalOpenSeats}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <EventFilterBar
        filters={filters}
        errors={filterErrors}
        categories={categories}
        isLoading={isLoading}
        onChange={(next) => {
          setFilters(next);
          if (filterErrors.dateRange || filterErrors.priceRange) {
            setFilterErrors({});
          }
        }}
        onSubmit={handleFilterSubmit}
        onClear={handleClearFilters}
        onQuickCategory={handleQuickCategory}
      />

      {/* Hype Sort, Intervals & Personal Hyped Ledger Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setViewMode('upcoming');
            }}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              viewMode === 'upcoming'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            All Upcoming
          </button>
          {!isAdmin && (
            <button
              type="button"
              onClick={() => void loadMyHypedEvents()}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                viewMode === 'hyped'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              My Hyped Events
            </button>
          )}
        </div>

        {viewMode === 'upcoming' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)]">
              Sort:
            </span>
            <button
              type="button"
              onClick={() => handleSelectSort('date')}
              className={`rounded-lg border px-3 py-1 font-mono text-xs transition-colors cursor-pointer ${
                sortBy === 'date'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Upcoming Date
            </button>
            <button
              type="button"
              onClick={() => handleSelectSort('most_hyped')}
              className={`rounded-lg border px-3 py-1 font-mono text-xs transition-colors cursor-pointer ${
                sortBy === 'most_hyped'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Most Hyped
            </button>

            {sortBy === 'most_hyped' && (
              <div className="flex flex-wrap items-center gap-1.5 border-l border-[var(--border-hairline)] pl-2.5">
                {HYPE_INTERVAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectInterval(opt.id)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      hypeInterval === opt.id
                        ? 'bg-[var(--ink-primary)] text-[var(--surface-elevated)] font-semibold'
                        : 'border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {hypeFeedback && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-800 dark:text-amber-300"
        >
          {hypeFeedback}
        </div>
      )}

      {!isAdmin && bookingEvent && (
        <BookingCheckoutModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onBooked={(booking: Booking) => {
            setEvents((prev) =>
              prev.map((item) => {
                if (item.id !== booking.eventId) return item;
                const nextTicketClasses = item.ticketClasses?.map((tc) =>
                  tc.id === booking.ticketClassId
                    ? {
                        ...tc,
                        availableSeats: Math.max(
                          0,
                          tc.availableSeats - booking.tickets
                        ),
                      }
                    : tc
                );
                const nextAvailableSeats =
                  booking.event?.availableSeats ??
                  Math.max(0, item.availableSeats - booking.tickets);
                const prevBooked = item.bookedTickets ?? 0;
                const nextBookedTickets = prevBooked + booking.tickets;
                const totalCap =
                  item.totalCapacity ?? nextAvailableSeats + nextBookedTickets;
                const nextPct =
                  totalCap > 0
                    ? Math.min(
                        100,
                        Math.round((nextBookedTickets / totalCap) * 100 * 100) /
                          100
                      )
                    : 0;
                return {
                  ...item,
                  availableSeats: nextAvailableSeats,
                  bookedTickets: nextBookedTickets,
                  totalCapacity: totalCap,
                  bookingPercentage: nextPct,
                  ...(nextTicketClasses
                    ? { ticketClasses: nextTicketClasses }
                    : {}),
                };
              })
            );
          }}
        />
      )}

      {/* Content States */}
      {viewMode === 'hyped' ? (
        isLoadingHyped ? (
          <div
            aria-label="Loading hyped events"
            className="grid gap-5 lg:grid-cols-2"
          >
            {[0, 1].map((slot) => (
              <div
                key={slot}
                className="h-48 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
              />
            ))}
          </div>
        ) : hypedError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 sm:p-8"
          >
            <p className="text-base font-semibold text-[var(--ink-primary)]">
              {hypedError}
            </p>
            <div className="mt-4">
              <Button type="button" onClick={() => void loadMyHypedEvents()}>
                Retry Hyped Events
              </Button>
            </div>
          </div>
        ) : hypedEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
              No hyped events yet
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
              Tap Hype on upcoming shows you are excited about to build your
              personal hype list.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {hypedEvents.map((eventItem) => (
              <EventTicketCard
                key={eventItem.id}
                event={eventItem}
                isAdmin={isAdmin}
                isHyping={hypingEventId === eventItem.id}
                onHype={isAdmin ? undefined : handleHypeEvent}
                onSelectBook={(item) => {
                  if (!isAdmin) {
                    setBookingEvent(item);
                  }
                }}
              />
            ))}
          </div>
        )
      ) : isLoading ? (
        <div
          aria-label="Loading upcoming events"
          className="grid gap-5 lg:grid-cols-2"
        >
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-48 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
            />
          ))}
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 sm:p-8"
        >
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-rose-700 dark:text-rose-300">
            Ledger Error
          </p>
          <p className="mt-2 text-base font-semibold text-[var(--ink-primary)]">
            {errorMessage}
          </p>
          <div className="mt-5">
            <Button
              type="button"
              onClick={() => void fetchPage(appliedFilters, 1, 'replace')}
            >
              Retry Ledger
            </Button>
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--ink-subtle)]">
            Empty Ledger
          </p>
          <h2 className="mt-2 font-display text-xl font-bold text-[var(--ink-primary)]">
            {filtersApplied
              ? 'No upcoming events match these filters'
              : 'No upcoming events are currently scheduled'}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            {filtersApplied
              ? 'Try widening your date window, price ceiling, or keyword search.'
              : 'Check back soon or ask an administrator to publish a new event.'}
          </p>
          {filtersApplied && (
            <div className="mt-6">
              <Button type="button" onClick={handleClearFilters}>
                Clear All Filters
              </Button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            {events.map((eventItem) => (
              <EventTicketCard
                key={eventItem.id}
                event={eventItem}
                isAdmin={isAdmin}
                isHyping={hypingEventId === eventItem.id}
                onHype={isAdmin ? undefined : handleHypeEvent}
                onSelectBook={(item) => {
                  if (!isAdmin) {
                    setBookingEvent(item);
                  }
                }}
              />
            ))}
          </div>

          {/* Automatic Infinite Scroll Sentinel & End-of-List State */}
          {pagination?.hasNextPage && !loadMoreError && (
            <div
              ref={sentinelRef}
              data-testid="events-scroll-sentinel"
              aria-live="polite"
              className="flex items-center justify-center py-6"
            >
              {isLoadingMore ? (
                <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-4 py-2 font-mono text-xs uppercase tracking-wider text-[var(--ink-muted)]">
                  <span
                    className="inline-flex h-3.5 items-end gap-0.5 text-[var(--accent)]"
                    aria-hidden="true"
                  >
                    <span className="h-3 w-1 rounded-full bg-current animate-bar-1" />
                    <span className="h-3 w-1 rounded-full bg-current animate-bar-2" />
                    <span className="h-3 w-1 rounded-full bg-current animate-bar-3" />
                  </span>
                  Loading next passes...
                </div>
              ) : (
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--ink-subtle)]">
                  Showing {events.length} of {totalShows} upcoming events
                </span>
              )}
            </div>
          )}

          {loadMoreError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm"
            >
              <span className="text-rose-700 dark:text-rose-300">
                Could not load next events: {loadMoreError}
              </span>
              <Button
                type="button"
                variant="secondary"
                className="px-3.5 py-1.5 text-xs"
                onClick={() => {
                  setLoadMoreError(null);
                  void fetchPage(
                    appliedFiltersRef.current,
                    currentPageRef.current + 1,
                    'append'
                  );
                }}
              >
                Retry Page
              </Button>
            </div>
          )}

          {!pagination?.hasNextPage && !isLoadingMore && (
            <div className="border-t border-dashed border-[var(--border-hairline)] pt-5 text-center font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--ink-subtle)]">
              All {totalShows} upcoming events loaded · End of ledger
            </div>
          )}
        </>
      )}
    </section>
  );
}
