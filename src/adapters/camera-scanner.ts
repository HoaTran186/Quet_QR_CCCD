import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import { createScanError } from '../core/errors';
import { logDiagnostic } from '../core/logger';
import { parseAndValidateCccdPayload } from '../core/parser';
import type { ScanResult } from '../core/types';

export interface StreamDecodeHandle {
  stop: () => void;
}

export interface CameraScannerDependencies {
  isSecureContext?: () => boolean;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  startStreamDecode?: (
    stream: MediaStream,
    videoEl: HTMLVideoElement,
    onPayload: (rawText: string) => void,
  ) => StreamDecodeHandle | Promise<StreamDecodeHandle>;
  nowMs?: () => number;
  errorThrottleMs?: number;
}

const DEFAULT_ERROR_THROTTLE_MS = 1500;

async function defaultStartStreamDecode(
  stream: MediaStream,
  videoEl: HTMLVideoElement,
  onPayload: (rawText: string) => void,
): Promise<StreamDecodeHandle> {
  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.CHARACTER_SET, 'UTF-8'],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const reader = new BrowserQRCodeReader(hints, {
    delayBetweenScanAttempts: 120,
    delayBetweenScanSuccess: 300,
  });

  const controls: IScannerControls = await reader.decodeFromStream(stream, videoEl, (result) => {
    if (result) {
      onPayload(result.getText());
    }
  });

  return {
    stop: () => controls.stop(),
  };
}

function classifyMediaError(error: unknown): 'CAMERA_PERMISSION_DENIED' | 'CAMERA_NOT_AVAILABLE' {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'CAMERA_PERMISSION_DENIED';
  }
  return 'CAMERA_NOT_AVAILABLE';
}

/**
 * Manages rear-camera live scanning on mobile browsers with secure-context checks,
 * immediate auto-stop on valid CCCD scan, and guaranteed MediaStreamTrack release.
 */
export class CameraScannerController {
  private readonly checkSecureContext: () => boolean;
  private readonly requestUserMedia:
    | ((constraints: MediaStreamConstraints) => Promise<MediaStream>)
    | null;
  private readonly startDecoder: NonNullable<CameraScannerDependencies['startStreamDecode']>;
  private readonly nowMs: () => number;
  private readonly errorThrottleMs: number;

  private active = false;
  private activeStream: MediaStream | null = null;
  private activeVideoEl: HTMLVideoElement | null = null;
  private decodeHandle: StreamDecodeHandle | null = null;
  private lastErrorEmitMs = -Infinity;

  constructor(deps?: CameraScannerDependencies) {
    this.checkSecureContext =
      deps?.isSecureContext ??
      (() => (typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true));

    this.requestUserMedia =
      deps?.getUserMedia ??
      (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia
        ? (constraints) => navigator.mediaDevices.getUserMedia(constraints)
        : null);

    this.startDecoder = deps?.startStreamDecode ?? defaultStartStreamDecode;
    this.nowMs = deps?.nowMs ?? (() => Date.now());
    this.errorThrottleMs = deps?.errorThrottleMs ?? DEFAULT_ERROR_THROTTLE_MS;
  }

  isActive(): boolean {
    return this.active;
  }

  async start(
    videoEl: HTMLVideoElement,
    onResult: (result: ScanResult) => void,
  ): Promise<void> {
    this.stop();

    if (!this.checkSecureContext()) {
      const error = createScanError('INSECURE_CONTEXT');
      logDiagnostic('scan_error', { source: 'camera', errorCode: error.code });
      onResult({ status: 'error', source: 'camera', error, durationMs: 0 });
      return;
    }

    if (!this.requestUserMedia) {
      const error = createScanError('CAMERA_NOT_AVAILABLE');
      logDiagnostic('scan_error', { source: 'camera', errorCode: error.code });
      onResult({ status: 'error', source: 'camera', error, durationMs: 0 });
      return;
    }

    let stream: MediaStream;
    try {
      stream = await this.requestUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (err) {
      const code = classifyMediaError(err);
      const error = createScanError(code);
      logDiagnostic('scan_error', { source: 'camera', errorCode: error.code });
      onResult({ status: 'error', source: 'camera', error, durationMs: 0 });
      return;
    }

    this.active = true;
    this.activeStream = stream;
    this.activeVideoEl = videoEl;
    this.lastErrorEmitMs = -Infinity;
    videoEl.srcObject = stream;
    logDiagnostic('camera_started', { source: 'camera' });

    const handlePayload = (rawText: string) => {
      if (!this.active) {
        return;
      }

      const startTime = this.nowMs();
      const parsed = parseAndValidateCccdPayload(rawText);
      const durationMs = Math.max(0, this.nowMs() - startTime);

      if (parsed.ok) {
        this.stop();
        logDiagnostic('scan_success', { source: 'camera', durationMs });
        onResult({
          status: 'success',
          source: 'camera',
          record: parsed.record,
          durationMs,
        });
        return;
      }

      const currentMs = this.nowMs();
      if (currentMs - this.lastErrorEmitMs >= this.errorThrottleMs) {
        this.lastErrorEmitMs = currentMs;
        logDiagnostic('scan_error', {
          source: 'camera',
          errorCode: parsed.error.code,
          durationMs,
        });
        onResult({
          status: 'error',
          source: 'camera',
          error: parsed.error,
          durationMs,
        });
      }
    };

    try {
      this.decodeHandle = await this.startDecoder(stream, videoEl, handlePayload);
    } catch {
      this.stop();
      const error = createScanError('CAMERA_NOT_AVAILABLE');
      logDiagnostic('scan_error', { source: 'camera', errorCode: error.code });
      onResult({ status: 'error', source: 'camera', error, durationMs: 0 });
    }
  }

  stop(): void {
    const wasActive = this.active || this.activeStream !== null;
    this.active = false;

    if (this.decodeHandle) {
      try {
        this.decodeHandle.stop();
      } catch {
        // Ignore cleanup errors during idempotent stop
      }
      this.decodeHandle = null;
    }

    if (this.activeStream) {
      for (const track of this.activeStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      this.activeStream = null;
    }

    if (this.activeVideoEl) {
      this.activeVideoEl.srcObject = null;
      this.activeVideoEl = null;
    }

    if (wasActive) {
      logDiagnostic('camera_stopped', { source: 'camera' });
    }
  }
}
