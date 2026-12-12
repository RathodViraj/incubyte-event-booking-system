import type {
  CreateEventRequest,
  DeleteEventImageResponseData,
  DeleteEventResponseData,
  EventImage,
  EventImagesResponseData,
  EventItem,
  EventResponseData,
  EventSearchFilters,
  EventSortBy,
  EventsListResponseData,
  HypeEventResponseData,
  HypedEventsListResponseData,
  HypeInterval,
  ReplaceEventImageResponseData,
  UpdateEventRequest,
} from '../types/api';
import { apiRequest } from './client';

export const DEFAULT_EVENTS_PAGE = 1;
export const DEFAULT_EVENTS_LIMIT = 10;

export interface EventsPaginationOptions {
  page?: number;
  limit?: number;
  sortBy?: EventSortBy;
  hypeInterval?: HypeInterval;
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
  if (options?.sortBy === 'most_hyped') {
    params.set('sortBy', 'most_hyped');
  }
  if (options?.hypeInterval) {
    params.set('hypeInterval', options.hypeInterval);
  }
}

function buildEventMultipartBody(
  payload: CreateEventRequest,
  files: File[]
): FormData {
  const formData = new FormData();
  formData.append('eventCode', payload.eventCode);
  formData.append('name', payload.name);
  formData.append('venue', payload.venue);
  formData.append('category', payload.category);
  if (payload.description !== undefined && payload.description !== null) {
    formData.append('description', payload.description);
  }
  formData.append('eventStart', payload.eventStart);

  if (payload.googleMapsUrl) {
    formData.append('googleMapsUrl', payload.googleMapsUrl);
  }
  if (payload.gstRate !== undefined) {
    formData.append('gstRate', String(payload.gstRate));
  }
  if (payload.ticketClasses !== undefined) {
    formData.append('ticketClasses', JSON.stringify(payload.ticketClasses));
  } else {
    if (payload.ticketPrice !== undefined) {
      formData.append('ticketPrice', String(payload.ticketPrice));
    }
    if (payload.availableSeats !== undefined) {
      formData.append('availableSeats', String(payload.availableSeats));
    }
  }

  for (const file of files) {
    formData.append('images', file);
  }
  return formData;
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

  async getEventById(
    eventId: string,
    signal?: AbortSignal
  ): Promise<EventItem> {
    const data = await apiRequest<EventResponseData>(`/events/${eventId}`, {
      method: 'GET',
      signal,
    });
    return data.event;
  },

  hypeEvent(eventId: string): Promise<HypeEventResponseData> {
    return apiRequest<HypeEventResponseData>(`/events/${eventId}/hype`, {
      method: 'POST',
    });
  },

  async getMyHypedEvents(signal?: AbortSignal): Promise<EventItem[]> {
    const data = await apiRequest<HypedEventsListResponseData>(
      '/events/hyped/me',
      {
        method: 'GET',
        signal,
      }
    );
    return data.events;
  },

  async createEvent(
    payload: CreateEventRequest,
    files: File[] = []
  ): Promise<EventItem> {
    const body =
      files.length > 0 ? buildEventMultipartBody(payload, files) : payload;
    const data = await apiRequest<EventResponseData>('/events', {
      method: 'POST',
      body,
    });
    return data.event;
  },

  async updateEvent(
    eventId: string,
    payload: UpdateEventRequest
  ): Promise<EventItem> {
    const data = await apiRequest<EventResponseData>(`/events/${eventId}`, {
      method: 'PUT',
      body: payload,
    });
    return data.event;
  },

  deleteEvent(eventId: string): Promise<DeleteEventResponseData> {
    return apiRequest<DeleteEventResponseData>(`/events/${eventId}`, {
      method: 'DELETE',
    });
  },

  async addSeats(
    eventId: string,
    seats: number,
    ticketClassId?: string
  ): Promise<EventItem> {
    const data = await apiRequest<EventResponseData>(
      `/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: ticketClassId ? { seats, ticketClassId } : { seats },
      }
    );
    return data.event;
  },

  getEventImages(
    eventId: string,
    signal?: AbortSignal
  ): Promise<EventImagesResponseData> {
    return apiRequest<EventImagesResponseData>(`/events/${eventId}/images`, {
      method: 'GET',
      signal,
    });
  },

  getPrimaryEventImage(
    eventId: string,
    signal?: AbortSignal
  ): Promise<{ eventId: string; primaryImage: EventImage | null }> {
    return apiRequest<{ eventId: string; primaryImage: EventImage | null }>(
      `/events/${eventId}/images/primary`,
      {
        method: 'GET',
        signal,
      }
    );
  },

  uploadEventImages(
    eventId: string,
    files: File[]
  ): Promise<EventImagesResponseData> {
    const formData = new FormData();
    for (const file of files) {
      formData.append('images', file);
    }
    return apiRequest<EventImagesResponseData>(`/events/${eventId}/images`, {
      method: 'POST',
      body: formData,
    });
  },

  replaceEventImage(
    eventId: string,
    imageId: string,
    file: File
  ): Promise<ReplaceEventImageResponseData> {
    const formData = new FormData();
    formData.append('image', file);
    return apiRequest<ReplaceEventImageResponseData>(
      `/events/${eventId}/images/${imageId}`,
      {
        method: 'PUT',
        body: formData,
      }
    );
  },

  setPrimaryEventImage(
    eventId: string,
    imageId: string
  ): Promise<EventImagesResponseData> {
    return apiRequest<EventImagesResponseData>(
      `/events/${eventId}/images/${imageId}/primary`,
      {
        method: 'PATCH',
      }
    );
  },

  deleteEventImage(
    eventId: string,
    imageId: string
  ): Promise<DeleteEventImageResponseData> {
    return apiRequest<DeleteEventImageResponseData>(
      `/events/${eventId}/images/${imageId}`,
      {
        method: 'DELETE',
      }
    );
  },
};
