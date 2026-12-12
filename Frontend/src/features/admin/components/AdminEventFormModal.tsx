import { useEffect, useState, type FormEvent } from 'react';
import { ApiClientError } from '../../../api/client';
import { eventsApi } from '../../../api/eventsApi';
import { Button } from '../../../components/Button';
import { CloseIcon } from '../../../components/Icons';
import type { EventItem } from '../../../types/api';
import { AdminEventImagesSection } from './AdminEventImagesSection';
import {
  MAX_EVENT_DESCRIPTION_LENGTH,
  MAX_TICKET_CLASSES,
  MIN_TICKET_CLASSES,
  toLocalDateTimeInputValue,
  validateAdminEventForm,
  type AdminEventFormErrors,
  type AdminEventFormValues,
  type AdminTicketClassFormValues,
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
      description: '',
      eventStart: '',
      googleMapsUrl: '',
      gstRate: '0',
      ticketClasses: [{ name: 'General', price: '', availableSeats: '' }],
    };
  }

  const classes: AdminTicketClassFormValues[] =
    initialEvent.ticketClasses && initialEvent.ticketClasses.length > 0
      ? initialEvent.ticketClasses.map((tc) => ({
          id: tc.id,
          name: tc.name,
          price: String(tc.price),
          availableSeats: String(tc.availableSeats),
        }))
      : [
          {
            name: 'General',
            price: String(initialEvent.ticketPrice),
            availableSeats: String(initialEvent.availableSeats),
          },
        ];

  return {
    eventCode: initialEvent.eventCode,
    name: initialEvent.name,
    venue: initialEvent.venue,
    category: initialEvent.category,
    description: initialEvent.description ?? '',
    eventStart: toLocalDateTimeInputValue(initialEvent.eventStart),
    googleMapsUrl: initialEvent.googleMapsUrl ?? '',
    gstRate: String(initialEvent.gstRate ?? 0),
    ticketClasses: classes,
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
  const [stagedImageFiles, setStagedImageFiles] = useState<File[]>([]);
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

  const updateField = (
    field: Exclude<keyof AdminEventFormValues, 'ticketClasses'>,
    val: string
  ) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const updateTicketClassField = (
    index: number,
    field: 'name' | 'price' | 'availableSeats',
    val: string
  ) => {
    setValues((prev) => ({
      ...prev,
      ticketClasses: prev.ticketClasses.map((tc, idx) =>
        idx === index ? { ...tc, [field]: val } : tc
      ),
    }));
    if (errors.ticketClasses?.[index]?.[field] || errors.ticketClassesError) {
      setErrors((prev) => {
        const nextClassErrors = { ...(prev.ticketClasses ?? {}) };
        if (nextClassErrors[index]) {
          nextClassErrors[index] = {
            ...nextClassErrors[index],
            [field]: undefined,
          };
        }
        return {
          ...prev,
          ticketClassesError: undefined,
          ticketClasses: nextClassErrors,
        };
      });
    }
  };

  const handleAddTicketClass = () => {
    if (values.ticketClasses.length >= MAX_TICKET_CLASSES) return;
    setValues((prev) => ({
      ...prev,
      ticketClasses: [
        ...prev.ticketClasses,
        { name: '', price: '', availableSeats: '' },
      ],
    }));
    setErrors((prev) => ({ ...prev, ticketClassesError: undefined }));
  };

  const handleRemoveTicketClass = (index: number) => {
    if (values.ticketClasses.length <= MIN_TICKET_CLASSES) return;
    setValues((prev) => ({
      ...prev,
      ticketClasses: prev.ticketClasses.filter((_, idx) => idx !== index),
    }));
    setErrors((prev) => ({
      ...prev,
      ticketClassesError: undefined,
      ticketClasses: undefined,
    }));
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

    const trimmedMapUrl = values.googleMapsUrl.trim();
    const gstRate = values.gstRate.trim() ? Number(values.gstRate.trim()) : 0;

    const ticketClasses = values.ticketClasses.map((tc) => ({
      ...(tc.id ? { id: tc.id } : {}),
      name: tc.name.trim(),
      price: Number(tc.price),
      availableSeats: Number(tc.availableSeats),
    }));

    const payload = {
      eventCode: values.eventCode.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      description: (values.description ?? '').trim() || null,
      eventStart: new Date(values.eventStart).toISOString(),
      googleMapsUrl: trimmedMapUrl || null,
      gstRate,
      ticketClasses,
    };

    setIsSubmitting(true);
    try {
      const saved =
        mode === 'create'
          ? stagedImageFiles.length > 0
            ? await eventsApi.createEvent(payload, stagedImageFiles)
            : await eventsApi.createEvent(payload)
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
      <div className="relative my-8 w-full max-w-2xl rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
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

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="admin-event-description"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Description (Optional)
              </label>
              <span
                className={`font-mono text-[11px] font-medium ${
                  (values.description ?? '').length >
                  MAX_EVENT_DESCRIPTION_LENGTH
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-[var(--ink-subtle)]'
                }`}
              >
                {(values.description ?? '').length}/
                {MAX_EVENT_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="admin-event-description"
              rows={3}
              value={values.description ?? ''}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Share event highlights, guest lineup, or entry notes (up to 500 characters)..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.description}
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

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="admin-event-maps-url"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                Google Maps URL (Optional)
              </label>
              <input
                id="admin-event-maps-url"
                type="url"
                value={values.googleMapsUrl}
                onChange={(e) => updateField('googleMapsUrl', e.target.value)}
                placeholder="https://maps.google.com/?q=Bengaluru"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.googleMapsUrl && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.googleMapsUrl}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-event-gst"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
              >
                GST Rate (%)
              </label>
              <input
                id="admin-event-gst"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={values.gstRate}
                onChange={(e) => updateField('gstRate', e.target.value)}
                placeholder="18"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
              {errors.gstRate && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.gstRate}
                </p>
              )}
            </div>
          </div>

          {/* Ticket Classes (1 to 10) */}
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                  Ticket Classes (INR · {values.ticketClasses.length}/
                  {MAX_TICKET_CLASSES})
                </p>
                <p className="text-xs text-[var(--ink-subtle)]">
                  Configure 1 to 10 ticket tiers with independent INR pricing
                  and seats.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={
                  isSubmitting ||
                  values.ticketClasses.length >= MAX_TICKET_CLASSES
                }
                onClick={handleAddTicketClass}
                className="px-3 py-1.5 text-xs"
              >
                + Add Ticket Class
              </Button>
            </div>

            {errors.ticketClassesError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {errors.ticketClassesError}
              </p>
            )}

            <div className="space-y-3">
              {values.ticketClasses.map((tc, index) => {
                const rowErr = errors.ticketClasses?.[index];
                return (
                  <div
                    key={tc.id ?? `new-${index}`}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-12 items-start">
                      <div className="sm:col-span-5">
                        <label
                          htmlFor={`ticket-class-name-${index}`}
                          className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]"
                        >
                          Class Name
                        </label>
                        <input
                          id={`ticket-class-name-${index}`}
                          type="text"
                          value={tc.name}
                          onChange={(e) =>
                            updateTicketClassField(
                              index,
                              'name',
                              e.target.value
                            )
                          }
                          placeholder="VIP, Gold, General..."
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        {rowErr?.name && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {rowErr.name}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`ticket-class-price-${index}`}
                          className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]"
                        >
                          Price (₹)
                        </label>
                        <input
                          id={`ticket-class-price-${index}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={tc.price}
                          onChange={(e) =>
                            updateTicketClassField(
                              index,
                              'price',
                              e.target.value
                            )
                          }
                          placeholder="499.00"
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        {rowErr?.price && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {rowErr.price}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`ticket-class-seats-${index}`}
                          className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]"
                        >
                          Available Seats
                        </label>
                        <input
                          id={`ticket-class-seats-${index}`}
                          type="number"
                          min="0"
                          step="1"
                          value={tc.availableSeats}
                          onChange={(e) =>
                            updateTicketClassField(
                              index,
                              'availableSeats',
                              e.target.value
                            )
                          }
                          placeholder="100"
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        {rowErr?.availableSeats && (
                          <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                            {rowErr.availableSeats}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-1 flex sm:justify-end sm:pt-6">
                        <button
                          type="button"
                          aria-label={`Remove ticket class ${index + 1}`}
                          disabled={
                            isSubmitting ||
                            values.ticketClasses.length <= MIN_TICKET_CLASSES
                          }
                          onClick={() => handleRemoveTicketClass(index)}
                          className="rounded-lg border border-rose-500/35 px-2.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <AdminEventImagesSection
            mode={mode}
            eventId={initialEvent?.id}
            stagedFiles={stagedImageFiles}
            onStagedFilesChange={setStagedImageFiles}
            disabled={isSubmitting}
          />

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
