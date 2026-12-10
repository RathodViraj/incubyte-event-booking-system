import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../errors';

export function notFoundHandler(
  _req: Request,
  _res: Response,
  next: NextFunction
): void {
  next(ERRORS.ROUTE_NOT_FOUND);
}
