import { NextFunction, Request, Response } from 'express';
import { ERRORS } from '../errors';
import { UserRole } from '../modules/users/user.types';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(ERRORS.UNAUTHORIZED);
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      if (allowedRoles.length === 1 && allowedRoles[0] === 'admin') {
        next(ERRORS.ADMIN_ONLY_ROUTE);
        return;
      }
      if (allowedRoles.length === 1 && allowedRoles[0] === 'event_staff') {
        next(ERRORS.STAFF_ONLY_ROUTE);
        return;
      }
      next(ERRORS.FORBIDDEN);
      return;
    }

    next();
  };
}

export const requireAdmin = authorize('admin');
export const requireStaff = authorize('event_staff');
