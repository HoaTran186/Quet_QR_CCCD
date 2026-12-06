import { createScanError } from './errors';
import type { ParseOutcome } from './types';
import {
  formatDateToIsoDay,
  isDateOnOrBefore,
  isValidCccdNumber,
  isValidFullName,
  isValidOldIdNumber,
  isValidPermanentAddress,
  parseDdMmYyyyDate,
  parseGender,
} from './validator';

const MINIMUM_CCCD_FIELDS = 7;

/**
 * Pure parser and validator for official Vietnamese CCCD pipe-delimited ('|') UTF-8 QR payloads.
 * Preserves leading zeros on ID numbers and stores fields beyond index 6 in extraFields.
 */
export function parseAndValidateCccdPayload(
  rawPayload: string,
  nowDate: Date = new Date(),
): ParseOutcome {
  if (typeof rawPayload !== 'string' || rawPayload.length === 0) {
    return { ok: false, error: createScanError('NOT_CCCD_FORMAT') };
  }

  const sanitized = rawPayload
    .normalize('NFC')
    .replace(/^\uFEFF/, '')
    .replace(/[\u0000-\u001F\u007F]/g, '');
  const parts = sanitized.split('|');

  if (parts.length < MINIMUM_CCCD_FIELDS) {
    return { ok: false, error: createScanError('NOT_CCCD_FORMAT') };
  }

  const cccdRaw = (parts[0] ?? '').trim();
  const oldIdRaw = (parts[1] ?? '').trim();
  const fullNameRaw = (parts[2] ?? '').trim();
  const dobRaw = (parts[3] ?? '').trim();
  const genderRaw = (parts[4] ?? '').trim();
  const addressRaw = (parts[5] ?? '').trim();
  const issueDateRaw = (parts[6] ?? '').trim();
  const extraFields = parts.slice(MINIMUM_CCCD_FIELDS).map((field) => field.trim());

  if (!isValidCccdNumber(cccdRaw)) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'cccdNumber') };
  }

  if (!isValidOldIdNumber(oldIdRaw)) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'oldIdNumber') };
  }

  if (!isValidFullName(fullNameRaw)) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'fullName') };
  }

  const parsedDob = parseDdMmYyyyDate(dobRaw);
  const todayIso = formatDateToIsoDay(nowDate);
  if (!parsedDob || !isDateOnOrBefore(parsedDob.iso, todayIso)) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'dateOfBirth') };
  }

  const gender = parseGender(genderRaw);
  if (!gender) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'gender') };
  }

  if (!isValidPermanentAddress(addressRaw)) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'permanentAddress') };
  }

  const parsedIssueDate = parseDdMmYyyyDate(issueDateRaw);
  if (!parsedIssueDate || !isDateOnOrBefore(parsedDob.iso, parsedIssueDate.iso)) {
    return { ok: false, error: createScanError('INVALID_CCCD_FIELD', 'issueDate') };
  }

  return {
    ok: true,
    record: {
      cccdNumber: cccdRaw,
      oldIdNumber: oldIdRaw === '' ? null : oldIdRaw,
      fullName: fullNameRaw,
      dateOfBirthIso: parsedDob.iso,
      dateOfBirthDisplay: parsedDob.display,
      gender,
      permanentAddress: addressRaw,
      issueDateIso: parsedIssueDate.iso,
      issueDateDisplay: parsedIssueDate.display,
      extraFields,
      scannedAtIso: nowDate.toISOString(),
    },
  };
}
