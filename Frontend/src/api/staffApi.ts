import type {
  CheckInResponseData,
  CreateStaffRequest,
  DeleteStaffResponseData,
  StaffAccount,
  StaffAssignedEventResponseData,
  StaffAssignedEventsResponseData,
  StaffAssignedEventSummary,
  StaffListResponseData,
  StaffResponseData,
  TicketVerificationResponseData,
  UpdateStaffRequest,
} from '../types/api';
import { apiRequest } from './client';

export const staffApi = {
  async listStaff(signal?: AbortSignal): Promise<StaffAccount[]> {
    const data = await apiRequest<StaffListResponseData>('/staff', { signal });
    return data.staff;
  },

  async createStaff(payload: CreateStaffRequest): Promise<StaffAccount> {
    const data = await apiRequest<StaffResponseData>('/staff', {
      method: 'POST',
      body: payload,
    });
    return data.staff;
  },

  async updateStaff(
    staffId: string,
    payload: UpdateStaffRequest
  ): Promise<StaffAccount> {
    const data = await apiRequest<StaffResponseData>(`/staff/${staffId}`, {
      method: 'PATCH',
      body: payload,
    });
    return data.staff;
  },

  async setStaffEvents(
    staffId: string,
    eventIds: string[]
  ): Promise<StaffAccount> {
    const data = await apiRequest<StaffResponseData>(
      `/staff/${staffId}/events`,
      {
        method: 'PUT',
        body: { eventIds },
      }
    );
    return data.staff;
  },

  async deleteStaff(staffId: string): Promise<DeleteStaffResponseData> {
    return apiRequest<DeleteStaffResponseData>(`/staff/${staffId}`, {
      method: 'DELETE',
    });
  },

  async getAssignedEvents(
    signal?: AbortSignal
  ): Promise<StaffAssignedEventSummary[]> {
    const data = await apiRequest<StaffAssignedEventsResponseData>(
      '/staff/events',
      { signal }
    );
    return data.events;
  },

  async getAssignedEventById(
    eventId: string,
    signal?: AbortSignal
  ): Promise<StaffAssignedEventSummary> {
    const data = await apiRequest<StaffAssignedEventResponseData>(
      `/staff/events/${eventId}`,
      { signal }
    );
    return data.event;
  },

  verifyTicket(
    qrData: string,
    eventId?: string
  ): Promise<TicketVerificationResponseData> {
    return apiRequest<TicketVerificationResponseData>('/staff/tickets/verify', {
      method: 'POST',
      body: {
        qrData,
        ...(eventId ? { eventId } : {}),
      },
    });
  },

  checkInTicket(
    qrData: string,
    eventId?: string
  ): Promise<CheckInResponseData> {
    return apiRequest<CheckInResponseData>('/staff/tickets/check-in', {
      method: 'POST',
      body: {
        qrData,
        ...(eventId ? { eventId } : {}),
      },
    });
  },
};
