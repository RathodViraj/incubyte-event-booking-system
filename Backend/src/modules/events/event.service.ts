import { ERRORS } from '../../errors';
import { IImageStorageProvider } from '../storage/imageStorage.types';
import { IEventRepository } from './event.repository';
import { IEventImageRepository } from './eventImage.repository';
import {
  CreateEventData,
  DEFAULT_EVENTS_LIMIT,
  DEFAULT_EVENTS_PAGE,
  EventEntity,
  EventSearchFilters,
  PaginatedEventsResult,
  PaginationParams,
  UpdateEventData,
} from './event.types';

export class EventService {
  constructor(
    private readonly eventRepository: IEventRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly eventImageRepository?: IEventImageRepository,
    private readonly imageStorageProvider?: IImageStorageProvider
  ) {}

  private ensureFutureDate(eventStart: Date): void {
    if (eventStart.getTime() <= this.nowProvider().getTime()) {
      throw ERRORS.INVALID_EVENT_DATE;
    }
  }

  async createEvent(input: CreateEventData): Promise<EventEntity> {
    this.ensureFutureDate(input.eventStart);

    const existing = await this.eventRepository.findByEventCode(
      input.eventCode
    );
    if (existing) {
      throw ERRORS.EVENT_CODE_ALREADY_EXISTS;
    }

    return this.eventRepository.create(input);
  }

  async listUpcomingEvents(
    pagination: PaginationParams = {
      page: DEFAULT_EVENTS_PAGE,
      limit: DEFAULT_EVENTS_LIMIT,
    }
  ): Promise<PaginatedEventsResult> {
    return this.eventRepository.findUpcoming(this.nowProvider(), pagination);
  }

  async searchEvents(
    filters: EventSearchFilters,
    pagination: PaginationParams = {
      page: DEFAULT_EVENTS_PAGE,
      limit: DEFAULT_EVENTS_LIMIT,
    }
  ): Promise<PaginatedEventsResult> {
    return this.eventRepository.searchUpcoming(
      filters,
      this.nowProvider(),
      pagination
    );
  }

  async updateEvent(id: string, input: UpdateEventData): Promise<EventEntity> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw ERRORS.EVENT_NOT_FOUND;
    }

    if (input.eventStart !== undefined) {
      this.ensureFutureDate(input.eventStart);
    }

    if (input.eventCode !== undefined) {
      const eventWithCode = await this.eventRepository.findByEventCode(
        input.eventCode
      );
      if (eventWithCode && eventWithCode.id !== id) {
        throw ERRORS.EVENT_CODE_ALREADY_EXISTS;
      }
    }

    return this.eventRepository.update(id, input);
  }

  async deleteEvent(id: string): Promise<{ id: string }> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw ERRORS.EVENT_NOT_FOUND;
    }

    const storedImages = this.eventImageRepository
      ? await this.eventImageRepository.findByEventId(id)
      : [];

    await this.eventRepository.delete(id);

    if (this.imageStorageProvider && storedImages.length > 0) {
      await Promise.allSettled(
        storedImages.map((img) =>
          this.imageStorageProvider!.delete(img.storageKey)
        )
      );
    }

    return { id };
  }

  async addSeats(
    id: string,
    seats: number,
    ticketClassId?: string
  ): Promise<EventEntity> {
    return ticketClassId !== undefined
      ? this.eventRepository.addSeats(id, seats, ticketClassId)
      : this.eventRepository.addSeats(id, seats);
  }
}
