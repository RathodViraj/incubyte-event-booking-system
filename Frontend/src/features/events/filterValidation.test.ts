import { describe, expect, it } from 'vitest';
import {
  EMPTY_EVENT_FILTERS,
  hasActiveEventFilters,
  validateEventFilters,
} from './filterValidation';

describe('event filterValidation', () => {
  it('accepts empty filters', () => {
    expect(validateEventFilters(EMPTY_EVENT_FILTERS)).toEqual({});
    expect(hasActiveEventFilters(EMPTY_EVENT_FILTERS)).toBe(false);
  });

  it('rejects negative prices and minPrice > maxPrice', () => {
    expect(
      validateEventFilters({
        ...EMPTY_EVENT_FILTERS,
        minPrice: '-5',
      })
    ).toMatchObject({
      priceRange: 'Minimum price cannot be negative',
    });

    expect(
      validateEventFilters({
        ...EMPTY_EVENT_FILTERS,
        minPrice: '100',
        maxPrice: '50',
      })
    ).toMatchObject({
      priceRange: 'Minimum price cannot exceed maximum price',
    });
  });

  it('rejects startDate after endDate', () => {
    expect(
      validateEventFilters({
        ...EMPTY_EVENT_FILTERS,
        startDate: '2027-06-15',
        endDate: '2027-06-01',
      })
    ).toMatchObject({
      dateRange: 'Start date cannot be after end date',
    });
  });

  it('detects active filters when any field has non-whitespace input', () => {
    expect(
      hasActiveEventFilters({
        ...EMPTY_EVENT_FILTERS,
        venue: '  Arena ',
      })
    ).toBe(true);
  });
});
