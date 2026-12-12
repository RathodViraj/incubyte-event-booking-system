import { ERRORS } from '../../errors';
import { IPasswordHasher } from '../auth/password.hasher';
import { IUserRepository } from '../users/user.repository';
import { IStaffRepository } from './staff.repository';
import {
  CreateStaffAccountInput,
  StaffAccountWithEvents,
  StaffAssignedEventSummary,
  UpdateStaffAccountInput,
} from './staff.types';

function deduplicateIds(ids?: string[]): string[] {
  if (!ids || ids.length === 0) {
    return [];
  }
  return Array.from(new Set(ids));
}

/**
 * Manages Event Staff accounts, event assignments, and assigned-event queries.
 */
export class StaffService {
  constructor(
    private readonly staffRepository: IStaffRepository,
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher
  ) {}

  async createStaffAccount(
    input: CreateStaffAccountInput,
    adminUserId: string
  ): Promise<StaffAccountWithEvents> {
    const normalizedName = input.name.trim();
    const normalizedEmail = input.email.trim().toLowerCase();

    const existing = await this.userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw ERRORS.EMAIL_ALREADY_EXISTS;
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const eventIds = deduplicateIds(input.eventIds);

    return this.staffRepository.createStaffAccount({
      name: normalizedName,
      email: normalizedEmail,
      passwordHash,
      assignedBy: adminUserId,
      eventIds,
    });
  }

  async listStaffAccounts(): Promise<StaffAccountWithEvents[]> {
    return this.staffRepository.findAllStaff();
  }

  async getStaffAccount(staffId: string): Promise<StaffAccountWithEvents> {
    const staff = await this.staffRepository.findStaffById(staffId);
    if (!staff) {
      throw ERRORS.STAFF_NOT_FOUND;
    }
    return staff;
  }

  async updateStaffAccount(
    staffId: string,
    input: UpdateStaffAccountInput,
    adminUserId: string
  ): Promise<StaffAccountWithEvents> {
    const passwordHash =
      input.password !== undefined
        ? await this.passwordHasher.hash(input.password)
        : undefined;

    return this.staffRepository.updateStaffAccount(staffId, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(passwordHash !== undefined ? { passwordHash } : {}),
      ...(input.eventIds !== undefined
        ? {
            eventIds: deduplicateIds(input.eventIds),
            assignedBy: adminUserId,
          }
        : {}),
    });
  }

  async setStaffEvents(
    staffId: string,
    eventIds: string[],
    adminUserId: string
  ): Promise<StaffAccountWithEvents> {
    return this.staffRepository.setStaffEventAssignments(
      staffId,
      deduplicateIds(eventIds),
      adminUserId
    );
  }

  async assignStaffToEvent(
    staffId: string,
    eventId: string,
    adminUserId: string
  ): Promise<StaffAccountWithEvents> {
    return this.staffRepository.assignStaffToEvent(
      staffId,
      eventId,
      adminUserId
    );
  }

  async unassignStaffFromEvent(
    staffId: string,
    eventId: string
  ): Promise<StaffAccountWithEvents> {
    return this.staffRepository.unassignStaffFromEvent(staffId, eventId);
  }

  async deleteStaffAccount(staffId: string): Promise<{ id: string }> {
    await this.staffRepository.deleteStaffAccount(staffId);
    return { id: staffId };
  }

  async getAssignedEvents(
    staffId: string
  ): Promise<StaffAssignedEventSummary[]> {
    return this.staffRepository.findAssignedEventsForStaff(staffId);
  }

  async getAssignedEventById(
    staffId: string,
    eventId: string
  ): Promise<StaffAssignedEventSummary> {
    const event = await this.staffRepository.findAssignedEventById(
      staffId,
      eventId
    );
    if (!event) {
      throw ERRORS.STAFF_NOT_ASSIGNED_TO_EVENT;
    }
    return event;
  }
}
