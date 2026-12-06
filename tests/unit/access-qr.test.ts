import { describe, expect, it } from 'vitest';
import { buildAccessQrConfig, DEFAULT_ACCESS_QR_TITLE_VI } from '../../src/core/access-qr';
import { SYNTHETIC_URLS } from '../fixtures/synthetic-cccd';

describe('Access QR Config Unit Tests (T017)', () => {
  it('accepts valid HTTPS URL with secure context flag true and no warning', () => {
    const config = buildAccessQrConfig(SYNTHETIC_URLS.validHttps);

    expect(config.isValid).toBe(true);
    expect(config.isSecureContextUrl).toBe(true);
    expect(config.targetUrl).toBe(SYNTHETIC_URLS.validHttps);
    expect(config.titleVi).toBe(DEFAULT_ACCESS_QR_TITLE_VI);
    expect(config.warningVi).toBeNull();
    expect(config.errorVi).toBeNull();
  });

  it('treats localhost and 127.0.0.1 over HTTP as secure contexts for local testing', () => {
    const localhostCfg = buildAccessQrConfig(SYNTHETIC_URLS.validLocalhost);
    expect(localhostCfg.isValid).toBe(true);
    expect(localhostCfg.isSecureContextUrl).toBe(true);
    expect(localhostCfg.warningVi).toBeNull();

    const loopbackCfg = buildAccessQrConfig(SYNTHETIC_URLS.validLoopback);
    expect(loopbackCfg.isValid).toBe(true);
    expect(loopbackCfg.isSecureContextUrl).toBe(true);
    expect(loopbackCfg.warningVi).toBeNull();
  });

  it('marks non-local HTTP URL as valid but warns that mobile browsers require HTTPS for camera', () => {
    const config = buildAccessQrConfig(SYNTHETIC_URLS.insecureLanHttp);

    expect(config.isValid).toBe(true);
    expect(config.isSecureContextUrl).toBe(false);
    expect(config.warningVi).toBeTruthy();
    expect(config.warningVi).toContain('HTTPS');
    expect(config.errorVi).toBeNull();
  });

  it('strips embedded credentials from URLs and enforces 512-character max length', () => {
    const cleaned = buildAccessQrConfig(SYNTHETIC_URLS.withCredentials);
    expect(cleaned.isValid).toBe(true);
    expect(cleaned.targetUrl).not.toContain('user');
    expect(cleaned.targetUrl).not.toContain('secret');
    expect(cleaned.targetUrl).toBe('https://cccd-demo.example.vn/#scan');

    const tooLong = `https://cccd-demo.example.vn/${'a'.repeat(500)}`;
    const rejected = buildAccessQrConfig(tooLong);
    expect(rejected.isValid).toBe(false);
    expect(rejected.errorVi).toBeTruthy();
  });

  it('rejects malformed URLs and forbidden schemes (javascript:, data:)', () => {
    for (const badUrl of [
      '',
      '   ',
      SYNTHETIC_URLS.invalidSyntax,
      SYNTHETIC_URLS.forbiddenJavascript,
      SYNTHETIC_URLS.forbiddenData,
    ]) {
      const cfg = buildAccessQrConfig(badUrl);
      expect(cfg.isValid).toBe(false);
      expect(cfg.isSecureContextUrl).toBe(false);
      expect(cfg.errorVi).toBeTruthy();
    }
  });

  it('validates custom Vietnamese title length (1..100 chars) and falls back cleanly when blank', () => {
    const custom = buildAccessQrConfig(SYNTHETIC_URLS.validHttps, 'Quét mã để xem thông tin CCCD');
    expect(custom.titleVi).toBe('Quét mã để xem thông tin CCCD');

    const trimmed = buildAccessQrConfig(SYNTHETIC_URLS.validHttps, '   ');
    expect(trimmed.titleVi).toBe(DEFAULT_ACCESS_QR_TITLE_VI);

    const capped = buildAccessQrConfig(SYNTHETIC_URLS.validHttps, 'T'.repeat(130));
    expect(capped.titleVi.length).toBe(100);
  });
});
