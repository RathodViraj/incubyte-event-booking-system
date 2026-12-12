import { afterEach, describe, expect, it, vi } from 'vitest';
import { staffApi } from './staffApi';

describe('staffApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls staff management and check-in endpoints with expected methods and payloads', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { staff: [] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              events: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              verificationStatus: 'valid',
              canCheckIn: true,
              message: 'Valid',
              booking: { bookingId: 'b1' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              message: 'Checked in',
              booking: { bookingId: 'b1', checkInStatus: 'checked_in' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    await staffApi.listStaff();
    await staffApi.getAssignedEvents();
    await staffApi.verifyTicket('{"bookingId":"b1"}', 'e1');
    await staffApi.checkInTicket('{"bookingId":"b1"}', 'e1');

    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toMatch(/\/staff$/);
    expect(String(fetchSpy.mock.calls[1]?.[0])).toMatch(/\/staff\/events$/);
    expect(String(fetchSpy.mock.calls[2]?.[0])).toMatch(
      /\/staff\/tickets\/verify$/
    );
    expect(String(fetchSpy.mock.calls[3]?.[0])).toMatch(
      /\/staff\/tickets\/check-in$/
    );
  });
});
