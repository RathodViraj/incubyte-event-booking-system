export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  ticketPrice: number;
  availableSeats: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  ticketPrice: number;
  availableSeats: number;
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventStart?: Date;
  ticketPrice?: number;
  availableSeats?: number;
}

export const DEFAULT_EVENTS_PAGE = 1;
export const DEFAULT_EVENTS_LIMIT = 10;
export const MAX_EVENTS_LIMIT = 50;

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaginatedEventsResult {
  events: EventEntity[];
  pagination: PaginationMeta;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
}
