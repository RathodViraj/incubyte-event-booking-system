import {
  ERRORS,
  RequestError,
  handleUnknownError,
  isRequestError,
} from '../../src/errors';

describe('Custom error catalog and RequestError', () => {
  it('defines unique numeric error codes across the ERRORS catalog', () => {
    const entries = Object.values(ERRORS);
    const codes = entries.map((err) => err.errorCode);
    const uniqueCodes = new Set(codes);

    expect(entries.length).toBeGreaterThan(0);
    expect(uniqueCodes.size).toBe(codes.length);
    for (const err of entries) {
      expect(err).toBeInstanceOf(RequestError);
      expect(err.errorCode).toBeGreaterThanOrEqual(10000);
      expect(err.statusCode).toBeGreaterThanOrEqual(400);
    }
  });

  it('creates an immutable copy when attaching details with withDetails()', () => {
    const details = [{ field: 'email', message: 'Invalid email' }];
    const withDetailsErr = ERRORS.VALIDATION_ERROR.withDetails(details);

    expect(withDetailsErr).toBeInstanceOf(RequestError);
    expect(withDetailsErr).not.toBe(ERRORS.VALIDATION_ERROR);
    expect(withDetailsErr.errorCode).toBe(ERRORS.VALIDATION_ERROR.errorCode);
    expect(withDetailsErr.statusCode).toBe(ERRORS.VALIDATION_ERROR.statusCode);
    expect(withDetailsErr.details).toEqual(details);
    expect(ERRORS.VALIDATION_ERROR.details).toBeUndefined();
  });

  it('identifies RequestError instances via isRequestError()', () => {
    expect(isRequestError(ERRORS.ROUTE_NOT_FOUND)).toBe(true);
    expect(isRequestError(new Error('plain error'))).toBe(false);
    expect(isRequestError(null)).toBe(false);
    expect(isRequestError('error string')).toBe(false);
  });

  it('returns the original RequestError or falls back to UNHANDLED_ERROR in handleUnknownError()', () => {
    const consoleSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    expect(handleUnknownError(ERRORS.FORBIDDEN)).toBe(ERRORS.FORBIDDEN);

    const unknown = new Error('boom');
    const handled = handleUnknownError(unknown);
    expect(handled).toBe(ERRORS.UNHANDLED_ERROR);
    expect(handled.errorCode).toBe(10004);
    expect(handled.statusCode).toBe(500);
    expect(consoleSpy).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});
