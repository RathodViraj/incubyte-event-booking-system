import { afterEach, describe, expect, it, vi } from 'vitest';
import { ticketsApi } from './ticketsApi';

describe('ticketsApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls split, recipient search, recent recipients, and transfer history endpoints', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { transfer: { id: 'tr-1' }, remainingOwnedCount: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              recipients: [{ id: 'u2', name: 'Bob', email: 'bob@example.com' }],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { recipients: [] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: true, data: { transfers: [] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: { receivedTicketGroups: [] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    await ticketsApi.splitTickets('bkg-1', {
      ticketIds: ['tkt-1'],
      recipientEmail: 'bob@example.com',
    });
    await ticketsApi.searchRecipients('bob');
    await ticketsApi.getRecentRecipients();
    await ticketsApi.getSentTransfers();
    await ticketsApi.getReceivedTicketGroups();

    expect(fetchSpy).toHaveBeenCalledTimes(5);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toMatch(
      /\/bookings\/bkg-1\/split$/
    );
    expect(String(fetchSpy.mock.calls[1]?.[0])).toMatch(
      /\/tickets\/recipients\/search\?q=bob&limit=8$/
    );
    expect(String(fetchSpy.mock.calls[2]?.[0])).toMatch(
      /\/tickets\/recipients\/recent$/
    );
    expect(String(fetchSpy.mock.calls[3]?.[0])).toMatch(
      /\/tickets\/transfers\/sent$/
    );
    expect(String(fetchSpy.mock.calls[4]?.[0])).toMatch(/\/tickets\/received$/);
  });
});
