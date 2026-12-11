import type { EventSearchFilters } from '../../types/api';

export const EMPTY_EVENT_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export interface EventFilterErrors {
  dateRange?: string;
  priceRange?: string;
}

export function hasActiveEventFilters(filters: EventSearchFilters): boolean {
  return Object.values(filters).some((value) => value.trim().length > 0);
}

export function validateEventFilters(
  filters: EventSearchFilters
): EventFilterErrors {
  const errors: EventFilterErrors = {};

  const minRaw = filters.minPrice.trim();
  const maxRaw = filters.maxPrice.trim();
  const minVal = minRaw ? Number(minRaw) : null;
  const maxVal = maxRaw ? Number(maxRaw) : null;

  if (minVal !== null && (!Number.isFinite(minVal) || minVal < 0)) {
    errors.priceRange = 'Minimum price cannot be negative';
  } else if (maxVal !== null && (!Number.isFinite(maxVal) || maxVal < 0)) {
    errors.priceRange = 'Maximum price cannot be negative';
  } else if (minVal !== null && maxVal !== null && minVal > maxVal) {
    errors.priceRange = 'Minimum price cannot exceed maximum price';
  }

  const startRaw = filters.startDate.trim();
  const endRaw = filters.endDate.trim();
  if (startRaw && endRaw) {
    const startMs = Date.parse(startRaw);
    const endMs = Date.parse(endRaw);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && startMs > endMs) {
      errors.dateRange = 'Start date cannot be after end date';
    }
  }

  return errors;
}
