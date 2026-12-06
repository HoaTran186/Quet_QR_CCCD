import { describe, expect, it } from 'vitest';
import { parseAndValidateCccdPayload } from '../../src/core/parser';
import {
  SYNTHETIC_CCCD_WITHOUT_OLD_ID,
  SYNTHETIC_CCCD_WITH_EXTRA_FIELDS,
  SYNTHETIC_CCCD_WITH_OLD_ID,
  SYNTHETIC_EMPTY_ADDRESS,
  SYNTHETIC_EMPTY_NAME,
  SYNTHETIC_INVALID_CCCD_SHORT_NUMBER,
  SYNTHETIC_INVALID_FUTURE_DOB,
  SYNTHETIC_INVALID_GENDER,
  SYNTHETIC_INVALID_ISSUE_BEFORE_DOB,
  SYNTHETIC_INVALID_LEAP_DATE,
  SYNTHETIC_INVALID_OLD_ID,
  SYNTHETIC_NON_CCCD_ACCESS_QR_URL,
  SYNTHETIC_NON_CCCD_VIETQR,
} from '../fixtures/synthetic-cccd';

const FIXED_NOW = new Date('2026-12-06T06:00:00.000Z');

describe('CCCD Parser & Validator Unit Tests (T009)', () => {
  it('parses valid 7-field CCCD with leading zeros and Vietnamese UTF-8 diacritics', () => {
    const result = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_OLD_ID, FIXED_NOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.cccdNumber).toBe('001200000001');
      expect(result.record.oldIdNumber).toBe('012345678');
      expect(result.record.fullName).toBe('NGUYỄN VĂN MẪU');
      expect(result.record.dateOfBirthDisplay).toBe('15/08/1995');
      expect(result.record.gender).toBe('Nam');
      expect(result.record.permanentAddress).toBe(
        'Số 12, Phố Hàng Bài, Quận Hoàn Kiếm, Hà Nội',
      );
      expect(result.record.issueDateDisplay).toBe('10/05/2021');
      expect(result.record.extraFields).toEqual([]);
    }
  });

  it('accepts empty old CMND and valid leap-year date 29/02/2000', () => {
    const result = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITHOUT_OLD_ID, FIXED_NOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.cccdNumber).toBe('001200000002');
      expect(result.record.oldIdNumber).toBeNull();
      expect(result.record.dateOfBirthIso).toBe('2000-02-29');
      expect(result.record.dateOfBirthDisplay).toBe('29/02/2000');
      expect(result.record.gender).toBe('Nữ');
    }
  });

  it('preserves trailing extraFields when card payload has more than 7 fields', () => {
    const result = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_EXTRA_FIELDS, FIXED_NOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.cccdNumber).toBe('079200000003');
      expect(result.record.extraFields).toEqual(['EXTRA_V2', 'META_OK']);
    }
  });

  it('normalizes NFD Vietnamese text and uppercase gender ("NAM"/"NỮ") to NFC', () => {
    const nfdPayload =
      '001200000009||TRẦN THỊ MẪU|15081995|NỮ|Phường Bến Nghé, TP. Hồ Chí Minh|10052021'.normalize(
        'NFD',
      );
    const result = parseAndValidateCccdPayload(nfdPayload, FIXED_NOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.gender).toBe('Nữ');
      expect(result.record.fullName).toBe('TRẦN THỊ MẪU');
      expect(result.record.permanentAddress).toBe('Phường Bến Nghé, TP. Hồ Chí Minh');
    }
  });

  it('rejects Access QR URL and VietQR payloads with NOT_CCCD_FORMAT', () => {
    const accessQrRes = parseAndValidateCccdPayload(SYNTHETIC_NON_CCCD_ACCESS_QR_URL, FIXED_NOW);
    expect(accessQrRes.ok).toBe(false);
    if (!accessQrRes.ok) {
      expect(accessQrRes.error.code).toBe('NOT_CCCD_FORMAT');
    }

    const vietQrRes = parseAndValidateCccdPayload(SYNTHETIC_NON_CCCD_VIETQR, FIXED_NOW);
    expect(vietQrRes.ok).toBe(false);
    if (!vietQrRes.ok) {
      expect(vietQrRes.error.code).toBe('NOT_CCCD_FORMAT');
    }
  });

  it('rejects invalid CCCD number, old CMND, dates, gender, empty/overlong name and address', () => {
    const cases: Array<[string, string]> = [
      [SYNTHETIC_INVALID_CCCD_SHORT_NUMBER, 'cccdNumber'],
      [SYNTHETIC_INVALID_OLD_ID, 'oldIdNumber'],
      [SYNTHETIC_INVALID_LEAP_DATE, 'dateOfBirth'],
      [SYNTHETIC_INVALID_FUTURE_DOB, 'dateOfBirth'],
      [SYNTHETIC_INVALID_ISSUE_BEFORE_DOB, 'issueDate'],
      [SYNTHETIC_INVALID_GENDER, 'gender'],
      [SYNTHETIC_EMPTY_NAME, 'fullName'],
      [SYNTHETIC_EMPTY_ADDRESS, 'permanentAddress'],
      [
        `001200000001||${'A'.repeat(121)}|15081995|Nam|Hà Nội|10052021`,
        'fullName',
      ],
      [
        `001200000001||NGUYỄN VĂN MẪU|15081995|Nam|${'B'.repeat(301)}|10052021`,
        'permanentAddress',
      ],
    ];

    for (const [payload, expectedField] of cases) {
      const outcome = parseAndValidateCccdPayload(payload, FIXED_NOW);
      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.error.code).toBe('INVALID_CCCD_FIELD');
        expect(outcome.error.invalidField).toBe(expectedField);
      }
    }
  });
});
