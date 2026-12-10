import { NextFunction, Request, Response } from 'express';
import { ERRORS, RequestError, handleUnknownError } from '../errors';

interface ErrorResponsePayload {
  success: false;
  error: {
    code: number;
    message: string;
    details?: unknown;
  };
}

function isMalformedJsonError(err: unknown): boolean {
  return err instanceof SyntaxError && 'body' in err;
}

function formatErrorPayload(requestError: RequestError): ErrorResponsePayload {
  return {
    success: false,
    error: {
      code: requestError.errorCode,
      message: requestError.message,
      ...(requestError.details !== undefined
        ? { details: requestError.details }
        : {}),
    },
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestError = isMalformedJsonError(err)
    ? ERRORS.INVALID_REQUEST_BODY
    : handleUnknownError(err);

  res.status(requestError.statusCode).json(formatErrorPayload(requestError));
}
