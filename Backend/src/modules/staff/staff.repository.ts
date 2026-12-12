import { Prisma, PrismaClient } from '@prisma/client';
import defaultPrisma from '../../config/database';
import { ERRORS } from '../../errors';
import { BookingStatus, CheckInStatus } from '../bookings/booking.types';
import { DEFAULT_CURRENCY } from '../pricing/pricing.service';
import { UserRole } from '../users/user.types';
import {
  CheckInBookingAtomicInput,
  CheckInIndividualTicketAtomicInput,
  CreateStaffRepositoryInput,
  StaffAccountWithEvents,
  StaffAssignedEventSummary,
  UpdateStaffRepositoryInput,
  VerifiedTicketBookingDetails,
} from './staff.types';

export interface IStaffRepository {
  createStaffAccount(
    input: CreateStaffRepositoryInput
  ): Promise<StaffAccountWithEvents>;
  findAllStaff(): Promise<StaffAccountWithEvents[]>;
  findStaffById(staffId: string): Promise<StaffAccountWithEvents | null>;
  updateStaffAccount(
    staffId: string,
    input: UpdateStaffRepositoryInput
  ): Promise<StaffAccountWithEvents>;
  setStaffEventAssignments(
    staffId: string,
    eventIds: string[],
    assignedBy: string
  ): Promise<StaffAccountWithEvents>;
  assignStaffToEvent(
    staffId: string,
    eventId: string,
    assignedBy: string
  ): Promise<StaffAccountWithEvents>;
  unassignStaffFromEvent(
    staffId: string,
    eventId: string
  ): Promise<StaffAccountWithEvents>;
  deleteStaffAccount(staffId: string): Promise<void>;
  findAssignedEventsForStaff(
    staffId: string
  ): Promise<StaffAssignedEventSummary[]>;
  findAssignedEventById(
    staffId: string,
    eventId: string
  ): Promise<StaffAssignedEventSummary | null>;
  isStaffAssignedToEvent(staffId: string, eventId: string): Promise<boolean>;
  findBookingForVerification(
    bookingId: string
  ): Promise<VerifiedTicketBookingDetails | null>;
  findTicketForVerification(
    ticketId: string
  ): Promise<VerifiedTicketBookingDetails | null>;
  checkInBookingAtomic(
    input: CheckInBookingAtomicInput
  ): Promise<VerifiedTicketBookingDetails>;
  checkInIndividualTicketAtomic(
    input: CheckInIndividualTicketAtomicInput
  ): Promise<VerifiedTicketBookingDetails>;
}

interface StaffEventRow {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventStart: Date;
  availableSeats: number;
  bookings: Array<{
    tickets: number;
    status: string;
    checkInStatus: string;
  }>;
  tickets: Array<{
    status: string;
    checkInStatus: string;
  }>;
}

interface LockedBookingForCheckIn {
  id: string;
  event_id: string;
  status: string;
  check_in_status: string;
}

interface LockedIndividualTicketForCheckIn {
  id: string;
  booking_id: string;
  event_id: string;
  qr_version: number;
  status: string;
  check_in_status: string;
}

function buildAssignedEventSummary(
  event: StaffEventRow
): StaffAssignedEventSummary {
  let bookedTickets = 0;
  let confirmedBookingsCount = 0;
  let checkedInBookingsCount = 0;
  let confirmedTicketsCount = 0;
  let checkedInTicketsCount = 0;

  for (const booking of event.bookings) {
    if (booking.status === 'confirmed') {
      bookedTickets += booking.tickets;
      confirmedBookingsCount += 1;
      confirmedTicketsCount += booking.tickets;
      if (booking.checkInStatus === 'checked_in') {
        checkedInBookingsCount += 1;
        if (event.tickets.length === 0) {
          checkedInTicketsCount += booking.tickets;
        }
      }
    }
  }

  if (event.tickets.length > 0) {
    for (const ticket of event.tickets) {
      if (
        ticket.status === 'confirmed' &&
        ticket.checkInStatus === 'checked_in'
      ) {
        checkedInTicketsCount += 1;
      }
    }
  }

  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventStart: event.eventStart,
    availableSeats: event.availableSeats,
    totalCapacity: event.availableSeats + bookedTickets,
    bookedTickets,
    confirmedBookingsCount,
    checkedInBookingsCount,
    confirmedTicketsCount,
    checkedInTicketsCount,
  };
}

function mapVerifiedBooking(record: {
  id: string;
  eventId: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  totalPrice: Prisma.Decimal | number | string;
  status: string;
  checkInStatus: string;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  bookedAt: Date;
  event: {
    eventCode: string;
    name: string;
    venue: string;
    eventStart: Date;
  };
  user: {
    name: string;
    email: string;
  };
  individualTickets?: Array<{
    originalOwnerId: string;
    currentOwnerId: string;
  }>;
}): VerifiedTicketBookingDetails {
  const isSplit =
    record.individualTickets?.some(
      (t) => t.currentOwnerId !== t.originalOwnerId
    ) ?? false;

  return {
    bookingId: record.id,
    isSplit,
    eventId: record.eventId,
    eventCode: record.event.eventCode,
    eventName: record.event.name,
    venue: record.event.venue,
    eventStart: record.event.eventStart,
    attendeeName: record.user.name,
    attendeeEmail: record.user.email,
    ticketClassId: record.ticketClassId,
    ticketClassName: record.ticketClassName,
    tickets: record.tickets,
    totalPrice: Number(record.totalPrice),
    currency: DEFAULT_CURRENCY,
    status: record.status as BookingStatus,
    checkInStatus: record.checkInStatus as CheckInStatus,
    checkedInAt: record.checkedInAt,
    checkedInBy: record.checkedInBy,
    bookedAt: record.bookedAt,
  };
}

function mapVerifiedIndividualTicket(record: {
  id: string;
  bookingId: string;
  eventId: string;
  seatNumber: number;
  qrVersion: number;
  status: string;
  checkInStatus: string;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  booking: {
    ticketClassId: string | null;
    ticketClassName: string;
    unitPrice: Prisma.Decimal | number | string;
    bookedAt: Date;
    status: string;
  };
  event: {
    eventCode: string;
    name: string;
    venue: string;
    eventStart: Date;
  };
  currentOwner: {
    name: string;
    email: string;
  };
}): VerifiedTicketBookingDetails {
  const effectiveStatus = (
    record.booking.status === 'cancelled' ? 'cancelled' : record.status
  ) as BookingStatus;

  return {
    bookingId: record.bookingId,
    ticketId: record.id,
    seatNumber: record.seatNumber,
    qrVersion: record.qrVersion,
    isSplit: true,
    eventId: record.eventId,
    eventCode: record.event.eventCode,
    eventName: record.event.name,
    venue: record.event.venue,
    eventStart: record.event.eventStart,
    attendeeName: record.currentOwner.name,
    attendeeEmail: record.currentOwner.email,
    ticketClassId: record.booking.ticketClassId,
    ticketClassName: record.booking.ticketClassName,
    tickets: 1,
    totalPrice: Number(record.booking.unitPrice),
    currency: DEFAULT_CURRENCY,
    status: effectiveStatus,
    checkInStatus: record.checkInStatus as CheckInStatus,
    checkedInAt: record.checkedInAt,
    checkedInBy: record.checkedInBy,
    bookedAt: record.booking.bookedAt,
  };
}

const STAFF_WITH_EVENTS_INCLUDE = {
  staffAssignments: {
    include: {
      event: {
        include: {
          bookings: {
            select: {
              tickets: true,
              status: true,
              checkInStatus: true,
            },
          },
          tickets: {
            select: {
              status: true,
              checkInStatus: true,
            },
          },
        },
      },
    },
    orderBy: {
      event: {
        eventStart: 'asc' as const,
      },
    },
  },
} as const;

export class PrismaStaffRepository implements IStaffRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  private mapStaffRecord(record: {
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: Date;
    updatedAt: Date;
    staffAssignments: Array<{ event: StaffEventRow }>;
  }): StaffAccountWithEvents {
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role as UserRole,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      assignedEvents: record.staffAssignments.map((assignment) =>
        buildAssignedEventSummary(assignment.event)
      ),
    };
  }

  private async verifyEventsExist(
    tx: Prisma.TransactionClient,
    eventIds: string[]
  ): Promise<void> {
    if (eventIds.length === 0) {
      return;
    }

    const found = await tx.event.findMany({
      where: { id: { in: eventIds } },
      select: { id: true },
    });

    if (found.length !== eventIds.length) {
      throw ERRORS.EVENT_NOT_FOUND;
    }
  }

  async createStaffAccount(
    input: CreateStaffRepositoryInput
  ): Promise<StaffAccountWithEvents> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.verifyEventsExist(tx, input.eventIds);

        const created = await tx.user.create({
          data: {
            name: input.name,
            email: input.email,
            passwordHash: input.passwordHash,
            role: 'event_staff',
          },
        });

        if (input.eventIds.length > 0) {
          await tx.eventStaffAssignment.createMany({
            data: input.eventIds.map((eventId) => ({
              staffId: created.id,
              eventId,
              assignedBy: input.assignedBy,
            })),
          });
        }

        const loaded = await tx.user.findUniqueOrThrow({
          where: { id: created.id },
          include: STAFF_WITH_EVENTS_INCLUDE,
        });

        return this.mapStaffRecord(loaded);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw ERRORS.EMAIL_ALREADY_EXISTS;
      }
      throw error;
    }
  }

  async findAllStaff(): Promise<StaffAccountWithEvents[]> {
    const records = await this.prisma.user.findMany({
      where: { role: 'event_staff' },
      include: STAFF_WITH_EVENTS_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
    });

    return records.map((record) => this.mapStaffRecord(record));
  }

  async findStaffById(staffId: string): Promise<StaffAccountWithEvents | null> {
    const record = await this.prisma.user.findFirst({
      where: { id: staffId, role: 'event_staff' },
      include: STAFF_WITH_EVENTS_INCLUDE,
    });

    return record ? this.mapStaffRecord(record) : null;
  }

  async updateStaffAccount(
    staffId: string,
    input: UpdateStaffRepositoryInput
  ): Promise<StaffAccountWithEvents> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: staffId },
        select: { id: true, role: true },
      });

      if (!existing) {
        throw ERRORS.STAFF_NOT_FOUND;
      }
      if (existing.role !== 'event_staff') {
        throw ERRORS.USER_NOT_STAFF;
      }

      if (input.name !== undefined || input.passwordHash !== undefined) {
        await tx.user.update({
          where: { id: staffId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.passwordHash !== undefined
              ? { passwordHash: input.passwordHash }
              : {}),
          },
        });
      }

      if (input.eventIds !== undefined) {
        await this.verifyEventsExist(tx, input.eventIds);
        await tx.eventStaffAssignment.deleteMany({
          where: { staffId },
        });
        if (input.eventIds.length > 0) {
          await tx.eventStaffAssignment.createMany({
            data: input.eventIds.map((eventId) => ({
              staffId,
              eventId,
              assignedBy: input.assignedBy ?? null,
            })),
          });
        }
      }

      const loaded = await tx.user.findUniqueOrThrow({
        where: { id: staffId },
        include: STAFF_WITH_EVENTS_INCLUDE,
      });

      return this.mapStaffRecord(loaded);
    });
  }

  async setStaffEventAssignments(
    staffId: string,
    eventIds: string[],
    assignedBy: string
  ): Promise<StaffAccountWithEvents> {
    return this.updateStaffAccount(staffId, { eventIds, assignedBy });
  }

  async assignStaffToEvent(
    staffId: string,
    eventId: string,
    assignedBy: string
  ): Promise<StaffAccountWithEvents> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingStaff = await tx.user.findUnique({
          where: { id: staffId },
          select: { id: true, role: true },
        });
        if (!existingStaff) {
          throw ERRORS.STAFF_NOT_FOUND;
        }
        if (existingStaff.role !== 'event_staff') {
          throw ERRORS.USER_NOT_STAFF;
        }

        await this.verifyEventsExist(tx, [eventId]);

        await tx.eventStaffAssignment.create({
          data: {
            staffId,
            eventId,
            assignedBy,
          },
        });

        const loaded = await tx.user.findUniqueOrThrow({
          where: { id: staffId },
          include: STAFF_WITH_EVENTS_INCLUDE,
        });

        return this.mapStaffRecord(loaded);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw ERRORS.STAFF_ALREADY_ASSIGNED;
      }
      throw error;
    }
  }

  async unassignStaffFromEvent(
    staffId: string,
    eventId: string
  ): Promise<StaffAccountWithEvents> {
    return this.prisma.$transaction(async (tx) => {
      const existingStaff = await tx.user.findUnique({
        where: { id: staffId },
        select: { id: true, role: true },
      });
      if (!existingStaff) {
        throw ERRORS.STAFF_NOT_FOUND;
      }
      if (existingStaff.role !== 'event_staff') {
        throw ERRORS.USER_NOT_STAFF;
      }

      await tx.eventStaffAssignment.deleteMany({
        where: { staffId, eventId },
      });

      const loaded = await tx.user.findUniqueOrThrow({
        where: { id: staffId },
        include: STAFF_WITH_EVENTS_INCLUDE,
      });

      return this.mapStaffRecord(loaded);
    });
  }

  async deleteStaffAccount(staffId: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { id: staffId },
      select: { id: true, role: true },
    });
    if (!existing) {
      throw ERRORS.STAFF_NOT_FOUND;
    }
    if (existing.role !== 'event_staff') {
      throw ERRORS.USER_NOT_STAFF;
    }

    await this.prisma.user.delete({
      where: { id: staffId },
    });
  }

  async findAssignedEventsForStaff(
    staffId: string
  ): Promise<StaffAssignedEventSummary[]> {
    const assignments = await this.prisma.eventStaffAssignment.findMany({
      where: { staffId },
      include: {
        event: {
          include: {
            bookings: {
              select: {
                tickets: true,
                status: true,
                checkInStatus: true,
              },
            },
            tickets: {
              select: {
                status: true,
                checkInStatus: true,
              },
            },
          },
        },
      },
      orderBy: {
        event: {
          eventStart: 'asc',
        },
      },
    });

    return assignments.map((assignment) =>
      buildAssignedEventSummary(assignment.event)
    );
  }

  async findAssignedEventById(
    staffId: string,
    eventId: string
  ): Promise<StaffAssignedEventSummary | null> {
    const assignment = await this.prisma.eventStaffAssignment.findUnique({
      where: {
        staffId_eventId: {
          staffId,
          eventId,
        },
      },
      include: {
        event: {
          include: {
            bookings: {
              select: {
                tickets: true,
                status: true,
                checkInStatus: true,
              },
            },
            tickets: {
              select: {
                status: true,
                checkInStatus: true,
              },
            },
          },
        },
      },
    });

    return assignment ? buildAssignedEventSummary(assignment.event) : null;
  }

  async isStaffAssignedToEvent(
    staffId: string,
    eventId: string
  ): Promise<boolean> {
    const assignment = await this.prisma.eventStaffAssignment.findUnique({
      where: {
        staffId_eventId: {
          staffId,
          eventId,
        },
      },
      select: { id: true },
    });

    return Boolean(assignment);
  }

  async findBookingForVerification(
    bookingId: string
  ): Promise<VerifiedTicketBookingDetails | null> {
    const record = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        event: {
          select: {
            eventCode: true,
            name: true,
            venue: true,
            eventStart: true,
          },
        },
        user: {
          select: {
            name: true,
            email: true,
          },
        },
        individualTickets: {
          select: {
            originalOwnerId: true,
            currentOwnerId: true,
          },
        },
      },
    });

    return record ? mapVerifiedBooking(record) : null;
  }

  async findTicketForVerification(
    ticketId: string
  ): Promise<VerifiedTicketBookingDetails | null> {
    const record = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        booking: {
          select: {
            ticketClassId: true,
            ticketClassName: true,
            unitPrice: true,
            bookedAt: true,
            status: true,
          },
        },
        event: {
          select: {
            eventCode: true,
            name: true,
            venue: true,
            eventStart: true,
          },
        },
        currentOwner: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    return record ? mapVerifiedIndividualTicket(record) : null;
  }

  async checkInBookingAtomic(
    input: CheckInBookingAtomicInput
  ): Promise<VerifiedTicketBookingDetails> {
    return this.prisma.$transaction(
      async (tx) => {
        const lockedBookings = await tx.$queryRaw<LockedBookingForCheckIn[]>`
          SELECT id, event_id, status, check_in_status
          FROM bookings
          WHERE id = ${input.bookingId}::uuid
          FOR UPDATE
        `;

        const lockedBooking = lockedBookings[0];
        if (!lockedBooking) {
          throw ERRORS.BOOKING_NOT_FOUND;
        }

        if (lockedBooking.event_id !== input.eventId) {
          throw ERRORS.INVALID_QR_CODE;
        }

        const assignment = await tx.eventStaffAssignment.findUnique({
          where: {
            staffId_eventId: {
              staffId: input.staffId,
              eventId: lockedBooking.event_id,
            },
          },
          select: { id: true },
        });

        if (!assignment) {
          throw ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT;
        }

        const bookingTickets = await tx.ticket.findMany({
          where: { bookingId: input.bookingId },
          select: {
            originalOwnerId: true,
            currentOwnerId: true,
            checkInStatus: true,
          },
        });

        if (
          bookingTickets.some((t) => t.currentOwnerId !== t.originalOwnerId)
        ) {
          throw ERRORS.QR_CODE_INVALIDATED;
        }

        if (lockedBooking.status === 'cancelled') {
          throw ERRORS.CHECK_IN_CANCELLED_BOOKING;
        }

        if (
          lockedBooking.check_in_status === 'checked_in' ||
          bookingTickets.some((t) => t.checkInStatus === 'checked_in')
        ) {
          throw ERRORS.BOOKING_ALREADY_CHECKED_IN;
        }

        const transition = await tx.booking.updateMany({
          where: {
            id: input.bookingId,
            status: 'confirmed',
            checkInStatus: 'not_checked_in',
          },
          data: {
            checkInStatus: 'checked_in',
            checkedInAt: input.now,
            checkedInBy: input.staffId,
          },
        });

        if (transition.count !== 1) {
          throw ERRORS.BOOKING_ALREADY_CHECKED_IN;
        }

        await tx.ticket.updateMany({
          where: {
            bookingId: input.bookingId,
            status: 'confirmed',
            checkInStatus: 'not_checked_in',
          },
          data: {
            checkInStatus: 'checked_in',
            checkedInAt: input.now,
            checkedInBy: input.staffId,
          },
        });

        const updated = await tx.booking.findUniqueOrThrow({
          where: { id: input.bookingId },
          include: {
            event: {
              select: {
                eventCode: true,
                name: true,
                venue: true,
                eventStart: true,
              },
            },
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        });

        return mapVerifiedBooking(updated);
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );
  }

  async checkInIndividualTicketAtomic(
    input: CheckInIndividualTicketAtomicInput
  ): Promise<VerifiedTicketBookingDetails> {
    return this.prisma.$transaction(
      async (tx) => {
        const lockedTickets = await tx.$queryRaw<
          LockedIndividualTicketForCheckIn[]
        >`
          SELECT id, booking_id, event_id, qr_version, status, check_in_status
          FROM tickets
          WHERE id = ${input.ticketId}::uuid
          FOR UPDATE
        `;

        const lockedTicket = lockedTickets[0];
        if (!lockedTicket) {
          throw ERRORS.TICKET_NOT_FOUND;
        }

        if (
          lockedTicket.booking_id !== input.bookingId ||
          lockedTicket.event_id !== input.eventId
        ) {
          throw ERRORS.INVALID_QR_CODE;
        }

        const assignment = await tx.eventStaffAssignment.findUnique({
          where: {
            staffId_eventId: {
              staffId: input.staffId,
              eventId: lockedTicket.event_id,
            },
          },
          select: { id: true },
        });

        if (!assignment) {
          throw ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT;
        }

        if (Number(lockedTicket.qr_version) !== input.qrVersion) {
          throw ERRORS.QR_CODE_INVALIDATED;
        }

        if (lockedTicket.status === 'cancelled') {
          throw ERRORS.CHECK_IN_CANCELLED_BOOKING;
        }

        if (lockedTicket.check_in_status === 'checked_in') {
          throw ERRORS.BOOKING_ALREADY_CHECKED_IN;
        }

        const transition = await tx.ticket.updateMany({
          where: {
            id: input.ticketId,
            qrVersion: input.qrVersion,
            status: 'confirmed',
            checkInStatus: 'not_checked_in',
          },
          data: {
            checkInStatus: 'checked_in',
            checkedInAt: input.now,
            checkedInBy: input.staffId,
          },
        });

        if (transition.count !== 1) {
          throw ERRORS.BOOKING_ALREADY_CHECKED_IN;
        }

        const remainingNotCheckedIn = await tx.ticket.count({
          where: {
            bookingId: lockedTicket.booking_id,
            status: 'confirmed',
            checkInStatus: 'not_checked_in',
          },
        });

        if (remainingNotCheckedIn === 0) {
          await tx.booking.updateMany({
            where: {
              id: lockedTicket.booking_id,
              status: 'confirmed',
              checkInStatus: 'not_checked_in',
            },
            data: {
              checkInStatus: 'checked_in',
              checkedInAt: input.now,
              checkedInBy: input.staffId,
            },
          });
        }

        const updated = await tx.ticket.findUniqueOrThrow({
          where: { id: input.ticketId },
          include: {
            booking: {
              select: {
                ticketClassId: true,
                ticketClassName: true,
                unitPrice: true,
                bookedAt: true,
                status: true,
              },
            },
            event: {
              select: {
                eventCode: true,
                name: true,
                venue: true,
                eventStart: true,
              },
            },
            currentOwner: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        });

        return mapVerifiedIndividualTicket(updated);
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );
  }
}
