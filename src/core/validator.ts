import type { CitizenGender } from './types';

export const CCCD_NUMBER_REGEX = /^\d{12}$/;
export const OLD_ID_NUMBER_REGEX = /^\d{9}$/;
export const DDMMYYYY_REGEX = /^(\d{2})(\d{2})(\d{4})$/;
export const MAX_FULL_NAME_LENGTH = 120;
export const MAX_ADDRESS_LENGTH = 300;

export interface ParsedCalendarDate {
  iso: string;
  display: string;
}

export function isValidCccdNumber(value: string): boolean {
  return CCCD_NUMBER_REGEX.test(value);
}

export function isValidOldIdNumber(value: string): boolean {
  return value === '' || OLD_ID_NUMBER_REGEX.test(value);
}

export function isValidFullName(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 1 && trimmed.length <= MAX_FULL_NAME_LENGTH;
}

export function isValidPermanentAddress(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length >= 1 && trimmed.length <= MAX_ADDRESS_LENGTH;
}

export function parseGender(value: string): CitizenGender | null {
  const normalized = value.normalize('NFC').trim().toLowerCase();
  if (normalized === 'nam') {
    return 'Nam';
  }
  if (normalized === 'nữ') {
    return 'Nữ';
  }
  return null;
}

export function parseDdMmYyyyDate(value: string): ParsedCalendarDate | null {
  const match = DDMMYYYY_REGEX.exec(value);
  if (!match) {
    return null;
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  const dd = match[1]!;
  const mm = match[2]!;
  const yyyy = match[3]!;
  return {
    iso: `${yyyy}-${mm}-${dd}`,
    display: `${dd}/${mm}/${yyyy}`,
  };
}

export function formatDateToIsoDay(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isDateOnOrBefore(earlierIso: string, laterIso: string): boolean {
  return earlierIso <= laterIso;
}
