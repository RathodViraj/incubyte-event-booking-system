import type { FormEvent } from 'react';
import { Button } from '../../../components/Button';
import { SearchIcon } from '../../../components/Icons';
import type { EventSearchFilters } from '../../../types/api';
import {
  hasActiveEventFilters,
  type EventFilterErrors,
} from '../filterValidation';

interface EventFilterBarProps {
  filters: EventSearchFilters;
  errors: EventFilterErrors;
  categories: string[];
  isLoading: boolean;
  onChange: (next: EventSearchFilters) => void;
  onSubmit: () => void;
  onClear: () => void;
  onQuickCategory: (category: string) => void;
}

export function EventFilterBar({
  filters,
  errors,
  categories,
  isLoading,
  onChange,
  onSubmit,
  onClear,
  onQuickCategory,
}: EventFilterBarProps) {
  const hasFilters = hasActiveEventFilters(filters);

  const updateField = (field: keyof EventSearchFilters, value: string) => {
    onChange({ ...filters, [field]: value });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6 shadow-xs"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-name"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Event Name
          </label>
          <div className="relative mt-1.5">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-subtle)]" />
            <input
              id="filter-name"
              type="text"
              value={filters.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Summit, Jazz, Expo..."
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] pl-9 pr-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-venue"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue}
            onChange={(e) => updateField('venue', e.target.value)}
            placeholder="Grand Hall, Arena..."
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Category
          </label>
          <input
            id="filter-category"
            type="text"
            value={filters.category}
            onChange={(e) => updateField('category', e.target.value)}
            placeholder="conference, music..."
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="filter-min-price"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
            >
              Min Price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice}
              onChange={(e) => updateField('minPrice', e.target.value)}
              placeholder="0"
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>
          <div>
            <label
              htmlFor="filter-max-price"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
            >
              Max Price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              placeholder="500"
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
        <div>
          <label
            htmlFor="filter-start-date"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Start Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.startDate}
            onChange={(e) => updateField('startDate', e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        <div>
          <label
            htmlFor="filter-end-date"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            End Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.endDate}
            onChange={(e) => updateField('endDate', e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20"
          />
        </div>

        <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-2.5">
          {hasFilters && (
            <Button
              type="button"
              variant="secondary"
              onClick={onClear}
              className="px-4 py-2.5 text-xs"
            >
              Clear
            </Button>
          )}
          <Button
            type="submit"
            isLoading={isLoading}
            loadingLabel="Filtering..."
            showArrow
            className="px-5 py-2.5 text-xs"
          >
            Apply Filters
          </Button>
        </div>
      </div>

      {(errors.dateRange || errors.priceRange) && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 space-y-1"
        >
          {errors.priceRange && <p>{errors.priceRange}</p>}
          {errors.dateRange && <p>{errors.dateRange}</p>}
        </div>
      )}

      {categories.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-subtle)] mr-1">
            Quick Categories:
          </span>
          {categories.map((cat) => {
            const isSelected =
              filters.category.trim().toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onQuickCategory(cat)}
                className={`rounded-full border px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}
