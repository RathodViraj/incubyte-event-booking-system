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

export interface IndividualTicketQrPayload {
  v: 2;
  type: 'billet_individual_ticket';
  ticketId: string;
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  seatNumber: number;
  qrVersion: number;
  sig: string;
}

export type VerifiedQrUnion =
  | { kind: 'booking'; payload: TicketQrPayload }
  | { kind: 'ticket'; payload: IndividualTicketQrPayload };

export interface TicketQrSourceInput {
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  tickets: number;
  bookedAt: Date | string;
}

export interface IndividualTicketQrSourceInput {
  ticketId: string;
  bookingId: string;
  eventId: string;
  eventCode: string;
  ticketClassId: string | null;
  ticketClassName: string;
  seatNumber: number;
  qrVersion: number;
}

export interface TicketQrBundle {
  qrPayload: TicketQrPayload;
  qrCodeDataUrl: string;
}

export interface IndividualTicketQrBundle {
  qrPayload: IndividualTicketQrPayload;
  qrCodeDataUrl: string;
}

/**
 * Builds, signs, renders, and verifies both consolidated booking QR payloads (v1)
 * and individual transferable ticket QR payloads (v2).
 * Payloads omit user PII and include an HMAC-SHA256 signature for staff check-in.
 */
export class TicketQrService {
  constructor(
    private readonly secretProvider: () => string = () =>
      process.env.QR_SIGNING_SECRET ||
      process.env.JWT_SECRET ||
      'billet-dev-ticket-qr-signing-secret'
  ) {}

  private buildBookingSigningInput(
    fields: Omit<TicketQrPayload, 'sig'>
  ): string {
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

  private buildIndividualTicketSigningInput(
    fields: Omit<IndividualTicketQrPayload, 'sig'>
  ): string {
    return [
      fields.type,
      `v${fields.v}`,
      fields.ticketId,
      fields.bookingId,
      fields.eventId,
      fields.eventCode,
      fields.ticketClassId ?? '',
      fields.ticketClassName,
      String(fields.seatNumber),
      String(fields.qrVersion),
    ].join('|');
  }

  private signInput(signingInput: string): string {
    return crypto
      .createHmac('sha256', this.secretProvider())
      .update(signingInput)
      .digest('hex');
  }

  private signaturesMatch(providedSig: string, expectedSig: string): boolean {
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    return (
      providedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(providedBuf, expectedBuf)
    );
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
      sig: this.signInput(this.buildBookingSigningInput(unsigned)),
    };
  }

  buildSignedTicketQrPayload(
    input: IndividualTicketQrSourceInput
  ): IndividualTicketQrPayload {
    const unsigned: Omit<IndividualTicketQrPayload, 'sig'> = {
      v: 2,
      type: 'billet_individual_ticket',
      ticketId: input.ticketId,
      bookingId: input.bookingId,
      eventId: input.eventId,
      eventCode: input.eventCode,
      ticketClassId: input.ticketClassId,
      ticketClassName: input.ticketClassName,
      seatNumber: input.seatNumber,
      qrVersion: input.qrVersion,
    };

    return {
      ...unsigned,
      sig: this.signInput(this.buildIndividualTicketSigningInput(unsigned)),
    };
  }

  verifyQrPayload(rawPayload: string): TicketQrPayload | null {
    const result = this.verifyAnyQrPayload(rawPayload);
    return result?.kind === 'booking' ? result.payload : null;
  }

  verifyIndividualTicketQrPayload(
    rawPayload: string
  ): IndividualTicketQrPayload | null {
    const result = this.verifyAnyQrPayload(rawPayload);
    return result?.kind === 'ticket' ? result.payload : null;
  }

  verifyAnyQrPayload(rawPayload: string): VerifiedQrUnion | null {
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

    if (candidate.v === 1 && candidate.type === 'billet_ticket') {
      if (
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

      const expectedSig = this.signInput(
        this.buildBookingSigningInput(unsigned)
      );
      if (!this.signaturesMatch(candidate.sig, expectedSig)) {
        return null;
      }

      return {
        kind: 'booking',
        payload: { ...unsigned, sig: candidate.sig },
      };
    }

    if (candidate.v === 2 && candidate.type === 'billet_individual_ticket') {
      if (
        typeof candidate.ticketId !== 'string' ||
        typeof candidate.bookingId !== 'string' ||
        typeof candidate.eventId !== 'string' ||
        typeof candidate.eventCode !== 'string' ||
        (candidate.ticketClassId !== null &&
          typeof candidate.ticketClassId !== 'string') ||
        typeof candidate.ticketClassName !== 'string' ||
        typeof candidate.seatNumber !== 'number' ||
        !Number.isInteger(candidate.seatNumber) ||
        candidate.seatNumber <= 0 ||
        typeof candidate.qrVersion !== 'number' ||
        !Number.isInteger(candidate.qrVersion) ||
        candidate.qrVersion < 1 ||
        typeof candidate.sig !== 'string'
      ) {
        return null;
      }

      const unsigned: Omit<IndividualTicketQrPayload, 'sig'> = {
        v: 2,
        type: 'billet_individual_ticket',
        ticketId: candidate.ticketId,
        bookingId: candidate.bookingId,
        eventId: candidate.eventId,
        eventCode: candidate.eventCode,
        ticketClassId: candidate.ticketClassId,
        ticketClassName: candidate.ticketClassName,
        seatNumber: candidate.seatNumber,
        qrVersion: candidate.qrVersion,
      };

      const expectedSig = this.signInput(
        this.buildIndividualTicketSigningInput(unsigned)
      );
      if (!this.signaturesMatch(candidate.sig, expectedSig)) {
        return null;
      }

      return {
        kind: 'ticket',
        payload: { ...unsigned, sig: candidate.sig },
      };
    }

    return null;
  }

  async generateQrDataUrl(
    payload: TicketQrPayload | IndividualTicketQrPayload
  ): Promise<string> {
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

  async generateIndividualTicketQrBundle(
    input: IndividualTicketQrSourceInput
  ): Promise<IndividualTicketQrBundle> {
    const qrPayload = this.buildSignedTicketQrPayload(input);
    const qrCodeDataUrl = await this.generateQrDataUrl(qrPayload);
    return { qrPayload, qrCodeDataUrl };
  }
}
