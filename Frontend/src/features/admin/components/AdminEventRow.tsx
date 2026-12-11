import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button';
import { CalendarIcon, MapPinIcon } from '../../../components/Icons';
import type { EventItem } from '../../../types/api';
import { formatCurrency, formatEventDateTime } from '../../../utils/formatters';
import { validateAddSeats } from '../adminEventValidation';

interface AdminEventRowProps {
  event: EventItem;
  isBusy: boolean;
  onEdit: (event: EventItem) => void;
  onAddSeats: (
    eventId: string,
    seats: number,
    ticketClassId?: string
  ) => Promise<void>;
  onDelete: (eventId: string) => Promise<void>;
}

export function AdminEventRow({
  event,
  isBusy,
  onEdit,
  onAddSeats,
  onDelete,
}: AdminEventRowProps) {
  const classes = event.ticketClasses ?? [];
  const [seatsInput, setSeatsInput] = useState('10');
  const [selectedClassId, setSelectedClassId] = useState<string>(
    classes[0]?.id ?? ''
  );
  const [seatsError, setSeatsError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const { date, time } = formatEventDateTime(event.eventStart);
  const activeClassId =
    classes.find((tc) => tc.id === selectedClassId)?.id ?? classes[0]?.id;

  const handleAddSeatsSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isBusy) return;

    const validation = validateAddSeats(seatsInput);
    setSeatsError(validation);
    if (validation) return;

    if (activeClassId) {
      await onAddSeats(event.id, Number(seatsInput), activeClassId);
    } else {
      await onAddSeats(event.id, Number(seatsInput));
    }
  };

  return (
    <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold tracking-wider text-[var(--accent)]">
              {event.eventCode}
            </span>
            <span className="text-[var(--border-strong)]">/</span>
            <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              {event.category}
            </span>
            <span className="rounded-full border border-[var(--border-hairline)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
              {event.availableSeats} seats
            </span>
            <span className="font-mono text-xs font-semibold text-[var(--ink-muted)]">
              {classes.length > 1
                ? `From ${formatCurrency(event.ticketPrice)}`
                : formatCurrency(event.ticketPrice)}
            </span>
            {(event.gstRate ?? 0) > 0 && (
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
                GST {event.gstRate}%
              </span>
            )}
          </div>

          <h2 className="font-display text-xl font-bold tracking-tight text-[var(--ink-primary)]">
            {event.name}
          </h2>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="h-3.5 w-3.5 text-[var(--ink-subtle)]" />
              {event.googleMapsUrl ? (
                <a
                  href={event.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-dotted underline-offset-4 hover:text-[var(--accent)]"
                >
                  {event.venue}
                </a>
              ) : (
                event.venue
              )}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <CalendarIcon className="h-3.5 w-3.5 text-[var(--ink-subtle)]" />
              {date}
              {time ? ` · ${time}` : ''}
            </span>
          </div>

          {classes.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {classes.map((tc) => (
                <span
                  key={tc.id}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-1 font-mono text-[11px] text-[var(--ink-muted)]"
                >
                  {tc.name}: {formatCurrency(tc.price)} ({tc.availableSeats})
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 lg:pt-0">
          <form
            onSubmit={handleAddSeatsSubmit}
            noValidate
            className="flex flex-wrap items-center gap-2"
          >
            {classes.length > 1 && (
              <select
                aria-label={`Select ticket class for ${event.eventCode}`}
                value={activeClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-2 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                {classes.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="number"
              min="1"
              step="1"
              aria-label={`Add seats for ${event.eventCode}`}
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                if (seatsError) setSeatsError(null);
              }}
              className="w-20 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-2 text-center font-mono text-xs font-semibold text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={isBusy}
              className="px-3.5 py-2 text-xs"
            >
              Add Seats
            </Button>
          </form>

          <Button
            type="button"
            variant="secondary"
            disabled={isBusy}
            onClick={() => onEdit(event)}
            className="px-3.5 py-2 text-xs"
          >
            Edit
          </Button>

          {confirmingDelete ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isBusy}
                onClick={() => setConfirmingDelete(false)}
                className="px-3 py-2 text-xs"
              >
                Keep
              </Button>
              <Button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await onDelete(event.id);
                  setConfirmingDelete(false);
                }}
                className="px-3.5 py-2 text-xs bg-rose-600 hover:bg-rose-700"
              >
                Confirm Delete
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={isBusy}
              onClick={() => setConfirmingDelete(true)}
              className="px-3.5 py-2 text-xs border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
            >
              Delete
            </Button>
          )}
        </div>
      </div>

      {seatsError && (
        <p
          role="alert"
          className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400"
        >
          {seatsError}
        </p>
      )}
    </article>
  );
}
