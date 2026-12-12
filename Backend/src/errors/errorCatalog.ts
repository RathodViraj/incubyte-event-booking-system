import { RequestError, isRequestError } from './requestError';

/**
 * Central catalog of custom application errors grouped by domain:
 * 1xxxx - Common / General errors
 * 2xxxx - Authentication & Authorization errors
 * 3xxxx - User domain errors
 * 4xxxx - Event management errors
 * 5xxxx - Booking & Cancellation errors
 */
export const ERRORS = {
  // Common (1xxxx)
  DATABASE_ERROR: new RequestError('Database operation failed', 10001, 500),
  INVALID_REQUEST_BODY: new RequestError('Invalid request body', 10002, 400),
  INVALID_QUERY_PARAMETER: new RequestError(
    'Invalid query parameters',
    10003,
    400
  ),
  UNHANDLED_ERROR: new RequestError('An unexpected error occurred', 10004, 500),
  INTERNAL_SERVER_ERROR: new RequestError('Internal server error', 10005, 500),
  ROUTE_NOT_FOUND: new RequestError('Route not found', 10006, 404),
  INVALID_PARAMS: new RequestError('Invalid parameters', 10007, 400),
  VALIDATION_ERROR: new RequestError('Validation failed', 10008, 422),
  RESOURCE_NOT_FOUND: new RequestError('Resource not found', 10009, 404),
  DUPLICATE_RESOURCE: new RequestError('Resource already exists', 10010, 409),

  // Authentication & Authorization (2xxxx)
  NO_TOKEN_PROVIDED: new RequestError(
    'No authentication token provided',
    20001,
    401
  ),
  INVALID_AUTH_TOKEN: new RequestError(
    'Invalid authentication token',
    20002,
    401
  ),
  TOKEN_EXPIRED: new RequestError(
    'Authentication token has expired',
    20003,
    401
  ),
  UNAUTHORIZED: new RequestError('Unauthorized access', 20005, 401),
  FORBIDDEN: new RequestError('Access forbidden', 20006, 403),
  ADMIN_ONLY_ROUTE: new RequestError('Admin access required', 20007, 403),
  JWT_SECRET_NOT_CONFIGURED: new RequestError(
    'JWT configuration error',
    20008,
    500
  ),
  INSUFFICIENT_PERMISSIONS: new RequestError(
    'Insufficient permissions',
    20009,
    403
  ),
  INVALID_CREDENTIALS: new RequestError(
    'Invalid email or password',
    20010,
    401
  ),
  STAFF_ONLY_ROUTE: new RequestError('Event staff access required', 20011, 403),
  TOKEN_REVOKED: new RequestError(
    'Authentication token has been revoked',
    20012,
    401
  ),
  INVALID_REFRESH_TOKEN: new RequestError(
    'Invalid or expired refresh token',
    20013,
    401
  ),

  // User (3xxxx)
  USER_NOT_FOUND: new RequestError('User not found', 30001, 404),
  EMAIL_ALREADY_EXISTS: new RequestError(
    'An account with this email already exists',
    30002,
    409
  ),
  STAFF_NOT_FOUND: new RequestError(
    'Event staff account not found',
    30003,
    404
  ),
  USER_NOT_STAFF: new RequestError(
    'User account does not have event_staff role',
    30004,
    400
  ),
  STAFF_ALREADY_ASSIGNED: new RequestError(
    'Staff member is already assigned to this event',
    30005,
    409
  ),
  STAFF_NOT_ASSIGNED_TO_EVENT: new RequestError(
    'Event staff member is not assigned to this event',
    30006,
    403
  ),
  RECIPIENT_NOT_FOUND: new RequestError(
    'Recipient account not found',
    30007,
    404
  ),
  INVALID_RECIPIENT_ROLE: new RequestError(
    'Tickets can only be shared with registered standard user accounts',
    30008,
    400
  ),

  // Event (4xxxx)
  EVENT_NOT_FOUND: new RequestError('Event not found', 40001, 404),
  EVENT_CODE_ALREADY_EXISTS: new RequestError(
    'An event with this event code already exists',
    40002,
    409
  ),
  EVENT_HAS_BOOKINGS: new RequestError(
    'Cannot delete event with existing bookings',
    40003,
    409
  ),
  EVENT_ALREADY_STARTED: new RequestError(
    'Event has already started or passed',
    40004,
    400
  ),
  EVENT_SOLD_OUT: new RequestError('Event is sold out', 40005, 409),
  INVALID_EVENT_DATE: new RequestError(
    'Invalid event date or time',
    40006,
    400
  ),
  TICKET_CLASS_NOT_FOUND: new RequestError(
    'Ticket class not found for this event',
    40007,
    404
  ),
  TICKET_CLASS_HAS_BOOKINGS: new RequestError(
    'Cannot remove a ticket class with existing bookings',
    40008,
    409
  ),
  INVALID_IMAGE_TYPE: new RequestError(
    'Only JPEG, PNG, and WebP images are allowed',
    40009,
    422
  ),
  IMAGE_FILE_TOO_LARGE: new RequestError(
    'Image file size must not exceed 10 MB',
    40010,
    413
  ),
  MAX_EVENT_IMAGES_EXCEEDED: new RequestError(
    'An event can have at most 3 images',
    40011,
    409
  ),
  EVENT_IMAGE_NOT_FOUND: new RequestError('Event image not found', 40012, 404),
  IMAGE_FILE_REQUIRED: new RequestError(
    'At least one image file is required',
    40013,
    422
  ),
  EVENT_ALREADY_HYPED: new RequestError(
    'You have already hyped this event',
    40014,
    409
  ),

  // Booking (5xxxx)
  BOOKING_NOT_FOUND: new RequestError('Booking not found', 50001, 404),
  INSUFFICIENT_SEATS: new RequestError(
    'Requested tickets exceed available seats',
    50002,
    409
  ),
  INVALID_TICKET_COUNT: new RequestError(
    'Ticket count must be a positive whole number',
    50003,
    400
  ),
  BOOKING_ALREADY_CANCELLED: new RequestError(
    'Booking has already been cancelled',
    50004,
    409
  ),
  CANCELLATION_WINDOW_CLOSED: new RequestError(
    'Booking cannot be cancelled after the event has started',
    50005,
    400
  ),
  BOOKING_OWNERSHIP_REQUIRED: new RequestError(
    'Only the booking owner can perform this action',
    50006,
    403
  ),
  TICKET_CLASS_REQUIRED: new RequestError(
    'Please select a ticket class for this event',
    50007,
    400
  ),
  TICKET_UNAVAILABLE_FOR_CANCELLED_BOOKING: new RequestError(
    'Ticket cannot be downloaded for a cancelled booking',
    50008,
    409
  ),
  INVALID_QR_CODE: new RequestError(
    'Invalid or tampered ticket QR code',
    50009,
    400
  ),
  BOOKING_ALREADY_CHECKED_IN: new RequestError(
    'Ticket has already been checked in',
    50010,
    409
  ),
  CHECK_IN_CANCELLED_BOOKING: new RequestError(
    'Cancelled booking cannot be checked in',
    50011,
    409
  ),
  CANNOT_CANCEL_CHECKED_IN_BOOKING: new RequestError(
    'Checked-in booking cannot be cancelled',
    50012,
    409
  ),
  TICKET_NOT_FOUND: new RequestError('Ticket not found', 50013, 404),
  TICKET_OWNERSHIP_REQUIRED: new RequestError(
    'You do not currently own one or more selected tickets',
    50014,
    403
  ),
  SELF_SHARE_NOT_ALLOWED: new RequestError(
    'You cannot share tickets with your own account',
    50015,
    400
  ),
  TICKET_INELIGIBLE_FOR_SPLIT: new RequestError(
    'Cancelled, checked-in, or started-event tickets cannot be shared',
    50016,
    409
  ),
  INVALID_SPLIT_SELECTION: new RequestError(
    'Select at least one valid ticket to share',
    50017,
    400
  ),
  QR_CODE_INVALIDATED: new RequestError(
    'This ticket QR code is no longer valid because ownership changed or tickets were split',
    50018,
    409
  ),
  CANNOT_CANCEL_SPLIT_BOOKING: new RequestError(
    'Bookings with transferred tickets cannot be cancelled',
    50019,
    409
  ),
} as const;

export function handleUnknownError(error: unknown): RequestError {
  if (isRequestError(error)) {
    return error;
  }

  console.error('Unknown error:', error);
  return ERRORS.UNHANDLED_ERROR;
}
