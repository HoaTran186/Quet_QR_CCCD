import { createScanError } from '../core/errors';
import { logDiagnostic } from '../core/logger';
import { parseAndValidateCccdPayload } from '../core/parser';
import type { ScanResult } from '../core/types';
import { createVideoCanvasPool, decodeQrFromVideoFrame } from './qr-engine';

export interface StreamDecodeHandle {
  stop: () => void;
}

export interface CameraZoomRange {
  min: number;
  max: number;
  step: number;
  current: number;
}

export interface CameraCapabilities {
  zoom: CameraZoomRange | null;
  torchSupported: boolean;
  torchEnabled: boolean;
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
const SCAN_LOOP_DELAY_MS = 90;

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  zoom?: { min?: number; max?: number; step?: number };
  torch?: boolean;
  focusMode?: string[];
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  zoom?: number;
  torch?: boolean;
  focusMode?: string;
}

async function waitForVideoReady(videoEl: HTMLVideoElement): Promise<void> {
  videoEl.setAttribute('playsinline', 'true');
  videoEl.muted = true;
  videoEl.autoplay = true;

  try {
    await videoEl.play();
  } catch {
    // Some mobile browsers resolve play after loadedmetadata
  }

  if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      videoEl.removeEventListener('loadedmetadata', done);
      videoEl.removeEventListener('canplay', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, 2500);
    videoEl.addEventListener('loadedmetadata', done);
    videoEl.addEventListener('canplay', done);
  });

  try {
    if (videoEl.paused) {
      await videoEl.play();
    }
  } catch {
    // Ignore autoplay guard errors
  }
}

async function defaultStartStreamDecode(
  _stream: MediaStream,
  videoEl: HTMLVideoElement,
  onPayload: (rawText: string) => void,
): Promise<StreamDecodeHandle> {
  await waitForVideoReady(videoEl);

  let stopped = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let attemptIndex = 0;
  const canvasPool = createVideoCanvasPool();

  const tick = async () => {
    if (stopped) {
      return;
    }

    try {
      const payload = await decodeQrFromVideoFrame(videoEl, canvasPool, attemptIndex);
      attemptIndex += 1;
      if (!stopped && payload) {
        onPayload(payload);
      }
    } catch {
      // Keep scanning across transient frame errors
    }

    if (!stopped) {
      timerId = setTimeout(() => {
        void tick();
      }, SCAN_LOOP_DELAY_MS);
    }
  };

  void tick();

  return {
    stop: () => {
      stopped = true;
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    },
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
 * Manages Full-HD rear-camera live scanning on mobile browsers with continuous focus,
 * hardware zoom/torch controls, multi-engine ROI decoding, and guaranteed stream release.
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
  private capabilities: CameraCapabilities = {
    zoom: null,
    torchSupported: false,
    torchEnabled: false,
  };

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

  getCapabilities(): CameraCapabilities {
    return {
      zoom: this.capabilities.zoom ? { ...this.capabilities.zoom } : null,
      torchSupported: this.capabilities.torchSupported,
      torchEnabled: this.capabilities.torchEnabled,
    };
  }

  async setZoom(level: number): Promise<void> {
    const track = this.getPrimaryVideoTrack();
    if (!track || !this.capabilities.zoom) {
      return;
    }
    const clamped = Math.min(
      this.capabilities.zoom.max,
      Math.max(this.capabilities.zoom.min, level),
    );
    try {
      const advanced: ExtendedConstraintSet[] = [{ zoom: clamped }];
      await track.applyConstraints({ advanced });
      this.capabilities = {
        ...this.capabilities,
        zoom: { ...this.capabilities.zoom, current: clamped },
      };
    } catch {
      // Ignore unsupported zoom constraint errors on specific devices
    }
  }

  async setTorch(enabled: boolean): Promise<void> {
    const track = this.getPrimaryVideoTrack();
    if (!track || !this.capabilities.torchSupported) {
      return;
    }
    try {
      const advanced: ExtendedConstraintSet[] = [{ torch: enabled }];
      await track.applyConstraints({ advanced });
      this.capabilities = {
        ...this.capabilities,
        torchEnabled: enabled,
      };
    } catch {
      // Ignore unsupported torch constraint errors
    }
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
          width: { ideal: 1920, min: 640 },
          height: { ideal: 1080, min: 480 },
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
    await this.configureTrackEnhancements();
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
    this.capabilities = {
      zoom: null,
      torchSupported: false,
      torchEnabled: false,
    };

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

  private getPrimaryVideoTrack(): MediaStreamTrack | null {
    if (!this.activeStream) {
      return null;
    }
    const tracks =
      typeof this.activeStream.getVideoTracks === 'function'
        ? this.activeStream.getVideoTracks()
        : this.activeStream.getTracks();
    return tracks[0] ?? null;
  }

  private async configureTrackEnhancements(): Promise<void> {
    const track = this.getPrimaryVideoTrack();
    if (!track || typeof track.getCapabilities !== 'function') {
      return;
    }

    let caps: ExtendedTrackCapabilities;
    try {
      caps = track.getCapabilities() as ExtendedTrackCapabilities;
    } catch {
      return;
    }

    const advanced: ExtendedConstraintSet[] = [];
    if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
      advanced.push({ focusMode: 'continuous' });
    }

    let zoomRange: CameraZoomRange | null = null;
    if (
      caps.zoom &&
      typeof caps.zoom.min === 'number' &&
      typeof caps.zoom.max === 'number' &&
      caps.zoom.max > caps.zoom.min
    ) {
      const min = caps.zoom.min;
      const max = Math.min(caps.zoom.max, 4);
      const step = typeof caps.zoom.step === 'number' && caps.zoom.step > 0 ? caps.zoom.step : 0.1;
      // Gently pre-zoom to 1.5x when supported so small 1.2cm CCCD QR stays in sharp focus distance
      const initialZoom = max >= 1.8 ? Math.min(max, Math.max(min, 1.5)) : min;
      zoomRange = { min, max, step, current: initialZoom };
      if (initialZoom > min) {
        advanced.push({ zoom: initialZoom });
      }
    }

    this.capabilities = {
      zoom: zoomRange,
      torchSupported: Boolean(caps.torch),
      torchEnabled: false,
    };

    if (advanced.length > 0 && typeof track.applyConstraints === 'function') {
      try {
        await track.applyConstraints({ advanced });
      } catch {
        // Fallback smoothly if browser ignores optional camera enhancements
      }
    }
  }
}
