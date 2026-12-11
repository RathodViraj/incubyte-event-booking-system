import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../../api/client';
import { eventsApi } from '../../../api/eventsApi';
import type { EventImage } from '../../../types/api';
import { EventImageCarousel } from './EventImageCarousel';

const sampleImages: EventImage[] = [
  {
    id: 'img-1',
    eventId: 'evt-1',
    url: '/api/uploads/events/evt-1/primary.png',
    originalFilename: 'primary.png',
    mimeType: 'image/png',
    sizeBytes: 1200,
    isPrimary: true,
    sortOrder: 0,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'img-2',
    eventId: 'evt-1',
    url: '/api/uploads/events/evt-1/stage.jpg',
    originalFilename: 'stage.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 2400,
    isPrimary: false,
    sortOrder: 1,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'img-3',
    eventId: 'evt-1',
    url: '/api/uploads/events/evt-1/crowd.webp',
    originalFilename: 'crowd.webp',
    mimeType: 'image/webp',
    sizeBytes: 3100,
    isPrimary: false,
    sortOrder: 2,
    createdAt: '',
    updatedAt: '',
  },
];

describe('EventImageCarousel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches images via eventsApi.getEventImages, shows primary image first, and slides between images', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'evt-1',
      images: sampleImages,
      primaryImage: sampleImages[0],
    });

    render(<EventImageCarousel eventId="evt-1" eventName="Summit" />);

    expect(await screen.findByText('1 / 3')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledWith('evt-1', expect.any(AbortSignal));
    expect(screen.getByText(/primary/i)).toBeInTheDocument();

    const track = screen.getByTestId('event-carousel-track');
    expect(track).toHaveStyle({ transform: 'translateX(-0%)' });

    await user.click(screen.getByRole('button', { name: /next image/i }));
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    expect(track).toHaveStyle({ transform: 'translateX(-100%)' });

    await user.click(screen.getByRole('button', { name: /view image 3/i }));
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(track).toHaveStyle({ transform: 'translateX(-200%)' });

    await user.click(screen.getByRole('button', { name: /previous image/i }));
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
  });

  it('shows loading state while fetching and handles API errors cleanly', async () => {
    let rejectFn!: (err: unknown) => void;
    vi.spyOn(eventsApi, 'getEventImages').mockReturnValue(
      new Promise((_res, rej) => {
        rejectFn = rej;
      })
    );

    render(<EventImageCarousel eventId="evt-1" eventName="Summit" />);

    expect(screen.getByLabelText(/loading event images/i)).toBeInTheDocument();

    rejectFn(new ApiClientError('Image service offline', 500, 10004));

    await waitFor(() => {
      expect(
        screen.getByText(/unable to load event images/i)
      ).toBeInTheDocument();
    });
  });

  it('renders nothing broken when event has no images', async () => {
    vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'evt-1',
      images: [],
      primaryImage: null,
    });

    const { container } = render(
      <EventImageCarousel eventId="evt-1" eventName="Summit" />
    );

    await waitFor(() => {
      expect(
        screen.queryByLabelText(/loading event images/i)
      ).not.toBeInTheDocument();
    });
    expect(container.querySelector('img')).toBeNull();
  });

  it('renders external Cloudinary CDN image URLs directly without API origin prefix', async () => {
    const cloudImage: EventImage = {
      id: 'img-cloud-1',
      eventId: 'evt-cloud',
      url: 'https://res.cloudinary.com/demo-cloud/image/upload/v170000/billet/events/evt-cloud/hero.jpg',
      originalFilename: 'hero.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 5120,
      isPrimary: true,
      sortOrder: 0,
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'evt-cloud',
      images: [cloudImage],
      primaryImage: cloudImage,
    });

    render(<EventImageCarousel eventId="evt-cloud" eventName="Cloud Fest" />);

    const img = await screen.findByAltText('Cloud Fest — image 1');
    expect(img).toHaveAttribute('src', cloudImage.url);
  });
});
