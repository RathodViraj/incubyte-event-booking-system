import type { EventSearchFilters, EventsListResponseData } from '../types/api';
import { apiRequest } from './client';

export const DEFAULT_EVENTS_PAGE = 1;
export const DEFAULT_EVENTS_LIMIT = 10;

export interface EventsPaginationOptions {
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}

export function buildEventSearchParams(
  filters: Partial<EventSearchFilters>
): URLSearchParams {
  const params = new URLSearchParams();
  const entries: Array<[keyof EventSearchFilters, string | undefined]> = [
    ['name', filters.name],
    ['venue', filters.venue],
    ['category', filters.category],
    ['startDate', filters.startDate],
    ['endDate', filters.endDate],
    ['minPrice', filters.minPrice],
    ['maxPrice', filters.maxPrice],
  ];

  for (const [key, rawValue] of entries) {
    const trimmed = rawValue?.trim();
    if (trimmed) {
      params.set(key, trimmed);
    }
  }

  return params;
}

function appendPaginationParams(
  params: URLSearchParams,
  options?: EventsPaginationOptions
): void {
  const page = options?.page ?? DEFAULT_EVENTS_PAGE;
  const limit = options?.limit ?? DEFAULT_EVENTS_LIMIT;
  params.set('page', String(page));
  params.set('limit', String(limit));
}

export const eventsApi = {
  listUpcoming(
    options: EventsPaginationOptions = {}
  ): Promise<EventsListResponseData> {
    const params = new URLSearchParams();
    appendPaginationParams(params, options);

    return apiRequest<EventsListResponseData>(`/events?${params.toString()}`, {
      method: 'GET',
      signal: options.signal,
    });
  },

  search(
    filters: Partial<EventSearchFilters>,
    options: EventsPaginationOptions = {}
  ): Promise<EventsListResponseData> {
    const params = buildEventSearchParams(filters);
    if (!params.toString()) {
      return eventsApi.listUpcoming(options);
    }

    appendPaginationParams(params, options);
    return apiRequest<EventsListResponseData>(
      `/events/search?${params.toString()}`,
      {
        method: 'GET',
        signal: options.signal,
      }
    );
  },
};
