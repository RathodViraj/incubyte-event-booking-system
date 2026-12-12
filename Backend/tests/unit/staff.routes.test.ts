import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { ERRORS } from '../../src/errors';
import { IPasswordHasher } from '../../src/modules/auth/password.hasher';
import { TicketQrService } from '../../src/modules/bookings/ticketQr.service';
import { TicketCheckInService } from '../../src/modules/staff/checkIn.service';
import { StaffController } from '../../src/modules/staff/staff.controller';
import { IStaffRepository } from '../../src/modules/staff/staff.repository';
import { StaffService } from '../../src/modules/staff/staff.service';
import { IUserRepository } from '../../src/modules/users/user.repository';

describe('Staff routes authorization & validation (unit)', () => {
  const testSecret = 'unit-test-jwt-secret-at-least-32-chars';
  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const staffId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const userId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const eventId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  let userToken: string;
  let adminToken: string;
  let staffToken: string;
  let mockStaffRepository: jest.Mocked<IStaffRepository>;
  let mockUserRepository: jest.Mocked<IUserRepository>;
  let mockPasswordHasher: jest.Mocked<IPasswordHasher>;

  function buildTestApp() {
    const staffService = new StaffService(
      mockStaffRepository,
      mockUserRepository,
      mockPasswordHasher
    );
    const checkInService = new TicketCheckInService(
      mockStaffRepository,
      new TicketQrService(() => testSecret)
    );
    const staffController = new StaffController(staffService, checkInService);
    return createApp({ staffController });
  }

  beforeEach(() => {
    process.env.JWT_SECRET = testSecret;
    userToken = jwt.sign(
      { sub: userId, email: 'user@example.com', role: 'user' },
      testSecret,
      { expiresIn: '1h' }
    );
    adminToken = jwt.sign(
      { sub: adminId, email: 'admin@example.com', role: 'admin' },
      testSecret,
      { expiresIn: '1h' }
    );
    staffToken = jwt.sign(
      { sub: staffId, email: 'staff@example.com', role: 'event_staff' },
      testSecret,
      { expiresIn: '1h' }
    );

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
  });

  it('prevents event_staff from accessing admin staff management routes, event management, and booking routes', async () => {
    const app = buildTestApp();

    const listStaffRes = await request(app)
      .get('/api/staff')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(listStaffRes.status).toBe(403);
    expect(listStaffRes.body.error.code).toBe(
      ERRORS.ADMIN_ONLY_ROUTE.errorCode
    );

    const createEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({});
    expect(createEventRes.status).toBe(403);
    expect(createEventRes.body.error.code).toBe(
      ERRORS.ADMIN_ONLY_ROUTE.errorCode
    );

    const browseEventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(browseEventsRes.status).toBe(403);
    expect(browseEventsRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ tickets: 1 });
    expect(bookRes.status).toBe(403);
    expect(bookRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);

    const myBookingsRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(myBookingsRes.status).toBe(403);
    expect(myBookingsRes.body.error.code).toBe(ERRORS.FORBIDDEN.errorCode);
  });

  it('prevents standard users and admins from calling staff-only check-in and assigned-events routes', async () => {
    const app = buildTestApp();

    for (const token of [userToken, adminToken]) {
      const assignedRes = await request(app)
        .get('/api/staff/events')
        .set('Authorization', `Bearer ${token}`);
      expect(assignedRes.status).toBe(403);
      expect(assignedRes.body.error.code).toBe(
        ERRORS.STAFF_ONLY_ROUTE.errorCode
      );

      const verifyRes = await request(app)
        .post('/api/staff/tickets/verify')
        .set('Authorization', `Bearer ${token}`)
        .send({ qrData: '{}' });
      expect(verifyRes.status).toBe(403);
      expect(verifyRes.body.error.code).toBe(ERRORS.STAFF_ONLY_ROUTE.errorCode);
    }
  });

  it('allows admin to list staff and event_staff to list assigned events', async () => {
    const app = buildTestApp();
    mockStaffRepository.findAllStaff.mockResolvedValue([]);
    mockStaffRepository.findAssignedEventsForStaff.mockResolvedValue([]);

    const adminRes = await request(app)
      .get('/api/staff')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.staff).toEqual([]);

    const staffRes = await request(app)
      .get('/api/staff/events')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.data.events).toEqual([]);
  });
});
