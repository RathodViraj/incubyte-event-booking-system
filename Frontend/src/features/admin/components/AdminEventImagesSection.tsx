import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { ApiClientError, resolveAssetUrl } from '../../../api/client';
import { eventsApi } from '../../../api/eventsApi';
import type { EventImage } from '../../../types/api';
import {
  formatFileSize,
  MAX_EVENT_IMAGES,
  validateSelectedImageFiles,
} from '../../events/imageValidation';

interface AdminEventImagesSectionProps {
  mode: 'create' | 'edit';
  eventId?: string;
  stagedFiles: File[];
  onStagedFilesChange: (files: File[]) => void;
  disabled?: boolean;
}

export function AdminEventImagesSection({
  mode,
  eventId,
  stagedFiles,
  onStagedFilesChange,
  disabled = false,
}: AdminEventImagesSectionProps) {
  const [existingImages, setExistingImages] = useState<EventImage[]>([]);
  const [isLoading, setIsLoading] = useState(mode === 'edit');
  const [isMutating, setIsMutating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'edit' || !eventId) {
      setExistingImages([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setErrorMessage(null);

    eventsApi
      .getEventImages(eventId, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setExistingImages(res.images);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load existing event images.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [mode, eventId]);

  const stagedPreviews = useMemo(
    () =>
      stagedFiles.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    [stagedFiles]
  );

  useEffect(() => {
    return () => {
      for (const item of stagedPreviews) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, [stagedPreviews]);

  const handleCreateFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;

    const validationError = validateSelectedImageFiles(
      selected,
      stagedFiles.length
    );
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    onStagedFilesChange([...stagedFiles, ...selected]);
  };

  const handleEditUploadMore = async (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0 || !eventId) return;

    const validationError = validateSelectedImageFiles(
      selected,
      existingImages.length
    );
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    setIsMutating(true);
    try {
      const updated = await eventsApi.uploadEventImages(eventId, selected);
      setExistingImages(updated.images);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to upload selected images.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleReplaceExisting = async (
    imageId: string,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !eventId) return;

    const validationError = validateSelectedImageFiles([file], 0);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setErrorMessage(null);
    setIsMutating(true);
    try {
      const res = await eventsApi.replaceEventImage(eventId, imageId, file);
      setExistingImages(res.images);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Failed to replace image.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleMakePrimary = async (imageId: string) => {
    if (!eventId) return;
    setErrorMessage(null);
    setIsMutating(true);
    try {
      const res = await eventsApi.setPrimaryEventImage(eventId, imageId);
      setExistingImages(res.images);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to set primary image.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteExisting = async (imageId: string) => {
    if (!eventId) return;
    setErrorMessage(null);
    setIsMutating(true);
    try {
      const res = await eventsApi.deleteEventImage(eventId, imageId);
      setExistingImages(res.images);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : 'Failed to remove image.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const currentCount =
    mode === 'create' ? stagedFiles.length : existingImages.length;
  const isBusy = disabled || isMutating;

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label
            htmlFor="admin-event-images-input"
            className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]"
          >
            Event Images (Max {MAX_EVENT_IMAGES} · 10 MB each)
          </label>
          <p className="mt-0.5 text-[11px] text-[var(--ink-subtle)]">
            JPEG, PNG, or WebP. First uploaded image becomes Primary.
          </p>
        </div>

        <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
          {currentCount} / {MAX_EVENT_IMAGES}
        </span>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {errorMessage}
        </p>
      )}

      {isMutating && (
        <p
          role="status"
          className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3 py-2 font-mono text-[11px] font-medium text-[var(--accent)]"
        >
          Syncing event images with storage...
        </p>
      )}

      {currentCount < MAX_EVENT_IMAGES && (
        <div>
          <input
            id="admin-event-images-input"
            aria-label="Upload event images"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={isBusy}
            onChange={
              mode === 'create' ? handleCreateFileSelect : handleEditUploadMore
            }
            className="block w-full text-xs text-[var(--ink-muted)] file:mr-3 file:rounded-lg file:border file:border-[var(--border-strong)] file:bg-[var(--surface-elevated)] file:px-3 file:py-1.5 file:font-mono file:text-[11px] file:font-semibold file:text-[var(--ink-primary)] hover:file:bg-[var(--surface-subtle)] cursor-pointer disabled:opacity-50"
          />
        </div>
      )}

      {/* Create Mode Staged Previews */}
      {mode === 'create' && stagedPreviews.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {stagedPreviews.map(({ file, previewUrl }, index) => (
            <div
              key={`${file.name}-${index}`}
              className="relative overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)]"
            >
              <img
                src={previewUrl}
                alt={file.name}
                className="h-24 w-full object-cover"
              />
              {index === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white">
                  Primary
                </span>
              )}
              <div className="p-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-[var(--ink-primary)]">
                    {file.name}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--ink-subtle)]">
                    {formatFileSize(file.size)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove staged image ${file.name}`}
                  disabled={isBusy}
                  onClick={() =>
                    onStagedFilesChange(
                      stagedFiles.filter((_, idx) => idx !== index)
                    )
                  }
                  className="rounded-md border border-rose-500/35 px-2 py-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Mode Persisted Images */}
      {mode === 'edit' && (
        <>
          {isLoading ? (
            <p className="font-mono text-xs text-[var(--ink-subtle)]">
              Loading event images...
            </p>
          ) : existingImages.length === 0 ? (
            <p className="text-xs text-[var(--ink-subtle)]">
              No images uploaded yet for this event.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {existingImages.map((img) => (
                <div
                  key={img.id}
                  className="relative overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)]"
                >
                  <img
                    src={resolveAssetUrl(img.url)}
                    alt={img.originalFilename}
                    className="h-24 w-full object-cover bg-[var(--surface-subtle)]"
                    onError={(e) => {
                      e.currentTarget.style.opacity = '0.25';
                    }}
                  />
                  {img.isPrimary && (
                    <span className="absolute left-2 top-2 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white">
                      Primary
                    </span>
                  )}

                  <div className="p-2.5 space-y-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-[var(--ink-primary)]">
                        {img.originalFilename}
                      </p>
                      <p className="font-mono text-[10px] text-[var(--ink-subtle)]">
                        {formatFileSize(img.sizeBytes)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="rounded-md border border-[var(--border-strong)] px-2 py-1 font-mono text-[10px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] cursor-pointer">
                        Replace
                        <input
                          type="file"
                          aria-label={`Replace image ${img.originalFilename}`}
                          accept="image/jpeg,image/png,image/webp"
                          disabled={isBusy}
                          onChange={(e) =>
                            void handleReplaceExisting(img.id, e)
                          }
                          className="sr-only"
                        />
                      </label>

                      {!img.isPrimary && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleMakePrimary(img.id)}
                          className="rounded-md border border-[var(--border-hairline)] px-2 py-1 font-mono text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                        >
                          Make Primary
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label={`Remove image ${img.originalFilename}`}
                        disabled={isBusy}
                        onClick={() => void handleDeleteExisting(img.id)}
                        className="rounded-md border border-rose-500/35 px-2 py-1 font-mono text-[10px] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
