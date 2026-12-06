import { describe, expect, it, vi } from 'vitest';
import {
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  QRCodeReader,
  RGBLuminanceSource,
} from '@zxing/library';
import QRCode from 'qrcode';
import {
  MAX_IMAGE_FILE_BYTES,
  scanCccdFromImageFile,
} from '../../src/adapters/image-decoder';
import { extractUtf8FromReadResult } from '../../src/adapters/qr-engine';
import {
  SYNTHETIC_CCCD_WITH_OLD_ID,
  SYNTHETIC_NON_CCCD_ACCESS_QR_URL,
} from '../fixtures/synthetic-cccd';

function decodeSyntheticQrWithZxing(payload: string): string {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const margin = 4;
  const scale = 4;
  const size = (count + margin * 2) * scale;
  const rgb = new Int32Array(size * size);
  rgb.fill(0x00ffffff);

  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (qr.modules.get(r, c)) {
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            rgb[((r + margin) * scale + dy) * size + ((c + margin) * scale + dx)] = 0;
          }
        }
      }
    }
  }

  const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(rgb, size, size)));
  const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.CHARACTER_SET, 'UTF-8']]);
  return new QRCodeReader().decode(bitmap, hints).getText();
}

describe('Fallback Image Upload Flow Integration Tests (T024 & T029)', () => {
  it('rejects unsupported MIME types (e.g. PDF) with UNSUPPORTED_FILE_TYPE', async () => {
    const pdf = new File(['%PDF-1.4'], 'card.pdf', { type: 'application/pdf' });
    const result = await scanCccdFromImageFile(pdf);

    expect(result.status).toBe('error');
    expect(result.source).toBe('upload');
    if (result.status === 'error') {
      expect(result.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    }
  });

  it('rejects image files exceeding 10 MB with FILE_TOO_LARGE', async () => {
    const oversized = {
      name: 'huge.png',
      type: 'image/png',
      size: MAX_IMAGE_FILE_BYTES + 1,
    } as File;

    const result = await scanCccdFromImageFile(oversized);
    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.code).toBe('FILE_TOO_LARGE');
    }
  });

  it('decodes valid synthetic CCCD image, revokes ObjectURL in finally, and completes in < 2000 ms (SC-001)', async () => {
    const createObjectUrlSpy = vi.fn().mockReturnValue('blob:synthetic-cccd');
    const revokeObjectUrlSpy = vi.fn();
    const file = new File([new Uint8Array([137, 80, 78, 71])], 'cccd.png', {
      type: 'image/png',
    });

    const result = await scanCccdFromImageFile(file, {
      createObjectUrl: createObjectUrlSpy,
      revokeObjectUrl: revokeObjectUrlSpy,
      decodeFromUrl: async () => decodeSyntheticQrWithZxing(SYNTHETIC_CCCD_WITH_OLD_ID),
    });

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:synthetic-cccd');
    expect(result.status).toBe('success');
    expect(result.source).toBe('upload');
    expect(result.durationMs).toBeLessThan(2000);
    if (result.status === 'success') {
      expect(result.record.cccdNumber).toBe('001200000001');
      expect(result.record.fullName).toBe('NGUYỄN VĂN MẪU');
    }
  });

  it('returns QR_NOT_FOUND and still revokes ObjectURL when decoder fails to detect a QR', async () => {
    const revokeObjectUrlSpy = vi.fn();
    const file = new File([new Uint8Array([1, 2, 3])], 'blank.webp', { type: 'image/webp' });

    const result = await scanCccdFromImageFile(file, {
      createObjectUrl: () => 'blob:blank-image',
      revokeObjectUrl: revokeObjectUrlSpy,
      decodeFromUrl: async () => {
        throw new Error('No MultiFormat Readers were able to detect the code.');
      },
    });

    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:blank-image');
    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.code).toBe('QR_NOT_FOUND');
    }
  });

  it('returns NOT_CCCD_FORMAT when uploaded image contains a non-CCCD QR (e.g. Access QR URL)', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'access-qr.jpg', { type: 'image/jpeg' });

    const result = await scanCccdFromImageFile(file, {
      createObjectUrl: () => 'blob:access-qr',
      revokeObjectUrl: vi.fn(),
      decodeFromUrl: async () => SYNTHETIC_NON_CCCD_ACCESS_QR_URL,
    });

    expect(result.status).toBe('error');
    if (result.status === 'error') {
      expect(result.error.code).toBe('NOT_CCCD_FORMAT');
    }
  });

  it('recovers Vietnamese UTF-8 diacritics cleanly from raw QR bytes even when text had mojibake', () => {
    const rawUtf8Bytes = new TextEncoder().encode(SYNTHETIC_CCCD_WITH_OLD_ID);
    const recovered = extractUtf8FromReadResult({
      text: 'NGUYÃN VÄN MẪU',
      bytes: rawUtf8Bytes,
    });
    expect(recovered).toBe(SYNTHETIC_CCCD_WITH_OLD_ID);
  });
});
