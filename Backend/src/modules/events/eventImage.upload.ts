import { NextFunction, Request, RequestHandler, Response } from 'express';
import multer, { MulterError } from 'multer';
import { ERRORS } from '../../errors';
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  MAX_IMAGES_PER_EVENT,
} from '../storage/imageStorage.types';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: MAX_IMAGES_PER_EVENT,
  },
});

function mapMulterError(err: unknown, next: NextFunction): void {
  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      next(ERRORS.IMAGE_FILE_TOO_LARGE);
      return;
    }
    if (
      err.code === 'LIMIT_FILE_COUNT' ||
      err.code === 'LIMIT_UNEXPECTED_FILE'
    ) {
      next(ERRORS.MAX_EVENT_IMAGES_EXCEEDED);
      return;
    }
    next(ERRORS.INVALID_REQUEST_BODY);
    return;
  }
  next(err);
}

export const uploadMultipleEventImages: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const middleware = upload.array('images', MAX_IMAGES_PER_EVENT);
  middleware(req, res, (err) => {
    if (err) {
      mapMulterError(err, next);
      return;
    }
    next();
  });
};

export const uploadSingleEventImage: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const middleware = upload.single('image');
  middleware(req, res, (err) => {
    if (err) {
      mapMulterError(err, next);
      return;
    }
    next();
  });
};

function normalizeMultipartEventBody(body: Record<string, unknown>): void {
  if (typeof body.gstRate === 'string' && body.gstRate.trim() !== '') {
    body.gstRate = Number(body.gstRate);
  } else if (body.gstRate === '') {
    delete body.gstRate;
  }

  if (typeof body.ticketPrice === 'string' && body.ticketPrice.trim() !== '') {
    body.ticketPrice = Number(body.ticketPrice);
  }

  if (
    typeof body.availableSeats === 'string' &&
    body.availableSeats.trim() !== ''
  ) {
    body.availableSeats = Number(body.availableSeats);
  }

  if (typeof body.ticketClasses === 'string') {
    try {
      body.ticketClasses = JSON.parse(body.ticketClasses) as unknown;
    } catch {
      // Leave invalid JSON as string so Zod reports a clean validation error
    }
  }
}

export const parseOptionalMultipartEventCreate: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.is('multipart/form-data')) {
    next();
    return;
  }

  uploadMultipleEventImages(req, res, (err) => {
    if (err) {
      next(err);
      return;
    }
    if (req.body && typeof req.body === 'object') {
      normalizeMultipartEventBody(req.body as Record<string, unknown>);
    }
    next();
  });
};
