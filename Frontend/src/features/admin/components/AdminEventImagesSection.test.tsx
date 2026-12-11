import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsApi } from '../../../api/eventsApi';
import type { EventImage } from '../../../types/api';
import { AdminEventImagesSection } from './AdminEventImagesSection';

describe('AdminEventImagesSection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:preview-url'),
      revokeObjectURL: vi.fn(),
    });
  });

  it('shows previews and PRIMARY badge on first staged image in create mode, enforcing max 3 images', async () => {
    const user = userEvent.setup();
    const onStagedChange = vi.fn();

    render(
      <AdminEventImagesSection
        mode="create"
        stagedFiles={[]}
        onStagedFilesChange={onStagedChange}
      />
    );

    const input = screen.getByLabelText(/upload event images/i);
    const f1 = new File(['a'], 'cover.png', { type: 'image/png' });
    const f2 = new File(['b'], 'stage.jpg', { type: 'image/jpeg' });
    const f3 = new File(['c'], 'crowd.webp', { type: 'image/webp' });
    const f4 = new File(['d'], 'extra.png', { type: 'image/png' });

    await user.upload(input, [f1, f2, f3, f4]);

    expect(
      await screen.findByText(/at most 3 images are allowed/i)
    ).toBeInTheDocument();
    expect(onStagedChange).not.toHaveBeenCalled();

    await user.upload(input, [f1, f2]);
    expect(onStagedChange).toHaveBeenCalledWith([f1, f2]);
  });

  it('renders staged previews with Primary badge on the first image', () => {
    const f1 = new File(['a'], 'cover.png', { type: 'image/png' });
    const f2 = new File(['b'], 'stage.jpg', { type: 'image/jpeg' });

    render(
      <AdminEventImagesSection
        mode="create"
        stagedFiles={[f1, f2]}
        onStagedFilesChange={vi.fn()}
      />
    );

    expect(screen.getByText('cover.png')).toBeInTheDocument();
    expect(screen.getByText('stage.jpg')).toBeInTheDocument();
    expect(screen.getAllByText(/^primary$/i)).toHaveLength(1);
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('loads, uploads, replaces, and deletes images in edit mode', async () => {
    const user = userEvent.setup();
    const existingImages: EventImage[] = [
      {
        id: 'img-1',
        eventId: 'evt-1',
        url: '/api/uploads/events/evt-1/1.png',
        originalFilename: '1.png',
        mimeType: 'image/png',
        sizeBytes: 1000,
        isPrimary: true,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'img-2',
        eventId: 'evt-1',
        url: '/api/uploads/events/evt-1/2.jpg',
        originalFilename: '2.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1200,
        isPrimary: false,
        sortOrder: 1,
        createdAt: '',
        updatedAt: '',
      },
    ];

    vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'evt-1',
      images: existingImages,
      primaryImage: existingImages[0],
    });
    const replaceSpy = vi
      .spyOn(eventsApi, 'replaceEventImage')
      .mockResolvedValue({
        image: { ...existingImages[0], originalFilename: 'new-cover.png' },
        images: [
          { ...existingImages[0], originalFilename: 'new-cover.png' },
          existingImages[1],
        ],
        primaryImage: {
          ...existingImages[0],
          originalFilename: 'new-cover.png',
        },
      });
    const deleteSpy = vi
      .spyOn(eventsApi, 'deleteEventImage')
      .mockResolvedValue({
        deletedImageId: 'img-1',
        images: [{ ...existingImages[1], isPrimary: true }],
        primaryImage: { ...existingImages[1], isPrimary: true },
      });

    render(
      <AdminEventImagesSection
        mode="edit"
        eventId="evt-1"
        stagedFiles={[]}
        onStagedFilesChange={vi.fn()}
      />
    );

    expect(await screen.findByText('1.png')).toBeInTheDocument();
    expect(screen.getByText('2.jpg')).toBeInTheDocument();

    const replaceInput = screen.getByLabelText(/replace image 1\.png/i);
    const replacementFile = new File(['z'], 'new-cover.png', {
      type: 'image/png',
    });
    await user.upload(replaceInput, replacementFile);

    await waitFor(() => {
      expect(replaceSpy).toHaveBeenCalledWith(
        'evt-1',
        'img-1',
        replacementFile
      );
    });
    expect(await screen.findByText('new-cover.png')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /remove image new-cover\.png/i })
    );
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('evt-1', 'img-1');
    });
    expect(screen.queryByText('new-cover.png')).not.toBeInTheDocument();
  });

  it('renders Cloudinary CDN URLs cleanly and displays sync status while uploading', async () => {
    const user = userEvent.setup();
    const cloudUrl =
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/billet/events/evt-9/cloud.webp';

    vi.spyOn(eventsApi, 'getEventImages').mockResolvedValue({
      eventId: 'evt-9',
      images: [],
      primaryImage: null,
    });

    let resolveUpload!: (val: {
      eventId: string;
      images: EventImage[];
      primaryImage: EventImage | null;
    }) => void;
    vi.spyOn(eventsApi, 'uploadEventImages').mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve;
      })
    );

    render(
      <AdminEventImagesSection
        mode="edit"
        eventId="evt-9"
        stagedFiles={[]}
        onStagedFilesChange={vi.fn()}
      />
    );

    expect(
      await screen.findByText(/no images uploaded yet/i)
    ).toBeInTheDocument();

    const file = new File(['webp'], 'cloud.webp', { type: 'image/webp' });
    await user.upload(screen.getByLabelText(/upload event images/i), [file]);

    expect(
      await screen.findByText(/syncing event images with storage/i)
    ).toBeInTheDocument();

    const uploadedImage: EventImage = {
      id: 'img-cloud-9',
      eventId: 'evt-9',
      url: cloudUrl,
      originalFilename: 'cloud.webp',
      mimeType: 'image/webp',
      sizeBytes: 1024,
      isPrimary: true,
      sortOrder: 0,
      createdAt: '',
      updatedAt: '',
    };

    resolveUpload({
      eventId: 'evt-9',
      images: [uploadedImage],
      primaryImage: uploadedImage,
    });

    const previewImg = await screen.findByAltText('cloud.webp');
    expect(previewImg).toHaveAttribute('src', cloudUrl);
    expect(
      screen.queryByText(/syncing event images with storage/i)
    ).not.toBeInTheDocument();
  });
});
