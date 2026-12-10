export class RequestError extends Error {
  public readonly errorCode: number;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(
    message: string,
    errorCode: number,
    statusCode: number,
    details?: unknown
  ) {
    super(message);
    this.name = 'RequestError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, RequestError.prototype);
  }

  /**
   * Returns a new RequestError instance with attached contextual details
   * without mutating the shared catalog entry.
   */
  public withDetails(details: unknown): RequestError {
    return new RequestError(
      this.message,
      this.errorCode,
      this.statusCode,
      details
    );
  }
}

export function isRequestError(error: unknown): error is RequestError {
  return error instanceof RequestError;
}
