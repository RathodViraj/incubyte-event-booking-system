import { describe, expect, it, vi } from 'vitest';
import type { DownloadableTicket } from '../../types/api';
import {
  buildTicketFilename,
  downloadTicketImage,
  renderTicketToDataUrl,
  TICKET_CANVAS_HEIGHT,
  TICKET_CANVAS_WIDTH,
} from './ticketRenderer';

function createMockCanvasContext() {
  const fillTextCalls: string[] = [];
  const drawImageCalls: Array<{
    src: string;
    imageSmoothingEnabled: boolean;
  }> = [];

  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    quadraticCurveTo: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    setLineDash: vi.fn(),
    createLinearGradient: vi.fn(() => ({
      addColorStop: vi.fn(),
    })),
    measureText: vi.fn((text: string) => ({ width: text.length * 8 })),
    fillText: vi.fn((text: string) => {
      fillTextCalls.push(String(text));
    }),
    drawImage: vi.fn((img: { src?: string }) => {
      drawImageCalls.push({
        src: img.src ?? '',
        imageSmoothingEnabled: ctx.imageSmoothingEnabled,
      });
    }),
  };

  return { ctx, fillTextCalls, drawImageCalls };
}

function makeTicket(
  overrides: Partial<DownloadableTicket> = {}
): DownloadableTicket {
  const tickets = overrides.tickets ?? 1;
  return {
    bookingId: '11111111-2222-4333-8444-555555555555',
    eventId: 'evt-100',
    eventCode: 'SONIC-2027',
    eventName: 'Sonic Architecture Live',
    venue: 'Royal Albert Hall, London',
    category: 'concert',
    eventStart: '2027-08-20T19:00:00.000Z',
    googleMapsUrl: 'https://maps.google.com/?q=Royal+Albert+Hall',
    bookedAt: '2026-12-11T09:00:00.000Z',
    status: 'confirmed',
    ticketClassId: 'tc-vip',
    ticketClassName: 'VIP Front Row',
    tickets,
    unitPrice: 500,
    baseAmount: 500 * tickets,
    gstRate: 18,
    gstAmount: 90 * tickets,
    totalPrice: 590 * tickets,
    currency: 'INR',
    primaryImageUrl: '/api/uploads/events/evt-100/cover.png',
    qrPayload: {
      v: 1,
      type: 'billet_ticket',
      bookingId: '11111111-2222-4333-8444-555555555555',
      eventId: 'evt-100',
      eventCode: 'SONIC-2027',
      ticketClassId: 'tc-vip',
      ticketClassName: 'VIP Front Row',
      tickets,
      bookedAt: '2026-12-11T09:00:00.000Z',
      sig: 'b'.repeat(64),
    },
    qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoMockQr==',
    ...overrides,
  };
}

describe('ticketRenderer', () => {
  it('builds a clean filename from eventCode and bookingId', () => {
    const filename = buildTicketFilename({
      eventCode: 'SONIC 2027/LIVE',
      bookingId: '11111111-2222-4333-8444-555555555555',
    });

    expect(filename).toBe('billet-ticket-SONIC-2027-LIVE-11111111.png');
  });

  it('renders single-ticket pass at crisp resolution with metadata, primary image, GST breakdown, and sharp QR', async () => {
    const { ctx, fillTextCalls, drawImageCalls } = createMockCanvasContext();
    const toDataURL = vi.fn(() => 'data:image/png;base64,renderedPass==');
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL,
    } as unknown as HTMLCanvasElement;

    const loadImage = vi.fn(async (src: string) => {
      return { src, width: 640, height: 360 } as unknown as HTMLImageElement;
    });

    const ticket = makeTicket({ tickets: 1 });
    const dataUrl = await renderTicketToDataUrl(ticket, {
      createCanvas: () => mockCanvas,
      loadImage,
    });

    expect(dataUrl).toBe('data:image/png;base64,renderedPass==');
    expect(mockCanvas.width).toBe(TICKET_CANVAS_WIDTH);
    expect(mockCanvas.height).toBe(TICKET_CANVAS_HEIGHT);
    expect(TICKET_CANVAS_WIDTH).toBeGreaterThanOrEqual(1200);
    expect(TICKET_CANVAS_HEIGHT).toBeGreaterThanOrEqual(600);

    expect(loadImage).toHaveBeenCalledTimes(2);
    expect(drawImageCalls.some((d) => d.src === ticket.qrCodeDataUrl)).toBe(
      true
    );
    const qrDraw = drawImageCalls.find((d) => d.src === ticket.qrCodeDataUrl);
    expect(qrDraw?.imageSmoothingEnabled).toBe(false);
    expect(drawImageCalls.some((d) => d.src.includes('/api/uploads/'))).toBe(
      true
    );

    const renderedText = fillTextCalls.join(' | ');
    expect(renderedText).toContain('Sonic Architecture Live');
    expect(renderedText).toContain('SONIC-2027');
    expect(renderedText).toContain('Royal Albert Hall, London');
    expect(renderedText).toContain('VIP Front Row');
    expect(renderedText).toContain('1 Ticket');
    expect(renderedText).toContain('₹590.00');
    expect(renderedText).toContain('GST (18%)');
    expect(renderedText).toContain(ticket.bookingId);
  });

  it('downloads only ONE consolidated PNG image for a 10-ticket booking', async () => {
    const { ctx, fillTextCalls } = createMockCanvasContext();
    const toDataURL = vi.fn(() => 'data:image/png;base64,multiTicketPass==');
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL,
    } as unknown as HTMLCanvasElement;

    const loadImage = vi.fn(async (src: string) => {
      return { src, width: 320, height: 320 } as unknown as HTMLImageElement;
    });

    const clickSpy = vi.fn();
    const originalCreateElement = document.createElement.bind(document);
    const captured: { anchor: HTMLAnchorElement | null } = { anchor: null };
    const createElementSpy = vi
      .spyOn(document, 'createElement')
      .mockImplementation((tagName: string) => {
        const el = originalCreateElement(tagName);
        if (tagName.toLowerCase() === 'a') {
          captured.anchor = el as HTMLAnchorElement;
          el.click = clickSpy;
        }
        return el;
      });

    const ticket = makeTicket({ tickets: 10 });
    const filename = await downloadTicketImage(ticket, {
      createCanvas: () => mockCanvas,
      loadImage,
    });

    createElementSpy.mockRestore();

    expect(filename).toBe('billet-ticket-SONIC-2027-11111111.png');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(captured.anchor?.getAttribute('download')).toBe(filename);
    expect(captured.anchor?.getAttribute('href')).toBe(
      'data:image/png;base64,multiTicketPass=='
    );

    const renderedText = fillTextCalls.join(' | ');
    expect(renderedText).toContain('10 Tickets');
    expect(renderedText).toContain('₹5,900.00');
  });

  it('falls back cleanly when primary event image fails to load or is null', async () => {
    const { ctx, fillTextCalls } = createMockCanvasContext();
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL: vi.fn(() => 'data:image/png;base64,fallbackPass=='),
    } as unknown as HTMLCanvasElement;

    const loadImage = vi.fn(async (src: string) => {
      if (src.includes('/api/uploads/')) {
        throw new Error('Failed to load remote artwork');
      }
      return { src, width: 320, height: 320 } as unknown as HTMLImageElement;
    });

    const ticket = makeTicket();
    const dataUrl = await renderTicketToDataUrl(ticket, {
      createCanvas: () => mockCanvas,
      loadImage,
    });

    expect(dataUrl).toBe('data:image/png;base64,fallbackPass==');
    expect(fillTextCalls.join(' | ')).toContain('Sonic Architecture Live');
  });

  it('loads external Cloudinary HTTPS primaryImageUrl verbatim with crossOrigin enabled', async () => {
    const { ctx, drawImageCalls } = createMockCanvasContext();
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toDataURL: vi.fn(() => 'data:image/png;base64,cloudPass=='),
    } as unknown as HTMLCanvasElement;

    const loadImage = vi.fn(async (src: string) => {
      return { src, width: 800, height: 450 } as unknown as HTMLImageElement;
    });

    const cloudUrl =
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/billet/events/evt-100/cover.png';
    const ticket = makeTicket({ primaryImageUrl: cloudUrl });

    const dataUrl = await renderTicketToDataUrl(ticket, {
      createCanvas: () => mockCanvas,
      loadImage,
    });

    expect(dataUrl).toBe('data:image/png;base64,cloudPass==');
    expect(loadImage).toHaveBeenCalledWith(cloudUrl, true);
    expect(drawImageCalls.some((d) => d.src === cloudUrl)).toBe(true);
  });
});
