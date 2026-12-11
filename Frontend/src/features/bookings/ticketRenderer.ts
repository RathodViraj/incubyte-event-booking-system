import { resolveAssetUrl } from '../../api/client';
import type { DownloadableTicket } from '../../types/api';
import {
  formatCurrency,
  formatEventDateTime,
  formatTimestamp,
} from '../../utils/formatters';

export const TICKET_CANVAS_WIDTH = 1400;
export const TICKET_CANVAS_HEIGHT = 660;

export interface TicketRenderDependencies {
  createCanvas?: () => HTMLCanvasElement;
  loadImage?: (src: string, crossOrigin?: boolean) => Promise<HTMLImageElement>;
}

function defaultCreateCanvas(): HTMLCanvasElement {
  return document.createElement('canvas');
}

function defaultLoadImage(
  src: string,
  crossOrigin = false
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let clipped = text;
  while (
    clipped.length > 3 &&
    ctx.measureText(`${clipped}…`).width > maxWidth
  ) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  const srcWidth = img.width || width;
  const srcHeight = img.height || height;
  const scale = Math.max(width / srcWidth, height / srcHeight);
  const drawWidth = srcWidth * scale;
  const drawHeight = srcHeight * scale;
  const offsetX = x + (width - drawWidth) / 2;
  const offsetY = y + (height - drawHeight) / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
  ctx.restore();
}

function drawFallbackBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
): void {
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
  gradient.addColorStop(0, '#181715');
  gradient.addColorStop(1, '#2B2723');
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, width, height);

  ctx.save();
  ctx.strokeStyle = 'rgba(224, 67, 38, 0.32)';
  ctx.lineWidth = 2;
  for (let offset = -120; offset < width + 120; offset += 48) {
    ctx.beginPath();
    ctx.moveTo(x + offset, y + height);
    ctx.lineTo(x + offset + 140, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTicketPass(
  ctx: CanvasRenderingContext2D,
  ticket: DownloadableTicket,
  qrImage: HTMLImageElement,
  coverImage: HTMLImageElement | null
): void {
  const width = TICKET_CANVAS_WIDTH;
  const height = TICKET_CANVAS_HEIGHT;
  const seamX = 960;

  // Outer canvas background & main cardstock body
  ctx.fillStyle = '#EAE5DA';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  drawRoundedRectPath(ctx, 16, 16, width - 32, height - 32, 28);
  ctx.fillStyle = '#FBF9F4';
  ctx.fill();
  ctx.strokeStyle = '#141311';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Right stub subtle surface tint
  ctx.save();
  drawRoundedRectPath(ctx, 16, 16, width - 32, height - 32, 28);
  ctx.clip();
  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(seamX, 16, width - 16 - seamX, height - 32);
  ctx.restore();

  // Primary Event Artwork Banner
  const bannerX = 44;
  const bannerY = 44;
  const bannerW = seamX - 88;
  const bannerH = 204;

  ctx.save();
  drawRoundedRectPath(ctx, bannerX, bannerY, bannerW, bannerH, 18);
  ctx.clip();

  if (coverImage) {
    drawCoverImage(ctx, coverImage, bannerX, bannerY, bannerW, bannerH);
  } else {
    drawFallbackBanner(ctx, bannerX, bannerY, bannerW, bannerH);
  }

  const scrim = ctx.createLinearGradient(0, bannerY, 0, bannerY + bannerH);
  scrim.addColorStop(0, 'rgba(20, 19, 17, 0.25)');
  scrim.addColorStop(1, 'rgba(20, 19, 17, 0.86)');
  ctx.fillStyle = scrim;
  ctx.fillRect(bannerX, bannerY, bannerW, bannerH);

  // Top badges inside artwork
  drawRoundedRectPath(ctx, bannerX + 20, bannerY + 18, 250, 30, 15);
  ctx.fillStyle = 'rgba(251, 249, 244, 0.94)';
  ctx.fill();
  ctx.fillStyle = '#141311';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `BILLET PASS · ${ticket.category.toUpperCase()}`,
    bannerX + 34,
    bannerY + 37
  );

  drawRoundedRectPath(ctx, bannerX + bannerW - 210, bannerY + 18, 190, 30, 15);
  ctx.fillStyle = '#E04326';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(
    fitText(ctx, ticket.eventCode, 170),
    bannerX + bannerW - 115,
    bannerY + 37
  );

  // Event Title over artwork scrim
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FBF9F4';
  ctx.font = 'bold 34px "Bricolage Grotesque", "DM Sans", sans-serif';
  ctx.fillText(
    fitText(ctx, ticket.eventName, bannerW - 44),
    bannerX + 22,
    bannerY + bannerH - 28
  );
  ctx.restore();

  // Metadata Columns
  const { date, time } = formatEventDateTime(ticket.eventStart);
  const col1X = 48;
  const col2X = 508;
  const colMaxW = 420;

  const drawField = (
    label: string,
    value: string,
    x: number,
    y: number,
    maxW: number,
    mono = false
  ) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6E6960';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(label, x, y);

    ctx.fillStyle = '#141311';
    ctx.font = mono
      ? 'bold 16px "JetBrains Mono", monospace'
      : 'bold 19px "DM Sans", sans-serif';
    ctx.fillText(fitText(ctx, value, maxW), x, y + 26);
  };

  drawField('VENUE & LOCATION', ticket.venue, col1X, 286, colMaxW);
  drawField(
    'EVENT DATE & TIME',
    time ? `${date} · ${time}` : date,
    col2X,
    286,
    colMaxW
  );

  const ticketLabel = `${ticket.tickets} ${ticket.tickets === 1 ? 'Ticket' : 'Tickets'}`;
  drawField(
    'TICKET CLASS & QUANTITY',
    `${ticket.ticketClassName} · ${ticketLabel}`,
    col1X,
    364,
    colMaxW
  );
  drawField(
    'BOOKED DATE & TIME',
    formatTimestamp(ticket.bookedAt),
    col2X,
    364,
    colMaxW
  );

  drawField(
    'BOOKING REFERENCE ID',
    ticket.bookingId,
    col1X,
    442,
    seamX - 96,
    true
  );

  // Pricing & GST Ledger Box
  const ledgerX = 44;
  const ledgerY = 500;
  const ledgerW = seamX - 88;
  const ledgerH = 116;

  ctx.save();
  drawRoundedRectPath(ctx, ledgerX, ledgerY, ledgerW, ledgerH, 16);
  ctx.fillStyle = '#F0EBE0';
  ctx.fill();
  ctx.strokeStyle = '#D5CFC2';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#6E6960';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText('PRICING & TAX BREAKDOWN (INR)', ledgerX + 24, ledgerY + 34);

  ctx.fillStyle = '#141311';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(
    `Base ${formatCurrency(ticket.baseAmount)} + GST (${ticket.gstRate}%) ${formatCurrency(ticket.gstAmount)}`,
    ledgerX + 24,
    ledgerY + 66
  );

  ctx.fillStyle = '#5C5852';
  ctx.font = '14px "JetBrains Mono", monospace';
  ctx.fillText(
    `${ticketLabel} × ${formatCurrency(ticket.unitPrice)} · 1 Consolidated Pass`,
    ledgerX + 24,
    ledgerY + 94
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6E6960';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText('TOTAL PAID (INR)', ledgerX + ledgerW - 24, ledgerY + 34);

  ctx.fillStyle = '#141311';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(
    formatCurrency(ticket.totalPrice),
    ledgerX + ledgerW - 24,
    ledgerY + 86
  );

  // Perforation seam & ticket notches
  ctx.save();
  ctx.strokeStyle = '#B8B1A3';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(seamX, 40);
  ctx.lineTo(seamX, height - 40);
  ctx.stroke();
  ctx.restore();

  for (const notchY of [16, height - 16]) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(seamX, notchY, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#EAE5DA';
    ctx.fill();
    ctx.strokeStyle = '#141311';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Right QR Admit Stub
  const stubCenterX = seamX + (width - 16 - seamX) / 2;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E04326';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText('SCAN AT VENUE GATE', stubCenterX, 74);

  ctx.fillStyle = '#5C5852';
  ctx.font = '13px "DM Sans", sans-serif';
  ctx.fillText('Verified digital entry pass', stubCenterX, 98);

  // Crisp quiet-zone frame around QR
  const qrFrameSize = 292;
  const qrFrameX = stubCenterX - qrFrameSize / 2;
  const qrFrameY = 122;

  ctx.save();
  drawRoundedRectPath(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#141311';
  ctx.lineWidth = 2;
  ctx.stroke();

  const qrPadding = 18;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    qrImage,
    qrFrameX + qrPadding,
    qrFrameY + qrPadding,
    qrFrameSize - qrPadding * 2,
    qrFrameSize - qrPadding * 2
  );
  ctx.restore();

  // Admission pill below QR
  const admitPillW = 260;
  const admitPillX = stubCenterX - admitPillW / 2;
  ctx.save();
  drawRoundedRectPath(ctx, admitPillX, 444, admitPillW, 42, 21);
  ctx.fillStyle = '#141311';
  ctx.fill();
  ctx.fillStyle = '#FBF9F4';
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText(
    `ADMITS ${ticket.tickets} ${ticket.tickets === 1 ? 'GUEST' : 'GUESTS'}`,
    stubCenterX,
    470
  );
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#141311';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText(
    fitText(ctx, `${ticket.eventCode} · ${ticket.ticketClassName}`, 340),
    stubCenterX,
    522
  );

  ctx.fillStyle = '#5C5852';
  ctx.font = '13px "JetBrains Mono", monospace';
  const shortRef = `${ticket.bookingId.slice(0, 8).toUpperCase()}-${ticket.bookingId.slice(-4).toUpperCase()}`;
  ctx.fillText(`REF: ${shortRef}`, stubCenterX, 552);

  ctx.fillStyle = '#7A746A';
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.fillText('ONE PASS COVERS ENTIRE PARTY', stubCenterX, 594);
}

export function buildTicketFilename(
  ticket: Pick<DownloadableTicket, 'eventCode' | 'bookingId'>
): string {
  const safeCode = ticket.eventCode
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const shortBooking = ticket.bookingId.slice(0, 8) || 'pass';
  return `billet-ticket-${safeCode || 'event'}-${shortBooking}.png`;
}

export async function renderTicketToDataUrl(
  ticket: DownloadableTicket,
  deps: TicketRenderDependencies = {}
): Promise<string> {
  const createCanvas = deps.createCanvas ?? defaultCreateCanvas;
  const loadImage = deps.loadImage ?? defaultLoadImage;

  const canvas = createCanvas();
  canvas.width = TICKET_CANVAS_WIDTH;
  canvas.height = TICKET_CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas rendering context.');
  }

  const qrImage = await loadImage(ticket.qrCodeDataUrl, false);

  let coverImage: HTMLImageElement | null = null;
  if (ticket.primaryImageUrl) {
    try {
      const resolvedUrl = resolveAssetUrl(ticket.primaryImageUrl);
      coverImage = await loadImage(resolvedUrl, true);
    } catch {
      coverImage = null;
    }
  }

  drawTicketPass(ctx, ticket, qrImage, coverImage);

  try {
    return canvas.toDataURL('image/png');
  } catch {
    if (coverImage) {
      drawTicketPass(ctx, ticket, qrImage, null);
      return canvas.toDataURL('image/png');
    }
    throw new Error('Failed to export rendered ticket image.');
  }
}

export async function downloadTicketImage(
  ticket: DownloadableTicket,
  deps: TicketRenderDependencies = {}
): Promise<string> {
  const dataUrl = await renderTicketToDataUrl(ticket, deps);
  const filename = buildTicketFilename(ticket);

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return filename;
}
