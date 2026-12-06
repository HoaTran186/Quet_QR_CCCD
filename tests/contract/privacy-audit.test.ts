import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDefaultScannerUrl } from '../../src/core/access-qr';
import { clearDiagnosticEvents, getDiagnosticEvents } from '../../src/core/logger';
import { scanCccdFromImageFile } from '../../src/adapters/image-decoder';
import { exportAccessQrPngDataUrl } from '../../src/adapters/qr-renderer';
import {
  SYNTHETIC_CCCD_WITH_OLD_ID,
  SYNTHETIC_INVALID_CCCD_SHORT_NUMBER,
  SYNTHETIC_URLS,
} from '../fixtures/synthetic-cccd';

const ROOT_DIR = path.resolve(__dirname, '../..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (entry.isFile() && /\.(ts|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('Privacy & Offline Audit Contract Tests (T028)', () => {
  it('contains zero outbound network APIs, zero persistent browser storage APIs, and zero console logging in src/', () => {
    const forbiddenPatterns: Array<[string, RegExp]> = [
      ['fetch()', /\bfetch\s*\(/],
      ['XMLHttpRequest', /\bXMLHttpRequest\b/],
      ['navigator.sendBeacon', /\bsendBeacon\b/],
      ['WebSocket', /\bWebSocket\b/],
      ['localStorage', /\blocalStorage\b/],
      ['sessionStorage', /\bsessionStorage\b/],
      ['indexedDB', /\bindexedDB\b/],
      ['document.cookie', /\bdocument\.cookie\b/],
      ['console.*', /\bconsole\.(log|info|debug|warn|error)\b/],
    ];

    const files = collectSourceFiles(SRC_DIR);
    expect(files.length).toBeGreaterThanOrEqual(10);

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const [label, regex] of forbiddenPatterns) {
        expect(content, `Forbidden API ${label} found in ${filePath}`).not.toMatch(regex);
      }
    }
  });

  it('contains zero external CDN scripts, stylesheets, or font URLs in index.html', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    expect(html).not.toMatch(/https?:\/\//i);
  });

  it('strips query parameters from default Access QR URL so no PII or tracking leaks into generated QR', () => {
    const clean = getDefaultScannerUrl(
      'https://cccd.example.vn/index.html?cccd=001200000001&name=NGUYEN#scan',
    );
    expect(clean).toBe('https://cccd.example.vn/index.html#scan');
    expect(clean).not.toContain('001200000001');
    expect(clean).not.toContain('NGUYEN');
  });

  it('records zero citizen PII in diagnostic logs across success, error, and Access QR flows', async () => {
    clearDiagnosticEvents();

    const okFile = new File([new Uint8Array([1, 2, 3])], 'ok.png', { type: 'image/png' });
    await scanCccdFromImageFile(okFile, {
      createObjectUrl: () => 'blob:ok',
      revokeObjectUrl: () => undefined,
      decodeFromUrl: async () => SYNTHETIC_CCCD_WITH_OLD_ID,
    });

    const badFile = new File([new Uint8Array([1, 2, 3])], 'bad.png', { type: 'image/png' });
    await scanCccdFromImageFile(badFile, {
      createObjectUrl: () => 'blob:bad',
      revokeObjectUrl: () => undefined,
      decodeFromUrl: async () => SYNTHETIC_INVALID_CCCD_SHORT_NUMBER,
    });

    await exportAccessQrPngDataUrl(SYNTHETIC_URLS.validHttps);

    const serializedLogs = JSON.stringify(getDiagnosticEvents());
    expect(serializedLogs).toContain('scan_success');
    expect(serializedLogs).toContain('scan_error');
    expect(serializedLogs).toContain('access_qr_rendered');
    expect(serializedLogs).not.toContain('001200000001');
    expect(serializedLogs).not.toContain('012345678');
    expect(serializedLogs).not.toContain('NGUYỄN VĂN MẪU');
    expect(serializedLogs).not.toContain('Hàng Bài');
  });
});
