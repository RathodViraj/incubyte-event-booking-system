import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../api/client';
import { eventsApi } from '../api/eventsApi';
import { AuthProvider } from '../features/auth/AuthContext';
import {
  clearAuthSession,
  saveAuthSession,
} from '../features/auth/authStorage';
import { ThemeProvider } from '../features/theme/ThemeContext';
import type { EventItem } from '../types/api';
import { AdminPage } from './AdminPage';

function seedAdminSession() {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({
      sub: 'admin-1',
      email: 'admin@example.com',
      role: 'admin',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })
  );
  saveAuthSession({
    token: `${header}.${body}.sig`,
    user: {
      id: 'admin-1',
      name: 'Lead Organizer',
      email: 'admin@example.com',
      role: 'admin',
      createdAt: '',
      updatedAt: '',
    },
  });
}

const sampleEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CONF-2027',
  name: 'Systems Craft Summit',
  venue: 'Foundry Hall',
  category: 'conference',
  eventStart: '2027-08-15T18:00:00.000Z',
  googleMapsUrl: 'https://maps.google.com/?q=Foundry+Hall',
  gstRate: 18,
  currency: 'INR',
  ticketPrice: 950,
  availableSeats: 80,
  ticketClasses: [
    {
      id: 'tc-1',
      eventId: 'evt-1',
      name: 'Standard',
      price: 950,
      availableSeats: 80,
      currency: 'INR',
      createdAt: '',
      updatedAt: '',
    },
  ],
  createdAt: '',
  updatedAt: '',
};

function renderAdminPage() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <ThemeProvider>
        <AuthProvider>
          <AdminPage />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedAdminSession();
  });

  afterEach(() => {
    clearAuthSession();
  });

  it('creates a new event with ticket classes, GST %, and Google Maps URL through the modal form', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue({
      events: [sampleEvent],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    const createdEvent: EventItem = {
      ...sampleEvent,
      id: 'evt-2',
      eventCode: 'JAZZ-2027',
      name: 'Midnight Jazz Session',
      venue: 'Blue Note',
      category: 'music',
      googleMapsUrl: 'https://maps.google.com/?q=Blue+Note',
      gstRate: 18,
      ticketPrice: 450,
      availableSeats: 70,
      ticketClasses: [
        {
          id: 'tc-a',
          eventId: 'evt-2',
          name: 'General',
          price: 450,
          availableSeats: 60,
          currency: 'INR',
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'tc-b',
          eventId: 'evt-2',
          name: 'VIP',
          price: 1200,
          availableSeats: 10,
          currency: 'INR',
          createdAt: '',
          updatedAt: '',
        },
      ],
    };
    const createSpy = vi
      .spyOn(eventsApi, 'createEvent')
      .mockResolvedValue(createdEvent);

    renderAdminPage();
    await screen.findByText('Systems Craft Summit');

    await user.click(screen.getByRole('button', { name: /\+ create event/i }));

    await user.type(screen.getByLabelText(/event code/i), 'JAZZ-2027');
    await user.type(
      screen.getByLabelText(/event name/i),
      'Midnight Jazz Session'
    );
    await user.type(screen.getByLabelText(/^venue$/i), 'Blue Note');
    await user.type(screen.getByLabelText(/^category$/i), 'music');
    await user.type(screen.getByLabelText(/date & time/i), '2027-09-10T20:00');
    await user.type(
      screen.getByLabelText(/google maps url/i),
      'https://maps.google.com/?q=Blue+Note'
    );
    await user.clear(screen.getByLabelText(/gst rate/i));
    await user.type(screen.getByLabelText(/gst rate/i), '18');

    const firstPrice = document.getElementById(
      'ticket-class-price-0'
    ) as HTMLInputElement;
    const firstSeats = document.getElementById(
      'ticket-class-seats-0'
    ) as HTMLInputElement;
    await user.type(firstPrice, '450');
    await user.type(firstSeats, '60');

    await user.click(
      screen.getByRole('button', { name: /\+ add ticket class/i })
    );
    await user.type(
      document.getElementById('ticket-class-name-1') as HTMLInputElement,
      'VIP'
    );
    await user.type(
      document.getElementById('ticket-class-price-1') as HTMLInputElement,
      '1200'
    );
    await user.type(
      document.getElementById('ticket-class-seats-1') as HTMLInputElement,
      '10'
    );

    await user.click(screen.getByRole('button', { name: /publish event/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'JAZZ-2027',
          name: 'Midnight Jazz Session',
          venue: 'Blue Note',
          category: 'music',
          googleMapsUrl: 'https://maps.google.com/?q=Blue+Note',
          gstRate: 18,
          ticketClasses: [
            { name: 'General', price: 450, availableSeats: 60 },
            { name: 'VIP', price: 1200, availableSeats: 10 },
          ],
        })
      );
    });

    expect(
      await screen.findByText('Midnight Jazz Session')
    ).toBeInTheDocument();
  });

  it('edits an existing event and updates the row', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue({
      events: [sampleEvent],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    const updateSpy = vi.spyOn(eventsApi, 'updateEvent').mockResolvedValue({
      ...sampleEvent,
      name: 'Systems Craft Summit (Updated)',
    });

    renderAdminPage();
    await screen.findByText('Systems Craft Summit');

    await user.click(screen.getByRole('button', { name: /^edit$/i }));

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Systems Craft Summit (Updated)');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'evt-1',
        expect.objectContaining({
          name: 'Systems Craft Summit (Updated)',
        })
      );
    });

    expect(
      await screen.findByText('Systems Craft Summit (Updated)')
    ).toBeInTheDocument();
  });

  it('adds seats to an event and updates available seat count', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue({
      events: [sampleEvent],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    const addSeatsSpy = vi
      .spyOn(eventsApi, 'addSeats')
      .mockResolvedValue({ ...sampleEvent, availableSeats: 110 });

    renderAdminPage();
    await screen.findByText('Systems Craft Summit');

    const seatsInput = screen.getByLabelText(/add seats for conf-2027/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '30');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith('evt-1', 30, 'tc-1');
    });

    expect(await screen.findByText(/110 seats/i)).toBeInTheDocument();
  });

  it('deletes an event after confirmation and surfaces 409 conflict when bookings exist', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue({
      events: [sampleEvent],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    const deleteSpy = vi
      .spyOn(eventsApi, 'deleteEvent')
      .mockRejectedValueOnce(
        new ApiClientError(
          'Cannot delete event with existing bookings',
          409,
          40003
        )
      )
      .mockResolvedValueOnce({ id: 'evt-1' });

    renderAdminPage();
    await screen.findByText('Systems Craft Summit');

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(
      await screen.findByText(/cannot delete event with existing bookings/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Systems Craft Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByText('Systems Craft Summit')).not.toBeInTheDocument();
  });

  it('supports optional description with live 0/500 character counter during create and edit', async () => {
    const user = userEvent.setup();
    vi.spyOn(eventsApi, 'listUpcoming').mockResolvedValue({
      events: [{ ...sampleEvent, description: 'Initial overview.' }],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    const updateSpy = vi.spyOn(eventsApi, 'updateEvent').mockResolvedValue({
      ...sampleEvent,
      description: 'Updated overview text.',
    });

    renderAdminPage();
    await screen.findByText('Systems Craft Summit');

    // Check Create modal counter (0/500)
    await user.click(screen.getByRole('button', { name: /\+ create event/i }));
    expect(screen.getByText('0/500')).toBeInTheDocument();
    const createDesc = screen.getByLabelText(/description/i);
    await user.type(createDesc, 'Live sets');
    expect(screen.getByText('9/500')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /close event form/i }));

    // Check Edit modal prefill & submit
    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const editDesc = screen.getByLabelText(/description/i);
    expect(editDesc).toHaveValue('Initial overview.');
    expect(screen.getByText('17/500')).toBeInTheDocument();

    await user.clear(editDesc);
    await user.type(editDesc, 'Updated overview text.');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'evt-1',
        expect.objectContaining({ description: 'Updated overview text.' })
      );
    });
  });
});
