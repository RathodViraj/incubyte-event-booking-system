import type {
  Booking,
  BookingResponseData,
  BookingsListResponseData,
  DownloadableTicket,
  TicketResponseData,
} from '../types/api';
import { apiRequest } from './client';

export const bookingsApi = {
  async bookTickets(
    eventId: string,
    tickets: number,
    ticketClassId?: string
  ): Promise<Booking> {
    const data = await apiRequest<BookingResponseData>(
      `/events/${eventId}/book`,
      {
        method: 'POST',
        body: ticketClassId ? { tickets, ticketClassId } : { tickets },
      }
    );
    return data.booking;
  },

  async getMyBookings(signal?: AbortSignal): Promise<Booking[]> {
    const data = await apiRequest<BookingsListResponseData>('/bookings/me', {
      method: 'GET',
      signal,
    });
    return data.bookings;
  },

  async cancelBooking(bookingId: string): Promise<Booking> {
    const data = await apiRequest<BookingResponseData>(
      `/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      }
    );
    return data.booking;
  },

  async getBookingTicket(bookingId: string): Promise<DownloadableTicket> {
    const data = await apiRequest<TicketResponseData>(
      `/bookings/${bookingId}/ticket`,
      {
        method: 'GET',
      }
    );
    return data.ticket;
  },
};
