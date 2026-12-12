import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { staffApi } from '../../../api/staffApi';
import type { EventItem, StaffAccount } from '../../../types/api';
import { AdminStaffSection } from './AdminStaffSection';

const sampleEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'EVT-101',
    name: 'Dev Summit',
    venue: 'Hall A',
    category: 'conference',
    eventStart: '2027-06-01T18:00:00.000Z',
    ticketPrice: 500,
    availableSeats: 100,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-102',
    name: 'Jazz Evening',
    venue: 'Lounge',
    category: 'music',
    eventStart: '2027-07-01T19:00:00.000Z',
    ticketPrice: 800,
    availableSeats: 50,
    createdAt: '',
    updatedAt: '',
  },
];

const existingStaff: StaffAccount = {
  id: 'staff-1',
  name: 'Gate Keeper',
  email: 'gate@example.com',
  role: 'event_staff',
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
  assignedEvents: [
    {
      id: 'evt-1',
      eventCode: 'EVT-101',
      name: 'Dev Summit',
      venue: 'Hall A',
      category: 'conference',
      eventStart: '2027-06-01T18:00:00.000Z',
      availableSeats: 100,
      totalCapacity: 100,
      bookedTickets: 0,
      confirmedBookingsCount: 0,
      checkedInBookingsCount: 0,
      confirmedTicketsCount: 0,
      checkedInTicketsCount: 0,
    },
  ],
};

describe('AdminStaffSection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('loads staff accounts, creates a new event_staff account with event assignment, updates assignments, and deletes staff', async () => {
    const user = userEvent.setup();
    vi.spyOn(staffApi, 'listStaff').mockResolvedValue([existingStaff]);

    const createdStaff: StaffAccount = {
      ...existingStaff,
      id: 'staff-2',
      name: 'Door Scanner Two',
      email: 'scanner2@example.com',
      assignedEvents: [
        {
          ...existingStaff.assignedEvents[0],
          id: 'evt-2',
          eventCode: 'EVT-102',
          name: 'Jazz Evening',
        },
      ],
    };
    const createSpy = vi
      .spyOn(staffApi, 'createStaff')
      .mockResolvedValue(createdStaff);
    const updateEventsSpy = vi
      .spyOn(staffApi, 'setStaffEvents')
      .mockResolvedValue({
        ...existingStaff,
        assignedEvents: [],
      });
    const deleteSpy = vi
      .spyOn(staffApi, 'deleteStaff')
      .mockResolvedValue({ id: 'staff-1' });

    render(<AdminStaffSection events={sampleEvents} />);

    expect(await screen.findByText('Gate Keeper')).toBeInTheDocument();
    expect(screen.getByText(/gate@example\.com/i)).toBeInTheDocument();

    // Create new staff
    await user.click(
      screen.getByRole('button', { name: /\+ add event staff/i })
    );
    await user.type(screen.getByLabelText(/staff name/i), 'Door Scanner Two');
    await user.type(
      screen.getByLabelText(/staff email/i),
      'scanner2@example.com'
    );
    await user.type(
      screen.getByLabelText(/temporary password/i),
      'StaffPass123!'
    );
    await user.click(screen.getByLabelText(/EVT-102 · Jazz Evening/i));
    await user.click(
      screen.getByRole('button', { name: /create staff account/i })
    );

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: 'Door Scanner Two',
        email: 'scanner2@example.com',
        password: 'StaffPass123!',
        eventIds: ['evt-2'],
      });
    });
    expect(await screen.findByText('Door Scanner Two')).toBeInTheDocument();

    // Update assignments on Gate Keeper
    const editButtons = screen.getAllByRole('button', {
      name: /manage events/i,
    });
    await user.click(editButtons[1]);
    await user.click(screen.getByLabelText(/EVT-101 · Dev Summit/i));
    await user.click(screen.getByRole('button', { name: /save assignments/i }));

    await waitFor(() => {
      expect(updateEventsSpy).toHaveBeenCalledWith('staff-1', []);
    });

    // Delete Gate Keeper
    const deleteButtons = screen.getAllByRole('button', {
      name: /delete staff/i,
    });
    await user.click(deleteButtons[1]);
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('staff-1');
    });
    expect(screen.queryByText('Gate Keeper')).not.toBeInTheDocument();
  });
});
