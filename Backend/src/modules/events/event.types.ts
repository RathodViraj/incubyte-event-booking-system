import { CurrencyCode } from '../pricing/pricing.service';

export const MIN_TICKET_CLASSES_PER_EVENT = 1;
export const MAX_TICKET_CLASSES_PER_EVENT = 10;
export const MAX_DESCRIPTION_LENGTH = 500;

export type EventSortBy = 'date' | 'most_hyped';
export type HypeInterval = '24h' | '3d' | '7d';

const HYPE_INTERVAL_MS: Record<HypeInterval, number> = {
  '24h': 24 * 60 * 60 * 1000,
  '3d': 3 * 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

export function getHypeIntervalCutoff(
  interval: HypeInterval,
  now: Date = new Date()
): Date {
  return new Date(now.getTime() - HYPE_INTERVAL_MS[interval]);
}

export function calculateBookingPercentage(
  bookedTickets: number,
  totalCapacity: number
): number {
  if (totalCapacity <= 0 || bookedTickets <= 0) {
    return 0;
  }
  const percentage = (bookedTickets / totalCapacity) * 100;
  return Math.round(percentage * 100) / 100;
}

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

export interface EventHypeEntity {
  id: string;
  eventId: string;
  userId: string;
  createdAt: Date;
}

export interface HypeEventResult {
  hype: EventHypeEntity;
  hypeCount: number;
  hasHyped: boolean;
}

export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description: string | null;
  eventStart: Date;
  googleMapsUrl: string | null;
  gstRate: number;
  currency: CurrencyCode;
  ticketPrice: number;
  availableSeats: number;
  ticketClasses: TicketClassEntity[];
  hypeCount: number;
  intervalHypeCount?: number;
  hasHyped?: boolean;
  bookedTickets: number;
  totalCapacity: number;
  bookingPercentage: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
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
  description?: string | null;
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

export interface EventQueryOptions {
  sortBy?: EventSortBy;
  hypeInterval?: HypeInterval;
  userId?: string;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: EventSortBy;
  hypeInterval?: HypeInterval;
  userId?: string;
}
