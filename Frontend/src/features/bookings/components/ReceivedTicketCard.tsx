import { Button } from '../../../components/Button';
import { CalendarIcon, MapPinIcon } from '../../../components/Icons';
import type { ReceivedTicketGroup } from '../../../types/api';
import {
  formatEventDateTime,
  formatTimestamp,
} from '../../../utils/formatters';

interface ReceivedTicketCardProps {
  group: ReceivedTicketGroup;
  nowMs?: number;
  onSelectShare?: (group: ReceivedTicketGroup) => void;
}

export function ReceivedTicketCard({
  group,
  nowMs = Date.now(),
  onSelectShare,
}: ReceivedTicketCardProps) {
  const { date, time } = formatEventDateTime(group.event.eventStart);
  const startMs = Date.parse(group.event.eventStart);
  const hasStarted = !Number.isNaN(startMs) && startMs <= nowMs;
  const eligibleForReshare = group.ownedTickets.some(
    (t) => t.status === 'confirmed' && t.checkInStatus === 'not_checked_in'
  );
  const canShare =
    group.status === 'confirmed' && !hasStarted && eligibleForReshare;

  return (
    <article className="rounded-2xl border border-sky-500/30 bg-[var(--surface-elevated)] p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              Received via Share
            </span>
            <span className="font-mono text-xs font-semibold text-[var(--accent)]">
              {group.event.eventCode}
            </span>
            <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-primary)]">
              {group.ticketClassName}
            </span>
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-[var(--ink-primary)]">
            {group.event.name}
          </h3>
        </div>

        {canShare && onSelectShare && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => onSelectShare(group)}
            className="px-3 py-1.5 text-xs"
          >
            Share / Split
          </Button>
        )}
      </div>

      <div className="grid gap-2 text-xs text-[var(--ink-muted)] sm:grid-cols-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{group.event.venue}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono">
              {date}
              {time ? ` · ${time}` : ''}
            </span>
          </div>
        </div>

        <div className="space-y-1 font-mono">
          <p>
            Shared by:{' '}
            <span className="font-semibold text-[var(--ink-primary)]">
              {group.sharedBy.name} ({group.sharedBy.email})
            </span>
          </p>
          <p>
            Original buyer:{' '}
            <span className="text-[var(--ink-primary)]">
              {group.originalOwner.name} ({group.originalOwner.email})
            </span>
          </p>
          <p>
            Transferred {formatTimestamp(group.transferredAt)} · Status:{' '}
            <span className="uppercase">{group.transferStatus}</span>
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {group.ownedTickets.map((ticket) => (
          <div
            key={ticket.id}
            className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-3"
          >
            {ticket.qrCodeDataUrl && (
              <div className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-white p-1.5">
                <img
                  src={ticket.qrCodeDataUrl}
                  alt={`Seat #${ticket.seatNumber} ticket QR code for ${group.event.name}`}
                  className="h-20 w-20 object-contain"
                />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-xs font-bold text-[var(--accent)]">
                Seat #{ticket.seatNumber} · {ticket.ticketClassName}
              </p>
              <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                Status:{' '}
                {ticket.checkInStatus === 'checked_in'
                  ? 'Checked In'
                  : 'Ready for Gate Scan'}
              </p>
              <p className="font-mono text-[10px] text-[var(--ink-subtle)] truncate">
                Pass v{ticket.qrVersion} · {ticket.id}
              </p>
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
