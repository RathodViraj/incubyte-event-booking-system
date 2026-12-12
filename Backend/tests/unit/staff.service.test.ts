import { ERRORS } from '../../src/errors';
import { IPasswordHasher } from '../../src/modules/auth/password.hasher';
import { IStaffRepository } from '../../src/modules/staff/staff.repository';
import { StaffService } from '../../src/modules/staff/staff.service';
import {
  StaffAccountWithEvents,
  StaffAssignedEventSummary,
} from '../../src/modules/staff/staff.types';
import { IUserRepository } from '../../src/modules/users/user.repository';

describe('StaffService (unit)', () => {
  let mockStaffRepository: jest.Mocked<IStaffRepository>;
  let mockUserRepository: jest.Mocked<IUserRepository>;
  let mockPasswordHasher: jest.Mocked<IPasswordHasher>;
  let staffService: StaffService;

  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const staffId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const eventId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const now = new Date('2026-12-12T10:00:00.000Z');

  const sampleAssignedEvent: StaffAssignedEventSummary = {
    id: eventId,
    eventCode: 'EVT-101',
    name: 'Tech Gala',
    venue: 'Main Hall',
    category: 'conference',
    eventStart: new Date('2027-03-01T18:00:00.000Z'),
    availableSeats: 90,
    totalCapacity: 100,
    bookedTickets: 10,
    confirmedBookingsCount: 4,
    checkedInBookingsCount: 1,
    confirmedTicketsCount: 10,
    checkedInTicketsCount: 2,
  };

  const sampleStaffAccount: StaffAccountWithEvents = {
    id: staffId,
    name: 'Gate Staff One',
    email: 'staff1@example.com',
    role: 'event_staff',
    createdAt: now,
    updatedAt: now,
    assignedEvents: [sampleAssignedEvent],
  };

  beforeEach(() => {
    mockStaffRepository = {
      createStaffAccount: jest.fn(),
      findAllStaff: jest.fn(),
      findStaffById: jest.fn(),
      updateStaffAccount: jest.fn(),
      setStaffEventAssignments: jest.fn(),
      assignStaffToEvent: jest.fn(),
      unassignStaffFromEvent: jest.fn(),
      deleteStaffAccount: jest.fn(),
      findAssignedEventsForStaff: jest.fn(),
      findAssignedEventById: jest.fn(),
      isStaffAssignedToEvent: jest.fn(),
      findBookingForVerification: jest.fn(),
      findTicketForVerification: jest.fn(),
      checkInBookingAtomic: jest.fn(),
      checkInIndividualTicketAtomic: jest.fn(),
    };
    mockUserRepository = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
    };
    mockPasswordHasher = {
      hash: jest.fn(),
      compare: jest.fn(),
    };

    staffService = new StaffService(
      mockStaffRepository,
      mockUserRepository,
      mockPasswordHasher
    );
  });

  it('creates an event_staff account with normalized email, hashed password, and unique eventIds', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockPasswordHasher.hash.mockResolvedValue('hashed-staff-pw');
    mockStaffRepository.createStaffAccount.mockResolvedValue(
      sampleStaffAccount
    );

    const created = await staffService.createStaffAccount(
      {
        name: '  Gate Staff One  ',
        email: '  STAFF1@Example.com ',
        password: 'Password123!',
        eventIds: [eventId, eventId],
      },
      adminId
    );

    expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
      'staff1@example.com'
    );
    expect(mockPasswordHasher.hash).toHaveBeenCalledWith('Password123!');
    expect(mockStaffRepository.createStaffAccount).toHaveBeenCalledWith({
      name: 'Gate Staff One',
      email: 'staff1@example.com',
      passwordHash: 'hashed-staff-pw',
      assignedBy: adminId,
      eventIds: [eventId],
    });
    expect(created).toEqual(sampleStaffAccount);
  });

  it('rejects duplicate email when creating an event_staff account', async () => {
    mockUserRepository.findByEmail.mockResolvedValue({
      id: 'existing-id',
      name: 'Existing',
      email: 'staff1@example.com',
      passwordHash: 'hash',
      role: 'user',
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      staffService.createStaffAccount(
        {
          name: 'Gate Staff One',
          email: 'staff1@example.com',
          password: 'Password123!',
        },
        adminId
      )
    ).rejects.toBe(ERRORS.EMAIL_ALREADY_EXISTS);

    expect(mockPasswordHasher.hash).not.toHaveBeenCalled();
    expect(mockStaffRepository.createStaffAccount).not.toHaveBeenCalled();
  });

  it('retrieves staff account or throws STAFF_NOT_FOUND', async () => {
    mockStaffRepository.findStaffById.mockResolvedValueOnce(null);
    await expect(staffService.getStaffAccount(staffId)).rejects.toBe(
      ERRORS.STAFF_NOT_FOUND
    );

    mockStaffRepository.findStaffById.mockResolvedValueOnce(sampleStaffAccount);
    const found = await staffService.getStaffAccount(staffId);
    expect(found).toEqual(sampleStaffAccount);
  });

  it('updates staff name, optional password, and deduplicated eventIds', async () => {
    mockPasswordHasher.hash.mockResolvedValue('new-hash');
    mockStaffRepository.updateStaffAccount.mockResolvedValue({
      ...sampleStaffAccount,
      name: 'Updated Name',
    });

    const updated = await staffService.updateStaffAccount(
      staffId,
      {
        name: '  Updated Name  ',
        password: 'NewPassword123!',
        eventIds: [eventId, eventId],
      },
      adminId
    );

    expect(mockPasswordHasher.hash).toHaveBeenCalledWith('NewPassword123!');
    expect(mockStaffRepository.updateStaffAccount).toHaveBeenCalledWith(
      staffId,
      {
        name: 'Updated Name',
        passwordHash: 'new-hash',
        eventIds: [eventId],
        assignedBy: adminId,
      }
    );
    expect(updated.name).toBe('Updated Name');
  });

  it('returns only assigned events for the logged-in event staff member', async () => {
    mockStaffRepository.findAssignedEventsForStaff.mockResolvedValue([
      sampleAssignedEvent,
    ]);

    const events = await staffService.getAssignedEvents(staffId);
    expect(mockStaffRepository.findAssignedEventsForStaff).toHaveBeenCalledWith(
      staffId
    );
    expect(events).toEqual([sampleAssignedEvent]);
  });

  it('throws STAFF_NOT_ASSIGNED_TO_EVENT when staff fetches an unassigned event', async () => {
    mockStaffRepository.findAssignedEventById.mockResolvedValue(null);

    await expect(
      staffService.getAssignedEventById(staffId, eventId)
    ).rejects.toBe(ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT);
  });
});
