import type {
  RecentRecipientSuggestion,
  ReceivedTicketGroup,
  RecipientSuggestion,
  SplitTicketsRequest,
  SplitTicketsResponseData,
  TicketTransferRecord,
} from '../types/api';
import { apiRequest } from './client';

export const ticketsApi = {
  splitTickets(
    bookingId: string,
    payload: SplitTicketsRequest
  ): Promise<SplitTicketsResponseData> {
    return apiRequest<SplitTicketsResponseData>(
      `/bookings/${bookingId}/split`,
      {
        method: 'POST',
        body: payload,
      }
    );
  },

  async searchRecipients(
    query: string,
    limit = 8,
    signal?: AbortSignal
  ): Promise<RecipientSuggestion[]> {
    const params = new URLSearchParams({
      q: query.trim(),
      limit: String(limit),
    });
    const data = await apiRequest<{ recipients: RecipientSuggestion[] }>(
      `/tickets/recipients/search?${params.toString()}`,
      { signal }
    );
    return data.recipients;
  },

  async getRecentRecipients(
    signal?: AbortSignal
  ): Promise<RecentRecipientSuggestion[]> {
    const data = await apiRequest<{ recipients: RecentRecipientSuggestion[] }>(
      '/tickets/recipients/recent',
      { signal }
    );
    return data.recipients;
  },

  async getSentTransfers(
    signal?: AbortSignal
  ): Promise<TicketTransferRecord[]> {
    const data = await apiRequest<{ transfers: TicketTransferRecord[] }>(
      '/tickets/transfers/sent',
      { signal }
    );
    return data.transfers;
  },

  async getReceivedTransfers(
    signal?: AbortSignal
  ): Promise<TicketTransferRecord[]> {
    const data = await apiRequest<{ transfers: TicketTransferRecord[] }>(
      '/tickets/transfers/received',
      { signal }
    );
    return data.transfers;
  },

  async getReceivedTicketGroups(
    signal?: AbortSignal
  ): Promise<ReceivedTicketGroup[]> {
    const data = await apiRequest<{
      receivedTicketGroups: ReceivedTicketGroup[];
    }>('/tickets/received', { signal });
    return data.receivedTicketGroups;
  },
};
