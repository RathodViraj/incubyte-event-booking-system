import { describe, expect, it } from 'vitest';
import {
  validateAddSeats,
  validateAdminEventForm,
} from './adminEventValidation';

describe('adminEventValidation', () => {
  const futureLocalInput = '2027-07-15T18:30';
  const fixedNowMs = Date.parse('2026-12-11T12:00:00.000Z');

  it('accepts valid admin event fields including ticketClasses, gstRate, and optional googleMapsUrl', () => {
    expect(
      validateAdminEventForm(
        {
          eventCode: 'CONF-2027',
          name: 'Systems Summit',
          venue: 'Foundry Hall',
          category: 'conference',
          eventStart: futureLocalInput,
          googleMapsUrl: 'https://maps.google.com/?q=Foundry+Hall',
          gstRate: '18',
          ticketClasses: [
            { name: 'Standard', price: '499.50', availableSeats: '100' },
            { name: 'VIP', price: '1499', availableSeats: '20' },
          ],
        },
        fixedNowMs
      )
    ).toEqual({});
  });

  it('rejects missing required fields, past dates, invalid googleMapsUrl, out-of-range gstRate, and invalid ticketClasses', () => {
    const errors = validateAdminEventForm(
      {
        eventCode: '  ',
        name: '',
        venue: '',
        category: '',
        eventStart: '2026-12-01T10:00',
        googleMapsUrl: 'https://evil.example.com/maps',
        gstRate: '120',
        ticketClasses: [
          { name: 'VIP', price: '-5', availableSeats: '12.5' },
          { name: 'vip', price: '100', availableSeats: '10' },
        ],
      },
      fixedNowMs
    );

    expect(errors.eventCode).toMatch(/required/i);
    expect(errors.name).toMatch(/required/i);
    expect(errors.venue).toMatch(/required/i);
    expect(errors.category).toMatch(/required/i);
    expect(errors.eventStart).toMatch(/future/i);
    expect(errors.googleMapsUrl).toMatch(/google maps/i);
    expect(errors.gstRate).toMatch(/0 and 100/i);
    expect(errors.ticketClasses?.[0]?.price).toMatch(/cannot be negative/i);
    expect(errors.ticketClasses?.[0]?.availableSeats).toMatch(/whole number/i);
    expect(errors.ticketClasses?.[1]?.name).toMatch(/unique/i);
  });

  it('validates minimum 1 and maximum 10 ticket classes per event', () => {
    const zeroResult = validateAdminEventForm(
      {
        eventCode: 'CONF-2027',
        name: 'Systems Summit',
        venue: 'Foundry Hall',
        category: 'conference',
        eventStart: futureLocalInput,
        googleMapsUrl: '',
        gstRate: '0',
        ticketClasses: [],
      },
      fixedNowMs
    );
    expect(zeroResult.ticketClassesError).toMatch(/at least 1/i);

    const elevenClasses = Array.from({ length: 11 }, (_, idx) => ({
      name: `Tier ${idx + 1}`,
      price: '100',
      availableSeats: '10',
    }));
    const elevenResult = validateAdminEventForm(
      {
        eventCode: 'CONF-2027',
        name: 'Systems Summit',
        venue: 'Foundry Hall',
        category: 'conference',
        eventStart: futureLocalInput,
        googleMapsUrl: '',
        gstRate: '18',
        ticketClasses: elevenClasses,
      },
      fixedNowMs
    );
    expect(elevenResult.ticketClassesError).toMatch(/at most 10/i);
  });

  it('validates add-seats count as a positive whole integer', () => {
    expect(validateAddSeats('25')).toBeNull();
    expect(validateAddSeats('0')).toMatch(/at least 1/i);
    expect(validateAddSeats('-4')).toMatch(/at least 1/i);
    expect(validateAddSeats('3.5')).toMatch(/whole number/i);
    expect(validateAddSeats('')).toMatch(/whole number/i);
  });

  it('validates optional description up to 500 characters', () => {
    expect(
      validateAdminEventForm(
        {
          eventCode: 'CONF-2027',
          name: 'Systems Summit',
          venue: 'Foundry Hall',
          category: 'conference',
          description: 'A'.repeat(500),
          eventStart: futureLocalInput,
          googleMapsUrl: '',
          gstRate: '18',
          ticketClasses: [
            { name: 'Standard', price: '499', availableSeats: '100' },
          ],
        },
        fixedNowMs
      )
    ).toEqual({});

    const overLimit = validateAdminEventForm(
      {
        eventCode: 'CONF-2027',
        name: 'Systems Summit',
        venue: 'Foundry Hall',
        category: 'conference',
        description: 'B'.repeat(501),
        eventStart: futureLocalInput,
        googleMapsUrl: '',
        gstRate: '18',
        ticketClasses: [
          { name: 'Standard', price: '499', availableSeats: '100' },
        ],
      },
      fixedNowMs
    );
    expect(overLimit.description).toMatch(/500 characters/i);
  });
});
