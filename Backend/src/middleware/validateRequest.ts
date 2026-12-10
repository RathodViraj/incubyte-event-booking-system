import { NextFunction, Request, Response } from 'express';
import { ZodIssue, ZodTypeAny } from 'zod';
import { ERRORS } from '../errors';

export interface RequestValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

interface ValidationIssueDetail {
  location: 'body' | 'query' | 'params';
  field: string;
  message: string;
}

function formatZodIssues(
  location: 'body' | 'query' | 'params',
  issues: ZodIssue[]
): ValidationIssueDetail[] {
  return issues.map((issue) => ({
    location,
    field: issue.path.join('.') || location,
    message: issue.message,
  }));
}

/**
 * Validates incoming request body, query, and/or route params using Zod schemas.
 * On failure, forwards ERRORS.VALIDATION_ERROR with structured field details.
 */
export function validateRequest(schemas: RequestValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const details: ValidationIssueDetail[] = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues('params', result.error.issues));
      } else {
        res.locals.validatedParams = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues('query', result.error.issues));
      } else {
        res.locals.validatedQuery = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues('body', result.error.issues));
      } else {
        req.body = result.data;
      }
    }

    if (details.length > 0) {
      next(ERRORS.VALIDATION_ERROR.withDetails(details));
      return;
    }

    next();
  };
}
