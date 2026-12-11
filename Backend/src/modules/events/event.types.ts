import { CurrencyCode } from '../pricing/pricing.service';

export const MIN_TICKET_CLASSES_PER_EVENT = 1;
export const MAX_TICKET_CLASSES_PER_EVENT = 10;

export interface TicketClassEntity {
  id: string;
  eventId: string;
  name: string;
  price: number;
  availableSeats: number;
  currency: CurrencyCode;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTicketClassInput {
  name: string;
  price: number;
  availableSeats: number;
}

export interface UpdateTicketClassInput {
  id?: string;
  name: string;
  price: number;
  availableSeats: number;
}

export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  googleMapsUrl: string | null;
  gstRate: number;
  currency: CurrencyCode;
  ticketPrice: number;
  availableSeats: number;
  ticketClasses: TicketClassEntity[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  googleMapsUrl?: string | null;
  gstRate?: number;
  ticketPrice?: number;
  availableSeats?: number;
  ticketClasses?: CreateTicketClassInput[];
}

export interface UpdateEventData {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventStart?: Date;
  googleMapsUrl?: string | null;
  gstRate?: number;
  ticketPrice?: number;
  availableSeats?: number;
  ticketClasses?: UpdateTicketClassInput[];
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
