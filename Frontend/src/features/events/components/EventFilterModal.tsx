import { useEffect, useState } from 'react';
import { CloseIcon } from '../../../components/Icons';
import type {
  EventSearchFilters,
  EventSortBy,
  HypeInterval,
} from '../../../types/api';
import {
  EMPTY_EVENT_FILTERS,
  validateEventFilters,
  type EventFilterErrors,
} from '../filterValidation';
import { EventFilterBar } from './EventFilterBar';

interface EventFilterModalProps {
  initialFilters: EventSearchFilters;
  initialSortBy: EventSortBy;
  initialHypeInterval: HypeInterval;
  categories: string[];
  isLoading: boolean;
  onApply: (
    nextFilters: EventSearchFilters,
    nextSortBy: EventSortBy,
    nextHypeInterval: HypeInterval
  ) => void;
  onClear: () => void;
  onClose: () => void;
}

export function EventFilterModal({
  initialFilters,
  initialSortBy,
  initialHypeInterval,
  categories,
  isLoading,
  onApply,
  onClear,
  onClose,
}: EventFilterModalProps) {
  const [draftFilters, setDraftFilters] =
    useState<EventSearchFilters>(initialFilters);
  const [draftSortBy, setDraftSortBy] = useState<EventSortBy>(initialSortBy);
  const [draftHypeInterval, setDraftHypeInterval] =
    useState<HypeInterval>(initialHypeInterval);
  const [errors, setErrors] = useState<EventFilterErrors>({});

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = () => {
    const validation = validateEventFilters(draftFilters);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }
    onApply(draftFilters, draftSortBy, draftHypeInterval);
  };

  const handleQuickCategory = (category: string) => {
    const isSame =
      draftFilters.category.trim().toLowerCase() === category.toLowerCase();
    setDraftFilters((prev) => ({
      ...prev,
      category: isSame ? '' : category,
    }));
    setErrors({});
  };

  const handleClearAll = () => {
    setDraftFilters(EMPTY_EVENT_FILTERS);
    setDraftSortBy('date');
    setDraftHypeInterval('7d');
    setErrors({});
    onClear();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filter and Sort Events"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
              Filter &amp; Sort Ledger
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[var(--ink-primary)]">
              Filter Events &amp; Hype Ranking
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filter modal"
            className="rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <EventFilterBar
          filters={draftFilters}
          errors={errors}
          categories={categories}
          sortBy={draftSortBy}
          hypeInterval={draftHypeInterval}
          isLoading={isLoading}
          onChange={(next) => {
            setDraftFilters(next);
            if (errors.dateRange || errors.priceRange) {
              setErrors({});
            }
          }}
          onSortChange={setDraftSortBy}
          onHypeIntervalChange={(nextInterval) => {
            setDraftHypeInterval(nextInterval);
            setDraftSortBy('most_hyped');
          }}
          onSubmit={handleSubmit}
          onClear={handleClearAll}
          onQuickCategory={handleQuickCategory}
        />
      </div>
    </div>
  );
}
