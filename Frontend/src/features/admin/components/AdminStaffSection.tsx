import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../../../api/client';
import { staffApi } from '../../../api/staffApi';
import { Button } from '../../../components/Button';
import type { EventItem, StaffAccount } from '../../../types/api';
import { formatTimestamp } from '../../../utils/formatters';

interface AdminStaffSectionProps {
  events: EventItem[];
}

export function AdminStaffSection({ events }: AdminStaffSectionProps) {
  const [staffList, setStaffList] = useState<StaffAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createEventIds, setCreateEventIds] = useState<string[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [editingStaff, setEditingStaff] = useState<StaffAccount | null>(null);
  const [editEventIds, setEditEventIds] = useState<string[]>([]);
  const [isSavingEvents, setIsSavingEvents] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadStaff = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await staffApi.listStaff(signal);
      setStaffList(list);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setLoadError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to load Event Staff accounts.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadStaff(controller.signal);
    return () => controller.abort();
  }, [loadStaff]);

  const toggleId = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const handleCreateSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isCreating) return;

    const trimmedName = createName.trim();
    const trimmedEmail = createEmail.trim();
    if (!trimmedName || !trimmedEmail || createPassword.length < 8) {
      setCreateError(
        'Please enter a staff name, valid email, and a password of at least 8 characters.'
      );
      return;
    }

    setCreateError(null);
    setFeedback(null);
    setIsCreating(true);
    try {
      const created = await staffApi.createStaff({
        name: trimmedName,
        email: trimmedEmail,
        password: createPassword,
        eventIds: createEventIds,
      });
      setStaffList((prev) => [created, ...prev]);
      setCreateName('');
      setCreateEmail('');
      setCreatePassword('');
      setCreateEventIds([]);
      setShowCreateForm(false);
      setFeedback({
        tone: 'success',
        message: `Created Event Staff account for ${created.email}.`,
      });
    } catch (error) {
      setCreateError(
        error instanceof ApiClientError
          ? error.message
          : 'Failed to create Event Staff account.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const openManageEvents = (staff: StaffAccount) => {
    setEditingStaff(staff);
    setEditEventIds(staff.assignedEvents.map((ev) => ev.id));
    setFeedback(null);
  };

  const handleSaveAssignments = async () => {
    if (!editingStaff || isSavingEvents) return;
    setIsSavingEvents(true);
    setFeedback(null);
    try {
      const updated = await staffApi.setStaffEvents(
        editingStaff.id,
        editEventIds
      );
      setStaffList((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setEditingStaff(null);
      setFeedback({
        tone: 'success',
        message: `Updated event assignments for ${updated.name}.`,
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Unable to update event assignments.',
      });
    } finally {
      setIsSavingEvents(false);
    }
  };

  const handleDeleteStaff = async (staffId: string) => {
    if (deletingId) return;
    setDeletingId(staffId);
    setFeedback(null);
    try {
      await staffApi.deleteStaff(staffId);
      setStaffList((prev) => prev.filter((item) => item.id !== staffId));
      setConfirmDeleteId(null);
      setFeedback({
        tone: 'success',
        message: 'Event Staff account removed.',
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message:
          error instanceof ApiClientError
            ? error.message
            : 'Unable to remove Event Staff account.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
            Event Staff Roster &amp; Gate Assignments
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Create dedicated gate check-in accounts and assign the exact events
            each staff member is authorized to scan.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setCreateError(null);
          }}
        >
          {showCreateForm ? 'Close Form' : '+ Add Event Staff'}
        </Button>
      </div>

      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.tone === 'success'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          noValidate
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 space-y-5 shadow-xs"
        >
          <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Provision New Event Staff Account
          </h3>

          {createError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              {createError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="staff-create-name"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
              >
                Staff Name
              </label>
              <input
                id="staff-create-name"
                type="text"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Gate Inspector"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-create-email"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
              >
                Staff Email
              </label>
              <input
                id="staff-create-email"
                type="email"
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
                placeholder="staff@billet.dev"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-create-password"
                className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]"
              >
                Temporary Password
              </label>
              <input
                id="staff-create-password"
                type="password"
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Assign Authorized Events
            </p>
            {events.length === 0 ? (
              <p className="mt-1.5 text-xs text-[var(--ink-subtle)]">
                No upcoming events available yet. You can assign events later.
              </p>
            ) : (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {events.map((evt) => (
                  <label
                    key={evt.id}
                    className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={createEventIds.includes(evt.id)}
                      onChange={() =>
                        setCreateEventIds((prev) => toggleId(prev, evt.id))
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span className="truncate font-medium text-[var(--ink-primary)]">
                      {evt.eventCode} · {evt.name}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowCreateForm(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isCreating}
              loadingLabel="Creating..."
            >
              Create Staff Account
            </Button>
          </div>
        </form>
      )}

      {editingStaff && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage events for ${editingStaff.name}`}
          className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface-elevated)] p-6 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Assign Events · {editingStaff.name}
              </h3>
              <p className="text-xs text-[var(--ink-muted)]">
                {editingStaff.email}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingStaff(null)}
            >
              Close
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {events.map((evt) => (
              <label
                key={evt.id}
                className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-3 py-2 text-sm cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={editEventIds.includes(evt.id)}
                  onChange={() =>
                    setEditEventIds((prev) => toggleId(prev, evt.id))
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span className="truncate font-medium text-[var(--ink-primary)]">
                  {evt.eventCode} · {evt.name}
                </span>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingStaff(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              isLoading={isSavingEvents}
              loadingLabel="Saving..."
              onClick={() => void handleSaveAssignments()}
            >
              Save Assignments
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div aria-label="Loading event staff" className="space-y-3">
          {[0, 1].map((slot) => (
            <div
              key={slot}
              className="h-24 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)]"
            />
          ))}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6"
        >
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            {loadError}
          </p>
          <div className="mt-3">
            <Button type="button" onClick={() => void loadStaff()}>
              Retry Staff Load
            </Button>
          </div>
        </div>
      ) : staffList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)] p-10 text-center">
          <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            No Event Staff accounts yet
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Provision your first Event Staff account to enable QR ticket
            verification and gate check-in.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {staffList.map((staff) => (
            <article
              key={staff.id}
              className="flex flex-col gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                    {staff.name}
                  </h3>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                    event_staff
                  </span>
                </div>
                <p className="font-mono text-xs text-[var(--ink-muted)]">
                  {staff.email} · Added {formatTimestamp(staff.createdAt)}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {staff.assignedEvents.length === 0 ? (
                    <span className="rounded-md bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-subtle)]">
                      No events assigned
                    </span>
                  ) : (
                    staff.assignedEvents.map((ev) => (
                      <span
                        key={ev.id}
                        className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[var(--ink-primary)]"
                      >
                        {ev.eventCode} · {ev.name}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => openManageEvents(staff)}
                  className="px-3 py-1.5 text-xs"
                >
                  Manage Events
                </Button>

                {confirmDeleteId === staff.id ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3 py-1.5 text-xs"
                    >
                      Keep
                    </Button>
                    <Button
                      type="button"
                      isLoading={deletingId === staff.id}
                      loadingLabel="Removing..."
                      onClick={() => void handleDeleteStaff(staff.id)}
                      className="bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs"
                    >
                      Confirm Delete
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setConfirmDeleteId(staff.id)}
                    className="border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 px-3 py-1.5 text-xs"
                  >
                    Delete Staff
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
