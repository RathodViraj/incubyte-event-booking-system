import { useEffect, useState } from 'react';
import { resolveAssetUrl } from '../../../api/client';
import { eventsApi } from '../../../api/eventsApi';
import type { EventImage } from '../../../types/api';

interface EventImageCarouselProps {
  eventId: string;
  eventName: string;
}

export function EventImageCarousel({
  eventId,
  eventName,
}: EventImageCarouselProps) {
  const [images, setImages] = useState<EventImage[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setHasError(false);
    setActiveIndex(0);

    eventsApi
      .getEventImages(eventId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const ordered = [...data.images].sort((a, b) => {
          if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
          return a.sortOrder - b.sortOrder;
        });
        setImages(ordered);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setHasError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [eventId]);

  if (isLoading) {
    return (
      <div
        aria-label="Loading event images"
        className="h-44 w-full animate-pulse rounded-t-2xl sm:rounded-tr-none sm:rounded-tl-2xl bg-[var(--surface-subtle)] border-b border-[var(--border-hairline)]"
      />
    );
  }

  if (hasError) {
    return (
      <div className="flex h-24 items-center justify-center rounded-t-2xl sm:rounded-tr-none bg-[var(--surface-subtle)]/70 border-b border-[var(--border-hairline)] px-4 text-center">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-subtle)]">
          Unable to load event images
        </p>
      </div>
    );
  }

  if (images.length === 0) {
    return null;
  }

  const currentImage = images[activeIndex] ?? images[0];
  const canNavigate = images.length > 1;

  const goPrev = () => {
    setActiveIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="relative overflow-hidden rounded-t-2xl sm:rounded-tr-none bg-zinc-950 border-b border-[var(--border-hairline)]">
      {/* Sliding single-image viewport */}
      <div
        data-testid="event-carousel-track"
        style={{
          transform: `translateX(-${activeIndex * 100}%)`,
          transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="flex h-48 w-full"
      >
        {images.map((img, idx) => (
          <div key={img.id} className="relative h-48 w-full shrink-0">
            <img
              src={resolveAssetUrl(img.url)}
              alt={`${eventName} — image ${idx + 1}`}
              loading="lazy"
              className="h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25"
            />
          </div>
        ))}
      </div>

      {/* Top badges: Primary & Slide counter */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
        {currentImage.isPrimary ? (
          <span className="rounded-full border border-white/25 bg-black/65 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
            Primary
          </span>
        ) : (
          <span />
        )}

        <span className="rounded-full border border-white/20 bg-black/65 px-2.5 py-0.5 font-mono text-[10px] font-medium text-white backdrop-blur-xs">
          {activeIndex + 1} / {images.length}
        </span>
      </div>

      {/* Prev / Next Controls & Dot Indicators */}
      {canNavigate && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous image"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
          >
            &lt;
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next image"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white hover:bg-black/80 transition-colors cursor-pointer"
          >
            &gt;
          </button>

          <div className="absolute inset-x-0 bottom-2.5 flex items-center justify-center gap-1.5">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`View image ${idx + 1}`}
                aria-current={idx === activeIndex ? 'true' : undefined}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex
                    ? 'w-5 bg-[var(--accent)]'
                    : 'w-2 bg-white/55 hover:bg-white/85'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
