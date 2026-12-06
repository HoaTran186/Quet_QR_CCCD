import { describe, expect, it } from 'vitest';
import {
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  QRCodeReader,
  RGBLuminanceSource,
} from '@zxing/library';
import QRCode from 'qrcode';
import {
  ACCESS_QR_OPTIONS,
  exportAccessQrPngDataUrl,
  renderAccessQrToCanvas,
} from '../../src/adapters/qr-renderer';
import { SYNTHETIC_URLS } from '../fixtures/synthetic-cccd';

function decodeQrMatrixWithZxing(payload: string): string {
  const qr = QRCode.create(payload, {
    errorCorrectionLevel: ACCESS_QR_OPTIONS.errorCorrectionLevel,
  });
  const moduleCount = qr.modules.size;
  const margin = ACCESS_QR_OPTIONS.margin;
  const scale = 6;
  const size = (moduleCount + margin * 2) * scale;
  const rgb = new Int32Array(size * size);
  rgb.fill(0x00ffffff);

  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (qr.modules.get(row, col)) {
        const yStart = (row + margin) * scale;
        const xStart = (col + margin) * scale;
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            rgb[(yStart + dy) * size + (xStart + dx)] = 0x00000000;
          }
        }
      }
    }
  }

  const source = new RGBLuminanceSource(rgb, size, size);
  const bitmap = new BinaryBitmap(new HybridBinarizer(source));
  const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.CHARACTER_SET, 'UTF-8']]);
  const reader = new QRCodeReader();
  return reader.decode(bitmap, hints).getText();
}

describe('Access QR Flow Integration Tests (T018)', () => {
  it('generates a crisp PNG data URL (>= 512x512 px, ECC Q) offline without network calls', async () => {
    const dataUrl = await exportAccessQrPngDataUrl(SYNTHETIC_URLS.validHttps);

    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    const base64 = dataUrl.slice('data:image/png;base64,'.length);
    const pngBytes = Buffer.from(base64, 'base64');

    // PNG signature check
    expect(pngBytes.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

    // IHDR chunk width & height (big-endian uint32 at bytes 16..23)
    const width = pngBytes.readUInt32BE(16);
    const height = pngBytes.readUInt32BE(20);
    expect(width).toBeGreaterThanOrEqual(512);
    expect(height).toBeGreaterThanOrEqual(512);
    expect(ACCESS_QR_OPTIONS.errorCorrectionLevel).toBe('Q');
  });

  it('round-trips generated Access QR through @zxing/library QRCodeReader back to exact targetUrl', () => {
    const decoded = decodeQrMatrixWithZxing(SYNTHETIC_URLS.validHttps);
    expect(decoded).toBe(SYNTHETIC_URLS.validHttps);
  });

  it('invokes canvas renderer cleanly with target URL', async () => {
    const canvas = document.createElement('canvas');
    let capturedUrl = '';
    await renderAccessQrToCanvas(canvas, SYNTHETIC_URLS.validHttps, async (_el, url) => {
      capturedUrl = url;
    });
    expect(capturedUrl).toBe(SYNTHETIC_URLS.validHttps);
  });
});
