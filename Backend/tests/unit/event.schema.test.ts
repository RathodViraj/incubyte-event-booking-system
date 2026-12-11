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
  });
});
