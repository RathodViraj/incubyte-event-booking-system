import { describe, expect, it } from 'vitest';
import {
  validateAddSeats,
  validateAdminEventForm,
} from './adminEventValidation';

describe('adminEventValidation', () => {
  const futureLocalInput = '2027-07-15T18:30';
  const fixedNowMs = Date.parse('2026-12-11T12:00:00.000Z');

  it('accepts valid admin event fields', () => {
    expect(
      validateAdminEventForm(
        {
          eventCode: 'CONF-2027',
          name: 'Systems Summit',
          venue: 'Foundry Hall',
          category: 'conference',
          eventStart: futureLocalInput,
          ticketPrice: '99.50',
          availableSeats: '120',
        },
        fixedNowMs
      )
    ).toEqual({});
  });

  it('rejects missing required fields, past dates, negative prices, and fractional/negative seats', () => {
    const errors = validateAdminEventForm(
      {
        eventCode: '  ',
        name: '',
        venue: '',
        category: '',
        eventStart: '2026-12-01T10:00',
        ticketPrice: '-5',
        availableSeats: '12.5',
      },
      fixedNowMs
    );

    expect(errors.eventCode).toMatch(/required/i);
    expect(errors.name).toMatch(/required/i);
    expect(errors.venue).toMatch(/required/i);
    expect(errors.category).toMatch(/required/i);
    expect(errors.eventStart).toMatch(/future/i);
    expect(errors.ticketPrice).toMatch(/cannot be negative/i);
    expect(errors.availableSeats).toMatch(/whole number/i);
  });

  it('validates add-seats count as a positive whole integer', () => {
    expect(validateAddSeats('25')).toBeNull();
    expect(validateAddSeats('0')).toMatch(/at least 1/i);
    expect(validateAddSeats('-4')).toMatch(/at least 1/i);
    expect(validateAddSeats('3.5')).toMatch(/whole number/i);
    expect(validateAddSeats('')).toMatch(/whole number/i);
  });
});
