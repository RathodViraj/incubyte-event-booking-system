import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../../src/modules/events/event.schema';

describe('Event validation schemas (unit)', () => {
  describe('eventIdParamSchema', () => {
    it('accepts a valid UUID', () => {
      const result = eventIdParamSchema.safeParse({
        id: '11111111-1111-4111-8111-111111111111',
      });
      expect(result.success).toBe(true);
    });

    it('rejects non-UUID ids', () => {
      const result = eventIdParamSchema.safeParse({ id: 'not-a-uuid' });
      expect(result.success).toBe(false);
    });
  });

  describe('createEventSchema', () => {
    const validPayload = {
      eventCode: '  CONF-2026  ',
      name: '  TypeScript Summit  ',
      venue: '  Grand Hall  ',
      category: '  conference  ',
      eventStart: '2027-05-15T18:00:00.000Z',
      ticketPrice: 99.5,
      availableSeats: 200,
    };

    it('validates and trims a valid event payload', () => {
      const result = createEventSchema.safeParse(validPayload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.eventCode).toBe('CONF-2026');
        expect(result.data.name).toBe('TypeScript Summit');
        expect(result.data.venue).toBe('Grand Hall');
        expect(result.data.category).toBe('conference');
        expect(result.data.eventStart).toBeInstanceOf(Date);
        expect(result.data.eventStart.toISOString()).toBe(
          '2027-05-15T18:00:00.000Z'
        );
        expect(result.data.ticketPrice).toBe(99.5);
        expect(result.data.availableSeats).toBe(200);
      }
    });

    it('allows zero ticketPrice (free event) and zero availableSeats', () => {
      const result = createEventSchema.safeParse({
        ...validPayload,
        ticketPrice: 0,
        availableSeats: 0,
      });
      expect(result.success).toBe(true);
    });

    it('rejects missing or whitespace-only required text fields', () => {
      const result = createEventSchema.safeParse({
        eventCode: '   ',
        name: '',
        venue: '   ',
        category: '',
        eventStart: '2027-05-15T18:00:00.000Z',
        ticketPrice: 10,
        availableSeats: 10,
      });
      expect(result.success).toBe(false);
    });

    it('rejects negative ticketPrice and non-numeric ticketPrice', () => {
      expect(
        createEventSchema.safeParse({ ...validPayload, ticketPrice: -0.01 })
          .success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({ ...validPayload, ticketPrice: '50' })
          .success
      ).toBe(false);
    });

    it('rejects negative, fractional, and non-numeric availableSeats', () => {
      expect(
        createEventSchema.safeParse({ ...validPayload, availableSeats: -1 })
          .success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({ ...validPayload, availableSeats: 12.5 })
          .success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({ ...validPayload, availableSeats: '100' })
          .success
      ).toBe(false);
    });

    it('rejects invalid eventStart strings including impossible calendar dates', () => {
      expect(
        createEventSchema.safeParse({
          ...validPayload,
          eventStart: 'not-a-date',
        }).success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({
          ...validPayload,
          eventStart: '2027-02-30T10:00:00.000Z',
        }).success
      ).toBe(false);
    });

    it('accepts valid ticketClasses (1..10), gstRate, and optional googleMapsUrl', () => {
      const result = createEventSchema.safeParse({
        eventCode: 'FEST-2027',
        name: 'Music Fest',
        venue: 'Open Grounds',
        category: 'concert',
        eventStart: '2027-05-15T18:00:00.000Z',
        gstRate: 18,
        googleMapsUrl: 'https://maps.google.com/?q=Mumbai',
        ticketClasses: [
          { name: 'Silver', price: 499, availableSeats: 100 },
          { name: 'VIP', price: 1499, availableSeats: 20 },
        ],
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.gstRate).toBe(18);
        expect(result.data.googleMapsUrl).toBe(
          'https://maps.google.com/?q=Mumbai'
        );
        expect(result.data.ticketClasses).toHaveLength(2);
        expect(result.data.ticketPrice).toBe(499);
        expect(result.data.availableSeats).toBe(120);
      }
    });

    it('accepts maps.app.goo.gl and www.google.com/maps URLs and treats empty googleMapsUrl as null', () => {
      expect(
        createEventSchema.safeParse({
          ...validPayload,
          googleMapsUrl: 'https://maps.app.goo.gl/xyz123',
        }).success
      ).toBe(true);

      const wwwResult = createEventSchema.safeParse({
        ...validPayload,
        googleMapsUrl: 'https://www.google.com/maps/place/Pune',
      });
      expect(wwwResult.success).toBe(true);

      const emptyResult = createEventSchema.safeParse({
        ...validPayload,
        googleMapsUrl: '   ',
      });
      expect(emptyResult.success).toBe(true);
      if (emptyResult.success) {
        expect(emptyResult.data.googleMapsUrl).toBeNull();
      }
    });

    it('rejects invalid googleMapsUrl values and out-of-range gstRate', () => {
      expect(
        createEventSchema.safeParse({
          ...validPayload,
          googleMapsUrl: 'not-a-url',
        }).success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({
          ...validPayload,
          googleMapsUrl: 'https://evil.example.com/maps',
        }).success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({
          ...validPayload,
          googleMapsUrl: 'javascript:alert(1)',
        }).success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({ ...validPayload, gstRate: -1 }).success
      ).toBe(false);
      expect(
        createEventSchema.safeParse({ ...validPayload, gstRate: 100.5 }).success
      ).toBe(false);
    });

    it('rejects 0 or >10 ticketClasses and duplicate ticket class names case-insensitively', () => {
      const base = {
        eventCode: 'TC-2027',
        name: 'Tiered Event',
        venue: 'Hall',
        category: 'conference',
        eventStart: '2027-05-15T18:00:00.000Z',
      };

      expect(
        createEventSchema.safeParse({ ...base, ticketClasses: [] }).success
      ).toBe(false);

      const elevenClasses = Array.from({ length: 11 }, (_, idx) => ({
        name: `Tier ${idx + 1}`,
        price: 100,
        availableSeats: 10,
      }));
      expect(
        createEventSchema.safeParse({ ...base, ticketClasses: elevenClasses })
          .success
      ).toBe(false);

      expect(
        createEventSchema.safeParse({
          ...base,
          ticketClasses: [
            { name: 'VIP', price: 1000, availableSeats: 10 },
            { name: 'vip', price: 1200, availableSeats: 5 },
          ],
        }).success
      ).toBe(false);
    });
  });

  describe('updateEventSchema', () => {
    it('accepts partial updates with at least one field', () => {
      const result = updateEventSchema.safeParse({
        name: '  Updated Name  ',
        ticketPrice: 150,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual({
          name: 'Updated Name',
          ticketPrice: 150,
        });
      }
    });

    it('rejects an empty update payload', () => {
      const result = updateEventSchema.safeParse({});
      expect(result.success).toBe(false);
    });

    it('rejects negative price or fractional seats in update payload', () => {
      expect(updateEventSchema.safeParse({ ticketPrice: -5 }).success).toBe(
        false
      );
      expect(updateEventSchema.safeParse({ availableSeats: 3.5 }).success).toBe(
        false
      );
    });

    it('allows adding, updating, or removing googleMapsUrl and updating gstRate', () => {
      const clearMap = updateEventSchema.safeParse({ googleMapsUrl: null });
      expect(clearMap.success).toBe(true);
      if (clearMap.success) {
        expect(clearMap.data.googleMapsUrl).toBeNull();
      }

      const emptyMap = updateEventSchema.safeParse({ googleMapsUrl: '' });
      expect(emptyMap.success).toBe(true);
      if (emptyMap.success) {
        expect(emptyMap.data.googleMapsUrl).toBeNull();
      }

      const updateMapAndGst = updateEventSchema.safeParse({
        googleMapsUrl: 'https://maps.google.com/?q=Bengaluru',
        gstRate: 12.5,
      });
      expect(updateMapAndGst.success).toBe(true);
    });
  });

  describe('addSeatsSchema', () => {
    it('accepts a positive whole number of seats', () => {
      const result = addSeatsSchema.safeParse({ seats: 50 });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.seats).toBe(50);
      }
    });

    it('rejects zero, negative, fractional, missing, and string seats', () => {
      expect(addSeatsSchema.safeParse({ seats: 0 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: -10 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: 4.5 }).success).toBe(false);
      expect(addSeatsSchema.safeParse({}).success).toBe(false);
      expect(addSeatsSchema.safeParse({ seats: '50' }).success).toBe(false);
    });
  });

  describe('searchEventsQuerySchema', () => {
    it('parses valid text, date-only, and price-range query parameters', () => {
      const result = searchEventsQuerySchema.safeParse({
        name: '  rock  ',
        venue: '  arena ',
        category: ' concert ',
        startDate: '2027-06-01',
        endDate: '2027-06-30',
        minPrice: '20',
        maxPrice: '150.50',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('rock');
        expect(result.data.venue).toBe('arena');
        expect(result.data.category).toBe('concert');
        expect(result.data.startDate?.toISOString()).toBe(
          '2027-06-01T00:00:00.000Z'
        );
        expect(result.data.endDate?.toISOString()).toBe(
          '2027-06-30T23:59:59.999Z'
        );
        expect(result.data.minPrice).toBe(20);
        expect(result.data.maxPrice).toBe(150.5);
      }
    });

    it('parses full ISO datetime strings in startDate and endDate without altering time', () => {
      const result = searchEventsQuerySchema.safeParse({
        startDate: '2027-06-01T10:30:00.000Z',
        endDate: '2027-06-01T18:00:00.000Z',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.startDate?.toISOString()).toBe(
          '2027-06-01T10:30:00.000Z'
        );
        expect(result.data.endDate?.toISOString()).toBe(
          '2027-06-01T18:00:00.000Z'
        );
      }
    });

    it('rejects negative or non-numeric price filters and inverted price range', () => {
      expect(
        searchEventsQuerySchema.safeParse({ minPrice: '-1' }).success
      ).toBe(false);
      expect(
        searchEventsQuerySchema.safeParse({ maxPrice: 'abc' }).success
      ).toBe(false);
      expect(
        searchEventsQuerySchema.safeParse({ minPrice: '100', maxPrice: '50' })
          .success
      ).toBe(false);
    });

    it('rejects invalid dates and inverted date ranges', () => {
      expect(
        searchEventsQuerySchema.safeParse({ startDate: 'invalid-date' }).success
      ).toBe(false);
      expect(
        searchEventsQuerySchema.safeParse({
          startDate: '2027-06-20',
          endDate: '2027-06-10',
        }).success
      ).toBe(false);
    });

    it('defaults page to 1 and limit to 10 and validates pagination bounds', () => {
      const defaults = searchEventsQuerySchema.safeParse({});
      expect(defaults.success).toBe(true);
      if (defaults.success) {
        expect(defaults.data.page).toBe(1);
        expect(defaults.data.limit).toBe(10);
      }

      const custom = listEventsQuerySchema.safeParse({
        page: '3',
        limit: '25',
      });
      expect(custom.success).toBe(true);
      if (custom.success) {
        expect(custom.data.page).toBe(3);
        expect(custom.data.limit).toBe(25);
      }

      expect(listEventsQuerySchema.safeParse({ page: '0' }).success).toBe(
        false
      );
      expect(listEventsQuerySchema.safeParse({ page: '-2' }).success).toBe(
        false
      );
      expect(listEventsQuerySchema.safeParse({ page: '1.5' }).success).toBe(
        false
      );
      expect(listEventsQuerySchema.safeParse({ limit: '0' }).success).toBe(
        false
      );
      expect(listEventsQuerySchema.safeParse({ limit: '51' }).success).toBe(
        false
      );
      expect(searchEventsQuerySchema.safeParse({ limit: 'abc' }).success).toBe(
        false
      );
    });

    it('validates optional event description up to 500 characters on create and update', () => {
      const maxText = 'X'.repeat(500);
      const created = createEventSchema.safeParse({
        eventCode: 'DESC-1',
        name: 'Description Test',
        venue: 'Hall A',
        category: 'workshop',
        eventStart: '2027-06-01T18:00:00.000Z',
        ticketPrice: 100,
        availableSeats: 50,
        description: `  ${maxText}  `,
      });
      expect(created.success).toBe(true);
      if (created.success) {
        expect(created.data.description).toBe(maxText);
      }

      const tooLongCreate = createEventSchema.safeParse({
        eventCode: 'DESC-2',
        name: 'Too Long',
        venue: 'Hall A',
        category: 'workshop',
        eventStart: '2027-06-01T18:00:00.000Z',
        ticketPrice: 100,
        availableSeats: 50,
        description: 'Y'.repeat(501),
      });
      expect(tooLongCreate.success).toBe(false);

      const clearedUpdate = updateEventSchema.safeParse({ description: '   ' });
      expect(clearedUpdate.success).toBe(true);
      if (clearedUpdate.success) {
        expect(clearedUpdate.data.description).toBeNull();
      }

      const tooLongUpdate = updateEventSchema.safeParse({
        description: 'Z'.repeat(501),
      });
      expect(tooLongUpdate.success).toBe(false);
    });

    it('validates sortBy and hypeInterval options on list and search queries', () => {
      const listDefault = listEventsQuerySchema.safeParse({});
      expect(listDefault.success).toBe(true);
      if (listDefault.success) {
        expect(listDefault.data.sortBy).toBe('date');
        expect(listDefault.data.hypeInterval).toBeUndefined();
      }

      for (const hypeInterval of ['24h', '3d', '7d'] as const) {
        const parsed = searchEventsQuerySchema.safeParse({
          sortBy: 'most_hyped',
          hypeInterval,
        });
        expect(parsed.success).toBe(true);
        if (parsed.success) {
          expect(parsed.data.sortBy).toBe('most_hyped');
          expect(parsed.data.hypeInterval).toBe(hypeInterval);
        }
      }

      expect(
        listEventsQuerySchema.safeParse({ sortBy: 'random_sort' }).success
      ).toBe(false);
      expect(
        searchEventsQuerySchema.safeParse({ hypeInterval: '30d' }).success
      ).toBe(false);
    });
  });
});
