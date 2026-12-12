import { useEffect, useState } from 'react';
import { resolveAssetUrl } from '../../../api/client';
import { eventsApi } from '../../../api/eventsApi';
import { Button } from '../../../components/Button';
import {
  CalendarIcon,
  FlameIcon,
  MapPinIcon,
  TicketStubIcon,
} from '../../../components/Icons';
import type { EventImage, EventItem } from '../../../types/api';
import { formatCurrency, formatEventDateTime } from '../../../utils/formatters';
import { getLowestAvailableTicketPrice } from '../../../utils/pricing';
import {
  getBookingUrgencyState,
  resolveEventBookingPercentage,
} from '../bookingPopularity';

interface EventTicketCardProps {
  event: EventItem;
  nowMs?: number;
  isAdmin?: boolean;
  isHyping?: boolean;
  onSelectBook?: (event: EventItem) => void;
  onViewDetails?: (event: EventItem) => void;
  onHype?: (event: EventItem) => Promise<void> | void;
}

export function EventTicketCard({
  event,
  nowMs = Date.now(),
  isAdmin = false,
  isHyping = false,
  onSelectBook,
  onViewDetails,
  onHype,
}: EventTicketCardProps) {
  const [primaryImage, setPrimaryImage] = useState<EventImage | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(true);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingImage(true);
    setImageLoadFailed(false);

    eventsApi
      .getEventImages(event.id, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const ordered = [...data.images].sort((a, b) => {
          if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
          return a.sortOrder - b.sortOrder;
        });
        setPrimaryImage(data.primaryImage ?? ordered[0] ?? null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setPrimaryImage(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingImage(false);
        }
      });

    return () => controller.abort();
  }, [event.id]);

  const startMs = Date.parse(event.eventStart);
  const hasStarted = !Number.isNaN(startMs) && startMs <= nowMs;
  const isSoldOut = event.availableSeats <= 0;
  const canBook = !hasStarted && !isSoldOut && !isAdmin;
  const hypeCount = event.hypeCount ?? 0;
  const hasHyped = Boolean(event.hasHyped);
  const canHype =
    !isAdmin && !hasStarted && !hasHyped && !isHyping && Boolean(onHype);

  const bookingPercentage = resolveEventBookingPercentage(event);
  const urgency = getBookingUrgencyState(bookingPercentage);
  const lowestPrice = getLowestAvailableTicketPrice(event);
  const currency = event.currency ?? 'INR';

  const { date, time } = formatEventDateTime(event.eventStart);

  const buttonLabel = hasStarted
    ? 'Event Started'
    : isSoldOut
      ? 'Sold Out'
      : 'Reserve Pass';

  return (
    <article className="group flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-xs transition-all duration-200 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-ticket)]">
      {/* Left side: Primary image preview */}
      <div className="relative h-48 sm:h-auto sm:w-44 md:w-48 shrink-0 overflow-hidden bg-zinc-950 border-b sm:border-b-0 sm:border-r border-[var(--border-hairline)]">
        {isLoadingImage ? (
          <div
            aria-label="Loading primary image"
            className="h-full w-full animate-pulse bg-[var(--surface-subtle)]"
          />
        ) : primaryImage && !imageLoadFailed ? (
          <>
            <img
              src={resolveAssetUrl(primaryImage.url)}
              alt={`${event.name} primary image`}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              onError={() => setImageLoadFailed(true)}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15"
            />
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[var(--surface-subtle)] to-[var(--surface-canvas)] p-4 text-center">
            <TicketStubIcon className="h-8 w-8 text-[var(--accent)] opacity-80" />
            <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              {event.category}
            </span>
          </div>
        )}
      </div>

      {/* Right side: Name, Venue, Date, Hype, Lowest Price & Actions */}
      <div className="flex-1 min-w-0 p-5 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--ink-primary)] leading-snug">
              {event.name}
            </h3>

            {!isAdmin && onHype ? (
              <button
                type="button"
                disabled={!canHype}
                onClick={() => void onHype(event)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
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
              <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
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

          <div className="space-y-1.5 text-sm text-[var(--ink-muted)]">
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
          </div>
        </div>

        {/* Lowest available price + Event Details + Reserve Pass */}
        <div className="pt-3 border-t border-dashed border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-sm font-bold tracking-tight text-[var(--ink-primary)]">
            Book @ {formatCurrency(lowestPrice)} {currency}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onViewDetails?.(event)}
              className="px-3.5 py-2 text-xs"
            >
              Event Details
            </Button>

            {isAdmin ? (
              <span className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                Admin View Only
              </span>
            ) : (
              <Button
                type="button"
                variant={canBook ? urgency.buttonVariant : 'primary'}
                disabled={!canBook}
                showArrow={canBook}
                onClick={() => onSelectBook?.(event)}
                className="px-4 py-2 text-xs"
              >
                {buttonLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
