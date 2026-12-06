import { describe, expect, it } from 'vitest';
import { createScanError, ERROR_CATALOG } from '../../src/core/errors';
import { parseAndValidateCccdPayload } from '../../src/core/parser';
import { EphemeralDisplayController } from '../../src/core/display-state';
import type { ScanErrorCode } from '../../src/core/types';
import {
  SYNTHETIC_CCCD_WITH_OLD_ID,
  SYNTHETIC_INVALID_CCCD_SHORT_NUMBER,
  SYNTHETIC_NON_CCCD_ACCESS_QR_URL,
} from '../fixtures/synthetic-cccd';

const ALL_ERROR_CODES: ScanErrorCode[] = [
  'INSECURE_CONTEXT',
  'CAMERA_PERMISSION_DENIED',
  'CAMERA_NOT_AVAILABLE',
  'UNSUPPORTED_FILE_TYPE',
  'FILE_TOO_LARGE',
  'QR_NOT_FOUND',
  'NOT_CCCD_FORMAT',
  'INVALID_CCCD_FIELD',
];

describe('CCCD Core Contract Tests (T008)', () => {
  it('defines Vietnamese messageVi and hintVi for all 8 ScanErrorCode values', () => {
    expect(Object.keys(ERROR_CATALOG).sort()).toEqual([...ALL_ERROR_CODES].sort());

    for (const code of ALL_ERROR_CODES) {
      const error = createScanError(code);
      expect(error.code).toBe(code);
      expect(error.messageVi.length).toBeGreaterThan(10);
      expect(error.hintVi && error.hintVi.length).toBeGreaterThan(10);
    }
  });

  it('returns discriminated ParseOutcome with complete CitizenIdRecord on valid payload', () => {
    const fixedNow = new Date('2026-12-06T06:00:00.000Z');
    const outcome = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_OLD_ID, fixedNow);

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.record).toEqual({
        cccdNumber: '001200000001',
        oldIdNumber: '012345678',
        fullName: 'NGUYỄN VĂN MẪU',
        dateOfBirthIso: '1995-08-15',
        dateOfBirthDisplay: '15/08/1995',
        gender: 'Nam',
        permanentAddress: 'Số 12, Phố Hàng Bài, Quận Hoàn Kiếm, Hà Nội',
        issueDateIso: '2021-05-10',
        issueDateDisplay: '10/05/2021',
        extraFields: [],
        scannedAtIso: '2026-12-06T06:00:00.000Z',
      });
    }
  });

  it('never leaks raw QR strings or PII inside ScanError objects', () => {
    const malformed = parseAndValidateCccdPayload(SYNTHETIC_INVALID_CCCD_SHORT_NUMBER);
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      const serialized = JSON.stringify(malformed.error);
      expect(malformed.error.code).toBe('INVALID_CCCD_FIELD');
      expect(malformed.error.invalidField).toBe('cccdNumber');
      expect(serialized).not.toContain('NGUYỄN VĂN MẪU');
      expect(serialized).not.toContain('00120000001');
    }

    const urlQr = parseAndValidateCccdPayload(SYNTHETIC_NON_CCCD_ACCESS_QR_URL);
    expect(urlQr.ok).toBe(false);
    if (!urlQr.ok) {
      expect(urlQr.error.code).toBe('NOT_CCCD_FORMAT');
      expect(JSON.stringify(urlQr.error)).not.toContain(SYNTHETIC_NON_CCCD_ACCESS_QR_URL);
    }
  });

  it('fulfills EphemeralDisplayController single-record contract', () => {
    const controller = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });
    const observed: Array<string | null> = [];
    const unsubscribe = controller.subscribe((state) => {
      observed.push(state.currentRecord?.cccdNumber ?? null);
    });

    const parsed = parseAndValidateCccdPayload(
      SYNTHETIC_CCCD_WITH_OLD_ID,
      new Date('2026-12-06T06:00:00.000Z'),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const active = controller.setRecord(parsed.record);
      expect(active.currentRecord?.cccdNumber).toBe('001200000001');
      expect(active.remainingSeconds).toBe(180);

      const cleared = controller.clear();
      expect(cleared.currentRecord).toBeNull();
      expect(cleared.remainingSeconds).toBe(0);
    }

    unsubscribe();
    expect(observed).toEqual(['001200000001', null]);
  });
});
