import type { EventItem } from '../../types/api';

export type BookingUrgencyLevel = 'normal' | 'warning' | 'critical';

export interface BookingUrgencyState {
  percentage: number;
  level: BookingUrgencyLevel;
  message: string | null;
  buttonVariant: 'primary' | 'warning' | 'danger';
}

export function resolveEventBookingPercentage(
  event: Pick<
    EventItem,
    'bookingPercentage' | 'bookedTickets' | 'totalCapacity' | 'availableSeats'
  >
): number {
  if (
    typeof event.bookingPercentage === 'number' &&
    Number.isFinite(event.bookingPercentage)
  ) {
    return Math.min(100, Math.max(0, event.bookingPercentage));
  }

  const booked = event.bookedTickets ?? 0;
  const capacity = event.totalCapacity ?? event.availableSeats + booked;
  if (capacity <= 0 || booked <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((booked / capacity) * 100 * 100) / 100);
}

export function getBookingUrgencyState(
  bookingPercentage: number
): BookingUrgencyState {
  const safePercentage = Math.min(100, Math.max(0, bookingPercentage));

  if (safePercentage >= 90) {
    return {
      percentage: safePercentage,
      level: 'critical',
      message: 'Almost sold out! Book now.',
      buttonVariant: 'danger',
    };
  }

  if (safePercentage >= 50) {
    return {
      percentage: safePercentage,
      level: 'warning',
      message: 'Half the tickets are already booked!',
      buttonVariant: 'warning',
    };
  }

  return {
    percentage: safePercentage,
    level: 'normal',
    message: null,
    buttonVariant: 'primary',
  };
}
