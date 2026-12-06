import { BrowserQRCodeReader } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import {
  prepareZXingModule,
  readBarcodes,
  type ReadResult,
  type ReaderOptions,
} from 'zxing-wasm/reader';
import zxingReaderWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

interface NativeDetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap | Blob,
  ) => Promise<NativeDetectedBarcode[]>;
}

interface NativeBarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

const ZXING_PRIMARY_OPTIONS: ReaderOptions = {
  formats: ['QRCode'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
  tryDenoise: true,
  binarizer: 'LocalAverage',
  textMode: 'Plain',
  characterSet: 'UTF8',
  maxNumberOfSymbols: 2,
};

const ZXING_SECONDARY_OPTIONS: ReaderOptions = {
  ...ZXING_PRIMARY_OPTIONS,
  binarizer: 'GlobalHistogram',
};

let wasmPrepared = false;
let nativeDetectorPromise: Promise<NativeBarcodeDetector | null> | null = null;
const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });

function ensureWasmPrepared(): void {
  if (wasmPrepared) {
    return;
  }
  wasmPrepared = true;
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? zxingReaderWasmUrl : `${prefix}${path}`,
    },
  });
}

/**
 * Extracts clean UTF-8 text from zxing-wasm ReadResult, recovering Vietnamese diacritics
 * from raw bytes even when the printed QR omits an explicit UTF-8 ECI header.
 */
export function extractUtf8FromReadResult(result: Pick<ReadResult, 'text' | 'bytes'>): string {
  if (result.bytes && result.bytes.length > 0) {
    try {
      const decoded = utf8FatalDecoder.decode(result.bytes);
      if (decoded.length > 0) {
        return decoded;
      }
    } catch {
      // Fall back to zxing-wasm's transcoded text when bytes are not strict UTF-8
    }
  }
  return result.text ?? '';
}

function pickBestPayload(results: ReadResult[]): string | null {
  if (results.length === 0) {
    return null;
  }
  // Prefer a pipe-delimited CCCD candidate if multiple QR codes exist in the frame
  for (const item of results) {
    const text = extractUtf8FromReadResult(item);
    if (text.includes('|')) {
      return text;
    }
  }
  const first = results[0];
  return first ? extractUtf8FromReadResult(first) || null : null;
}

async function getNativeBarcodeDetector(): Promise<NativeBarcodeDetector | null> {
  if (nativeDetectorPromise) {
    return nativeDetectorPromise;
  }

  nativeDetectorPromise = (async () => {
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      return null;
    }
    try {
      const Ctor = (window as unknown as { BarcodeDetector: NativeBarcodeDetectorConstructor })
        .BarcodeDetector;
      if (typeof Ctor.getSupportedFormats === 'function') {
        const supported = await Ctor.getSupportedFormats();
        if (!supported.includes('qr_code')) {
          return null;
        }
      }
      return new Ctor({ formats: ['qr_code'] });
    } catch {
      return null;
    }
  })();

  return nativeDetectorPromise;
}

export interface VideoCanvasPool {
  roiCanvas: HTMLCanvasElement;
  fullCanvas: HTMLCanvasElement;
}

export function createVideoCanvasPool(): VideoCanvasPool {
  return {
    roiCanvas: document.createElement('canvas'),
    fullCanvas: document.createElement('canvas'),
  };
}

function drawCenterRoi(
  videoEl: HTMLVideoElement,
  roiCanvas: HTMLCanvasElement,
): ImageData | null {
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  if (vw <= 0 || vh <= 0) {
    return null;
  }

  // Crop central square (~70% of shorter edge) matching the on-screen alignment box
  const cropSide = Math.max(160, Math.round(Math.min(vw, vh) * 0.72));
  const sx = Math.max(0, Math.round((vw - cropSide) / 2));
  const sy = Math.max(0, Math.round((vh - cropSide) / 2));

  // Upscale slightly when source crop is small so high-density CCCD modules get >= 4 px/module
  const targetSide = cropSide < 640 ? Math.min(900, Math.round(cropSide * 1.5)) : cropSide;

  if (roiCanvas.width !== targetSide || roiCanvas.height !== targetSide) {
    roiCanvas.width = targetSide;
    roiCanvas.height = targetSide;
  }

  const ctx = roiCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return null;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(videoEl, sx, sy, cropSide, cropSide, 0, 0, targetSide, targetSide);
  return ctx.getImageData(0, 0, targetSide, targetSide);
}

function drawFullFrame(
  videoEl: HTMLVideoElement,
  fullCanvas: HTMLCanvasElement,
): ImageData | null {
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  if (vw <= 0 || vh <= 0) {
    return null;
  }

  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(vw, vh));
  const tw = Math.max(1, Math.round(vw * scale));
  const th = Math.max(1, Math.round(vh * scale));

  if (fullCanvas.width !== tw || fullCanvas.height !== th) {
    fullCanvas.width = tw;
    fullCanvas.height = th;
  }

  const ctx = fullCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return null;
  }
  ctx.drawImage(videoEl, 0, 0, tw, th);
  return ctx.getImageData(0, 0, tw, th);
}

/**
 * Multi-engine high-density QR scanner for live video frames:
 * 1. Native hardware BarcodeDetector on full video (Android Chrome / Edge — < 40 ms)
 * 2. Center ROI crop -> Native BarcodeDetector + ZXing-C++ WASM (LocalAverage + tryDenoise)
 * 3. Alternating full-frame scan with ZXing-C++ WASM for off-center cards
 */
export async function decodeQrFromVideoFrame(
  videoEl: HTMLVideoElement,
  pool: VideoCanvasPool,
  attemptIndex: number,
): Promise<string | null> {
  if (videoEl.readyState < 2 || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
    return null;
  }

  const nativeDetector = await getNativeBarcodeDetector();
  if (nativeDetector) {
    try {
      const detected = await nativeDetector.detect(videoEl);
      const match = detected.find((d) => d.rawValue && d.rawValue.includes('|')) ?? detected[0];
      if (match?.rawValue) {
        return match.rawValue;
      }
    } catch {
      // Continue to ROI + WASM fallback
    }
  }

  ensureWasmPrepared();

  const roiImageData = drawCenterRoi(videoEl, pool.roiCanvas);
  if (roiImageData) {
    if (nativeDetector) {
      try {
        const roiNative = await nativeDetector.detect(pool.roiCanvas);
        const match =
          roiNative.find((d) => d.rawValue && d.rawValue.includes('|')) ?? roiNative[0];
        if (match?.rawValue) {
          return match.rawValue;
        }
      } catch {
        // Continue to WASM
      }
    }

    try {
      const wasmRoi = await readBarcodes(
        roiImageData,
        attemptIndex % 3 === 2 ? ZXING_SECONDARY_OPTIONS : ZXING_PRIMARY_OPTIONS,
      );
      const payload = pickBestPayload(wasmRoi);
      if (payload) {
        return payload;
      }
    } catch {
      // Ignore transient WASM decode failure
    }
  }

  // Every 2nd frame also scan the full video frame in case the card is off-center
  if (attemptIndex % 2 === 1) {
    const fullImageData = drawFullFrame(videoEl, pool.fullCanvas);
    if (fullImageData) {
      try {
        const wasmFull = await readBarcodes(fullImageData, ZXING_PRIMARY_OPTIONS);
        const payload = pickBestPayload(wasmFull);
        if (payload) {
          return payload;
        }
      } catch {
        // Ignore transient decode failure
      }
    }
  }

  return null;
}

async function tryCroppedRegionsFromBitmap(bitmap: ImageBitmap): Promise<string | null> {
  const regions: Array<[number, number, number, number]> = [
    // Top-right corner (standard Vietnamese CCCD QR placement on landscape photo)
    [0.45, 0, 0.55, 0.55],
    // Center crop (when user zoomed in on QR)
    [0.15, 0.15, 0.7, 0.7],
    // Top-left & bottom-right (in case photo is rotated 90/180 deg)
    [0, 0, 0.55, 0.55],
    [0.45, 0.45, 0.55, 0.55],
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return null;
  }

  for (const [rx, ry, rw, rh] of regions) {
    const sx = Math.floor(bitmap.width * rx);
    const sy = Math.floor(bitmap.height * ry);
    const sw = Math.max(1, Math.floor(bitmap.width * rw));
    const sh = Math.max(1, Math.floor(bitmap.height * rh));

    const maxCropDim = 1200;
    const scale = Math.min(2, maxCropDim / Math.max(sw, sh));
    const tw = Math.max(1, Math.round(sw * scale));
    const th = Math.max(1, Math.round(sh * scale));

    canvas.width = tw;
    canvas.height = th;
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, tw, th);
    const imageData = ctx.getImageData(0, 0, tw, th);

    try {
      const res = await readBarcodes(imageData, ZXING_PRIMARY_OPTIONS);
      const found = pickBestPayload(res);
      if (found) {
        return found;
      }
    } catch {
      // Continue trying remaining regions
    }
  }

  return null;
}

/**
 * Multi-pass offline QR decoder for uploaded or natively captured CCCD photos:
 * 1. ZXing-C++ WASM directly on original File/Blob (LocalAverage + GlobalHistogram)
 * 2. Native BarcodeDetector + targeted CCCD corner/center crop passes via ImageBitmap
 * 3. Pure-JS @zxing/browser fallback
 */
export async function decodeQrFromImageBlob(file: Blob, objectUrl: string): Promise<string> {
  ensureWasmPrepared();

  try {
    const primary = await readBarcodes(file, ZXING_PRIMARY_OPTIONS);
    const primaryHit = pickBestPayload(primary);
    if (primaryHit) {
      return primaryHit;
    }

    const secondary = await readBarcodes(file, ZXING_SECONDARY_OPTIONS);
    const secondaryHit = pickBestPayload(secondary);
    if (secondaryHit) {
      return secondaryHit;
    }
  } catch {
    // Fall through to ImageBitmap + JS fallback
  }

  if (typeof createImageBitmap === 'function') {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);

      const nativeDetector = await getNativeBarcodeDetector();
      if (nativeDetector) {
        const detected = await nativeDetector.detect(bitmap);
        const match = detected.find((d) => d.rawValue && d.rawValue.includes('|')) ?? detected[0];
        if (match?.rawValue) {
          return match.rawValue;
        }
      }

      const cropHit = await tryCroppedRegionsFromBitmap(bitmap);
      if (cropHit) {
        return cropHit;
      }
    } catch {
      // Fall through to JS reader
    } finally {
      bitmap?.close();
    }
  }

  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.CHARACTER_SET, 'UTF-8'],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const reader = new BrowserQRCodeReader(hints);
  const fallbackResult = await reader.decodeFromImageUrl(objectUrl);
  return fallbackResult.getText();
}
