import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../../../api/client';
import { eventsApi } from '../../../api/eventsApi';
import { Button } from '../../../components/Button';
import { CloseIcon } from '../../../components/Icons';
import type { EventItem } from '../../../types/api';
import {
  toLocalDateTimeInputValue,
  validateAdminEventForm,
  type AdminEventFormErrors,
  type AdminEventFormValues,
} from '../adminEventValidation';

interface AdminEventFormModalProps {
  mode: 'create' | 'edit';
  initialEvent?: EventItem;
  onSuccess: (event: EventItem) => void;
  onClose: () => void;
}

function getInitialValues(initialEvent?: EventItem): AdminEventFormValues {
  if (!initialEvent) {
    return {
      eventCode: '',
      name: '',
      venue: '',
      category: '',
      eventStart: '',
      ticketPrice: '',
      availableSeats: '',
    };
  }

  return {
    eventCode: initialEvent.eventCode,
    name: initialEvent.name,
    venue: initialEvent.venue,
    category: initialEvent.category,
    eventStart: toLocalDateTimeInputValue(initialEvent.eventStart),
    ticketPrice: String(initialEvent.ticketPrice),
    availableSeats: String(initialEvent.availableSeats),
  };
}

export function AdminEventFormModal({
  mode,
  initialEvent,
  onSuccess,
  onClose,
}: AdminEventFormModalProps) {
  const [values, setValues] = useState<AdminEventFormValues>(() =>
    getInitialValues(initialEvent)
  );
  const [errors, setErrors] = useState<AdminEventFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverDetails, setServerDetails] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const updateField = (field: keyof AdminEventFormValues, val: string) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validation = validateAdminEventForm(values);
    setErrors(validation);
    setServerError(null);
    setServerDetails([]);

    if (Object.keys(validation).length > 0) {
      return;
    }

    const payload = {
      eventCode: values.eventCode.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      eventStart: new Date(values.eventStart).toISOString(),
      ticketPrice: Number(values.ticketPrice),
      availableSeats: Number(values.availableSeats),
    };

    setIsSubmitting(true);
    try {
      const saved =
        mode === 'create'
          ? await eventsApi.createEvent(payload)
          : await eventsApi.updateEvent(initialEvent!.id, payload);
      onSuccess(saved);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
        setServerDetails(error.details.map((d) => d.message));
      } else {
        setServerError('Unable to save event right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEdit = mode === 'edit';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-event-modal-title"
    >
      <div className="relative my-8 w-full max-w-xl rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Close event form"
          className="absolute right-5 top-5 rounded-lg border border-[var(--border-hairline)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
          {isEdit ? `Edit ${initialEvent?.eventCode}` : 'New Event Release'}
        </span>
        <h2
          id="admin-event-modal-title"
          className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]"
        >
          {isEdit ? 'Update Event Details' : 'Publish New Event'}
        </h2>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              <p className="font-medium">{serverError}</p>
              {serverDetails.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs space-y-0.5">
                  {serverDetails.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-code"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Event Code
              </label>
              <input
                id="admin-event-code"
                type="text"
                value={values.eventCode}
                onChange={(e) => updateField('eventCode', e.target.value)}
                placeholder="CONF-2027"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.eventCode && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.eventCode}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-event-category"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Category
              </label>
              <input
                id="admin-event-category"
                type="text"
                value={values.category}
                onChange={(e) => updateField('category', e.target.value)}
                placeholder="conference, concert..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.category && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.category}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-event-name"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
            >
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              value={values.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Systems Craft Summit"
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.name}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-venue"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Venue
              </label>
              <input
                id="admin-event-venue"
                type="text"
                value={values.venue}
                onChange={(e) => updateField('venue', e.target.value)}
                placeholder="Grand Convention Hall"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.venue && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.venue}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-event-start"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Date &amp; Time
              </label>
              <input
                id="admin-event-start"
                type="datetime-local"
                value={values.eventStart}
                onChange={(e) => updateField('eventStart', e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.eventStart && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.eventStart}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-event-price"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Ticket Price ($)
              </label>
              <input
                id="admin-event-price"
                type="number"
                min="0"
                step="0.01"
                value={values.ticketPrice}
                onChange={(e) => updateField('ticketPrice', e.target.value)}
                placeholder="75.00"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.ticketPrice && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.ticketPrice}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-event-seats"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Available Seats
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min="0"
                step="1"
                value={values.availableSeats}
                onChange={(e) => updateField('availableSeats', e.target.value)}
                placeholder="100"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.availableSeats && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.availableSeats}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              loadingLabel={isEdit ? 'Saving...' : 'Publishing...'}
              showArrow
            >
              {isEdit ? 'Save Changes' : 'Publish Event'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
