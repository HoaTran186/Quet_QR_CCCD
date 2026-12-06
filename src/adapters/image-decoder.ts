import { BrowserQRCodeReader } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import { createScanError } from '../core/errors';
import { logDiagnostic } from '../core/logger';
import { parseAndValidateCccdPayload } from '../core/parser';
import type { ScanResult } from '../core/types';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ImageDecoderDependencies {
  createObjectUrl?: (file: Blob) => string;
  revokeObjectUrl?: (url: string) => void;
  decodeFromUrl?: (objectUrl: string) => Promise<string>;
  nowMs?: () => number;
}

async function defaultDecodeFromUrl(objectUrl: string): Promise<string> {
  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.CHARACTER_SET, 'UTF-8'],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const reader = new BrowserQRCodeReader(hints);
  const result = await reader.decodeFromImageUrl(objectUrl);
  return result.getText();
}

/**
 * Decodes a Vietnamese CCCD QR code locally from an uploaded image file (PNG/JPG/WebP <= 10 MB).
 * Always revokes temporary ObjectURLs in a finally block and never persists image data.
 */
export async function scanCccdFromImageFile(
  file: File,
  deps?: ImageDecoderDependencies,
): Promise<ScanResult> {
  const nowMs = deps?.nowMs ?? (() => performance.now());
  const startTime = nowMs();

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    const error = createScanError('UNSUPPORTED_FILE_TYPE');
    const durationMs = Math.max(0, Math.round(nowMs() - startTime));
    logDiagnostic('scan_error', { source: 'upload', errorCode: error.code, durationMs });
    return { status: 'error', source: 'upload', error, durationMs };
  }

  if (file.size > MAX_IMAGE_FILE_BYTES) {
    const error = createScanError('FILE_TOO_LARGE');
    const durationMs = Math.max(0, Math.round(nowMs() - startTime));
    logDiagnostic('scan_error', { source: 'upload', errorCode: error.code, durationMs });
    return { status: 'error', source: 'upload', error, durationMs };
  }

  const createObjectUrl = deps?.createObjectUrl ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectUrl = deps?.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url));
  const decodeFromUrl = deps?.decodeFromUrl ?? defaultDecodeFromUrl;

  const objectUrl = createObjectUrl(file);
  let rawText: string;
  try {
    rawText = await decodeFromUrl(objectUrl);
  } catch {
    const error = createScanError('QR_NOT_FOUND');
    const durationMs = Math.max(0, Math.round(nowMs() - startTime));
    logDiagnostic('scan_error', { source: 'upload', errorCode: error.code, durationMs });
    return { status: 'error', source: 'upload', error, durationMs };
  } finally {
    revokeObjectUrl(objectUrl);
  }

  const parsed = parseAndValidateCccdPayload(rawText);
  const durationMs = Math.max(0, Math.round(nowMs() - startTime));

  if (!parsed.ok) {
    logDiagnostic('scan_error', {
      source: 'upload',
      errorCode: parsed.error.code,
      durationMs,
    });
    return {
      status: 'error',
      source: 'upload',
      error: parsed.error,
      durationMs,
    };
  }

  logDiagnostic('scan_success', { source: 'upload', durationMs });
  return {
    status: 'success',
    source: 'upload',
    record: parsed.record,
    durationMs,
  };
}
