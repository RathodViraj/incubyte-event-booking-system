import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiClientError } from '../../../api/client';
import { ticketsApi } from '../../../api/ticketsApi';
import { Button } from '../../../components/Button';
import type {
  OwnedTicketItem,
  RecentRecipientSuggestion,
  RecipientSuggestion,
  SplitTicketsResponseData,
} from '../../../types/api';

interface SplitTicketsModalProps {
  bookingId: string;
  eventName: string;
  eventCode: string;
  currentUserEmail: string;
  ownedTickets: OwnedTicketItem[];
  onClose: () => void;
  onSplitSuccess: (result: SplitTicketsResponseData) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RECIPIENT_SEARCH_DEBOUNCE_MS = 500;

export function SplitTicketsModal({
  bookingId,
  eventName,
  eventCode,
  currentUserEmail,
  ownedTickets,
  onClose,
  onSplitSuccess,
}: SplitTicketsModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recentRecipients, setRecentRecipients] = useState<
    RecentRecipientSuggestion[]
  >([]);
  const [searchResults, setSearchResults] = useState<RecipientSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [step, setStep] = useState<'select' | 'confirm'>('select');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const skipSearchRef = useRef(false);

  const eligibleTickets = useMemo(
    () =>
      ownedTickets.filter(
        (t) => t.status === 'confirmed' && t.checkInStatus === 'not_checked_in'
      ),
    [ownedTickets]
  );

  useEffect(() => {
    const controller = new AbortController();
    ticketsApi
      .getRecentRecipients(controller.signal)
      .then((list) => setRecentRecipients(list))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }

    const trimmed = recipientEmail.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearching(true);
      ticketsApi
        .searchRecipients(trimmed, 8, controller.signal)
        .then((list) => setSearchResults(list))
        .catch(() => undefined)
        .finally(() => setIsSearching(false));
    }, RECIPIENT_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [recipientEmail]);

  const toggleTicket = (ticketId: string) => {
    setSelectedIds((prev) =>
      prev.includes(ticketId)
        ? prev.filter((id) => id !== ticketId)
        : [...prev, ticketId]
    );
    setValidationError(null);
  };

  const selectRecipient = (email: string) => {
    skipSearchRef.current = true;
    setRecipientEmail(email);
    setSearchResults([]);
    setIsSearching(false);
    setValidationError(null);
    setServerError(null);
  };

  const handleReview = () => {
    setValidationError(null);
    setServerError(null);

    if (selectedIds.length === 0) {
      setValidationError('Select at least one ticket to share.');
      return;
    }

    const normalized = recipientEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized)) {
      setValidationError('Please enter a valid recipient email address.');
      return;
    }

    if (normalized === currentUserEmail.trim().toLowerCase()) {
      setValidationError('You cannot share tickets with your own email.');
      return;
    }

    setStep('confirm');
  };

  const handleConfirmTransfer = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setServerError(null);
    try {
      const result = await ticketsApi.splitTickets(bookingId, {
        ticketIds: selectedIds,
        recipientEmail: recipientEmail.trim().toLowerCase(),
      });
      onSplitSuccess(result);
    } catch (error) {
      setServerError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to transfer tickets right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedSeats = eligibleTickets
    .filter((t) => selectedIds.includes(t.id))
    .map((t) => t.seatNumber);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Split tickets for ${eventName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
              {eventCode} · Split &amp; Share Tickets
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[var(--ink-primary)]">
              {eventName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close split tickets modal"
            className="rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 font-mono text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {(validationError || serverError) && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            {serverError ?? validationError}
          </div>
        )}

        {step === 'select' ? (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Select Tickets to Share
                </p>
                <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                  {selectedIds.length}{' '}
                  {selectedIds.length === 1 ? 'ticket' : 'tickets'} selected
                </span>
              </div>

              {eligibleTickets.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-xs text-[var(--ink-muted)]">
                  No eligible un-checked-in tickets are available to split.
                </p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {eligibleTickets.map((ticket) => (
                    <label
                      key={ticket.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
                        selectedIds.includes(ticket.id)
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/35'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(ticket.id)}
                          onChange={() => toggleTicket(ticket.id)}
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                        <span className="font-mono font-semibold text-[var(--ink-primary)]">
                          Seat #{ticket.seatNumber}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-subtle)]">
                        {ticket.ticketClassName}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {recentRecipients.length > 0 && (
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Recent Recipients (Last 3)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {recentRecipients.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => selectRecipient(rec.email)}
                      className={`rounded-full border px-3 py-1 font-mono text-xs transition-colors cursor-pointer ${
                        recipientEmail.trim().toLowerCase() === rec.email
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-[var(--ink-primary)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {rec.email}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="relative">
              <label
                htmlFor="split-recipient-email"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
              >
                Recipient Email
              </label>
              <input
                id="split-recipient-email"
                type="email"
                value={recipientEmail}
                onChange={(e) => {
                  skipSearchRef.current = false;
                  setRecipientEmail(e.target.value);
                  setValidationError(null);
                  setServerError(null);
                }}
                placeholder="Search registered user by email..."
                autoComplete="off"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
              />
              {isSearching && (
                <p className="mt-1 font-mono text-[10px] text-[var(--ink-subtle)]">
                  Searching registered accounts...
                </p>
              )}

              {searchResults.length > 0 && (
                <div className="mt-1.5 max-h-40 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] divide-y divide-[var(--border-hairline)] shadow-sm">
                  {searchResults.map((match) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => selectRecipient(match.email)}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-[var(--surface-subtle)] cursor-pointer"
                    >
                      <span className="font-medium text-[var(--ink-primary)]">
                        {match.email}
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        {match.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {recipientEmail.trim() && (
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-xs text-[var(--ink-muted)]">
                Selected recipient:{' '}
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  {recipientEmail.trim().toLowerCase()}
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={eligibleTickets.length === 0}
                onClick={handleReview}
              >
                Review &amp; Continue
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Confirm Ticket Transfer
              </p>
              <p className="text-sm text-[var(--ink-primary)]">
                You are transferring{' '}
                <span className="font-semibold">
                  {selectedIds.length}{' '}
                  {selectedIds.length === 1 ? 'ticket' : 'tickets'}
                </span>{' '}
                ({selectedSeats.map((s) => `Seat #${s}`).join(', ')}) to{' '}
                <span className="font-mono font-semibold">
                  {recipientEmail.trim().toLowerCase()}
                </span>
                .
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Your previous QR pass for these tickets will be immediately
                invalidated and a new QR pass will be issued to the recipient.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isSubmitting}
                onClick={() => {
                  setStep('select');
                  setServerError(null);
                }}
              >
                Back
              </Button>
              <Button
                type="button"
                isLoading={isSubmitting}
                loadingLabel="Transferring..."
                onClick={() => void handleConfirmTransfer()}
              >
                Confirm Transfer
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
