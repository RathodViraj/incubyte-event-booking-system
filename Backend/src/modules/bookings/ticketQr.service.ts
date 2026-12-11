import crypto from 'crypto';
import QRCode from 'qrcode';

export interface TicketQrPayload {
  v: 1;
  type: 'billet_ticket';
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  bookedAt: string;
  sig: string;
}

export interface TicketQrSourceInput {
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  bookedAt: Date | string;
}

export interface TicketQrBundle {
  qrPayload: TicketQrPayload;
  qrCodeDataUrl: string;
}

/**
 * Builds, signs, renders, and verifies ticket QR payloads.
 * Payloads omit user PII and include an HMAC-SHA256 signature for staff check-in.
 */
export class TicketQrService {
  constructor(
    private readonly secretProvider: () => string = () =>
      process.env.QR_SIGNING_SECRET ||
      process.env.JWT_SECRET ||
      'billet-dev-ticket-qr-signing-secret'
  ) {}

  private buildSigningInput(fields: Omit<TicketQrPayload, 'sig'>): string {
    return [
      fields.type,
      `v${fields.v}`,
      fields.bookingId,
      fields.eventId,
      fields.eventCode,
      fields.ticketClassId ?? '',
      fields.ticketClassName,
      String(fields.tickets),
      fields.bookedAt,
    ].join('|');
  }

  private signFields(fields: Omit<TicketQrPayload, 'sig'>): string {
    return crypto
      .createHmac('sha256', this.secretProvider())
      .update(this.buildSigningInput(fields))
      .digest('hex');
  }

  buildSignedQrPayload(input: TicketQrSourceInput): TicketQrPayload {
    const bookedAtIso = (
      input.bookedAt instanceof Date ? input.bookedAt : new Date(input.bookedAt)
    ).toISOString();

    const unsigned: Omit<TicketQrPayload, 'sig'> = {
      v: 1,
      type: 'billet_ticket',
      bookingId: input.bookingId,
      eventId: input.eventId,
      eventCode: input.eventCode,
      ticketClassId: input.ticketClassId,
      ticketClassName: input.ticketClassName,
      tickets: input.tickets,
      bookedAt: bookedAtIso,
    };

    return {
      ...unsigned,
      sig: this.signFields(unsigned),
    };
  }

  verifyQrPayload(rawPayload: string): TicketQrPayload | null {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawPayload);
    } catch {
      return null;
    }

    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    const candidate = parsed as Record<string, unknown>;
    if (
      candidate.v !== 1 ||
      candidate.type !== 'billet_ticket' ||
      typeof candidate.bookingId !== 'string' ||
      typeof candidate.eventId !== 'string' ||
      typeof candidate.eventCode !== 'string' ||
      (candidate.ticketClassId !== null &&
        typeof candidate.ticketClassId !== 'string') ||
      typeof candidate.ticketClassName !== 'string' ||
      typeof candidate.tickets !== 'number' ||
      !Number.isInteger(candidate.tickets) ||
      candidate.tickets <= 0 ||
      typeof candidate.bookedAt !== 'string' ||
      typeof candidate.sig !== 'string'
    ) {
      return null;
    }

    const unsigned: Omit<TicketQrPayload, 'sig'> = {
      v: 1,
      type: 'billet_ticket',
      bookingId: candidate.bookingId,
      eventId: candidate.eventId,
      eventCode: candidate.eventCode,
      ticketClassId: candidate.ticketClassId,
      ticketClassName: candidate.ticketClassName,
      tickets: candidate.tickets,
      bookedAt: candidate.bookedAt,
    };

    const expectedSig = this.signFields(unsigned);
    const providedBuf = Buffer.from(candidate.sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }

    return {
      ...unsigned,
      sig: candidate.sig,
    };
  }

  async generateQrDataUrl(payload: TicketQrPayload): Promise<string> {
    return QRCode.toDataURL(JSON.stringify(payload), {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#141311',
        light: '#FFFFFF',
      },
    });
  }

  async generateBookingQrBundle(
    input: TicketQrSourceInput
  ): Promise<TicketQrBundle> {
    const qrPayload = this.buildSignedQrPayload(input);
    const qrCodeDataUrl = await this.generateQrDataUrl(qrPayload);
    return { qrPayload, qrCodeDataUrl };
  }
}
