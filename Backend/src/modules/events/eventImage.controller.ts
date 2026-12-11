import { NextFunction, Request, Response } from 'express';
import { EventIdParam, EventImageIdParam } from './event.schema';
import { EventImageService, UploadedImageFile } from './eventImage.service';

export class EventImageController {
  constructor(private readonly imageService: EventImageService) {}

  listImages = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const result = await this.imageService.listEventImages(id);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  getPrimaryImage = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const result = await this.imageService.getPrimaryImage(id);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  uploadImages = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = res.locals.validatedParams as EventIdParam;
      const files = (req.files as UploadedImageFile[] | undefined) ?? [];
      const result = await this.imageService.uploadImages(id, files);
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  replaceImage = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id, imageId } = res.locals.validatedParams as EventImageIdParam;
      const file = req.file as UploadedImageFile | undefined;
      const result = await this.imageService.replaceImage(id, imageId, file);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  setPrimaryImage = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id, imageId } = res.locals.validatedParams as EventImageIdParam;
      const result = await this.imageService.setPrimaryImage(id, imageId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteImage = async (
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id, imageId } = res.locals.validatedParams as EventImageIdParam;
      const result = await this.imageService.deleteImage(id, imageId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };
}
