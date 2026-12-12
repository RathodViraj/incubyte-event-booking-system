import jsQR from 'jsqr';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/Button';

interface QrCameraScannerProps {
  disabled?: boolean;
  onScanSuccess: (qrData: string) => void;
}

function mapCameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (
      error.name === 'NotAllowedError' ||
      error.name === 'PermissionDeniedError'
    ) {
      return 'Camera permission was denied. Please allow camera access in your browser settings or paste the QR payload below.';
    }
    if (
      error.name === 'NotFoundError' ||
      error.name === 'DevicesNotFoundError'
    ) {
      return 'No camera device was detected on this device. Use manual QR payload entry below.';
    }
    if (error.name === 'NotReadableError') {
      return 'Camera is currently in use by another application. Close other apps and retry.';
    }
  }
  return 'Unable to start camera scanner. You can still verify tickets via manual QR payload entry.';
}

export function QrCameraScanner({
  disabled = false,
  onScanSuccess,
}: QrCameraScannerProps) {
  const [cameraState, setCameraState] = useState<
    'idle' | 'requesting' | 'scanning' | 'error'
  >('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDecodedRef = useRef<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState((prev) => (prev === 'error' ? 'error' : 'idle'));
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) {
      return;
    }

    if (
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data && decoded.data !== lastDecodedRef.current) {
          lastDecodedRef.current = decoded.data;
          stopCamera();
          onScanSuccess(decoded.data);
          return;
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [onScanSuccess, stopCamera]);

  const startCameraScan = async () => {
    if (
      disabled ||
      cameraState === 'requesting' ||
      cameraState === 'scanning'
    ) {
      return;
    }

    setCameraError(null);
    lastDecodedRef.current = null;

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraState('error');
      setCameraError(
        'Camera access is not supported in this browser. Use manual QR payload entry below.'
      );
      return;
    }

    setCameraState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraState('scanning');

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (error) {
      stopCamera();
      setCameraState('error');
      setCameraError(mapCameraErrorMessage(error));
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            Device Camera Scanner
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Camera permission is requested only when you start scanning.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {cameraState === 'scanning' ? (
            <Button
              type="button"
              variant="secondary"
              onClick={stopCamera}
              className="px-3 py-1.5 text-xs"
            >
              Stop Camera
            </Button>
          ) : (
            <Button
              type="button"
              disabled={disabled || cameraState === 'requesting'}
              isLoading={cameraState === 'requesting'}
              loadingLabel="Requesting Camera..."
              onClick={() => void startCameraScan()}
              className="px-3.5 py-1.5 text-xs"
            >
              Start Camera Scan
            </Button>
          )}
        </div>
      </div>

      {cameraError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          {cameraError}
        </div>
      )}

      <div
        className={`relative overflow-hidden rounded-xl border border-dashed border-[var(--border-strong)] bg-black/90 ${
          cameraState === 'scanning' ? 'aspect-video' : 'h-32'
        } flex items-center justify-center`}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${
            cameraState === 'scanning' ? 'block' : 'hidden'
          }`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {cameraState !== 'scanning' && (
          <p className="px-4 text-center font-mono text-xs uppercase tracking-wider text-stone-400">
            {cameraState === 'requesting'
              ? 'Waiting for camera permission...'
              : 'Camera standby · Click "Start Camera Scan" to scan QR pass'}
          </p>
        )}
      </div>
    </div>
  );
}
