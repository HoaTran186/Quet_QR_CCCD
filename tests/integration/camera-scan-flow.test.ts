import { describe, expect, it, vi } from 'vitest';
import { CameraScannerController } from '../../src/adapters/camera-scanner';
import { EphemeralDisplayController } from '../../src/core/display-state';
import type { ScanResult } from '../../src/core/types';
import {
  SYNTHETIC_CCCD_WITHOUT_OLD_ID,
  SYNTHETIC_CCCD_WITH_OLD_ID,
  SYNTHETIC_NON_CCCD_ACCESS_QR_URL,
} from '../fixtures/synthetic-cccd';

function createMockStream() {
  const stopSpy = vi.fn();
  const track = { stop: stopSpy } as unknown as MediaStreamTrack;
  const stream = {
    getTracks: () => [track],
  } as unknown as MediaStream;
  return { stream, stopSpy };
}

describe('Camera Scan Flow Integration Tests (T010)', () => {
  it('emits INSECURE_CONTEXT error when browser is not in a secure context', async () => {
    const results: ScanResult[] = [];
    const controller = new CameraScannerController({
      isSecureContext: () => false,
    });
    const videoEl = document.createElement('video');

    await controller.start(videoEl, (res) => results.push(res));

    expect(controller.isActive()).toBe(false);
    expect(results).toHaveLength(1);
    expect(results[0]?.status).toBe('error');
    if (results[0]?.status === 'error') {
      expect(results[0].error.code).toBe('INSECURE_CONTEXT');
    }
  });

  it('emits CAMERA_PERMISSION_DENIED when user denies camera permission', async () => {
    const results: ScanResult[] = [];
    const getUserMedia = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));

    const controller = new CameraScannerController({
      isSecureContext: () => true,
      getUserMedia,
    });
    const videoEl = document.createElement('video');

    await controller.start(videoEl, (res) => results.push(res));

    expect(controller.isActive()).toBe(false);
    expect(results[0]?.status).toBe('error');
    if (results[0]?.status === 'error') {
      expect(results[0].error.code).toBe('CAMERA_PERMISSION_DENIED');
    }
  });

  it('requests rear camera, auto-stops and releases stream tracks upon valid CCCD scan, and overwrites previous record on rescan', async () => {
    const { stream, stopSpy } = createMockStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    let triggerDecode: (text: string) => void = () => {
      throw new Error('Decoder callback was not initialized');
    };
    const stopReaderSpy = vi.fn();

    const controller = new CameraScannerController({
      isSecureContext: () => true,
      getUserMedia,
      startStreamDecode: (_stream, _videoEl, onPayload) => {
        triggerDecode = onPayload;
        return { stop: stopReaderSpy };
      },
    });

    const display = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });
    const results: ScanResult[] = [];
    const videoEl = document.createElement('video');

    await controller.start(videoEl, (res) => {
      results.push(res);
      if (res.status === 'success') {
        display.setRecord(res.record);
      }
    });

    expect(getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({
        video: expect.objectContaining({
          facingMode: { ideal: 'environment' },
        }),
        audio: false,
      }),
    );
    expect(controller.isActive()).toBe(true);

    // Trigger first valid CCCD scan
    triggerDecode(SYNTHETIC_CCCD_WITH_OLD_ID);

    expect(controller.isActive()).toBe(false);
    expect(stopReaderSpy).toHaveBeenCalledTimes(1);
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(videoEl.srcObject).toBeNull();
    expect(display.getState().currentRecord?.cccdNumber).toBe('001200000001');

    // Rescan a second card -> replaces first record cleanly
    const second = createMockStream();
    getUserMedia.mockResolvedValueOnce(second.stream);
    await controller.start(videoEl, (res) => {
      results.push(res);
      if (res.status === 'success') {
        display.setRecord(res.record);
      }
    });
    triggerDecode(SYNTHETIC_CCCD_WITHOUT_OLD_ID);

    expect(display.getState().currentRecord?.cccdNumber).toBe('001200000002');
    expect(display.getState().currentRecord?.oldIdNumber).toBeNull();

    // Clear state immediately
    display.clear();
    expect(display.getState().currentRecord).toBeNull();
  });

  it('throttles repeated non-CCCD QR errors within 1500 ms without stopping camera', async () => {
    const { stream } = createMockStream();
    let now = 10_000;
    let triggerDecode: (text: string) => void = () => {
      throw new Error('Decoder callback was not initialized');
    };

    const controller = new CameraScannerController({
      isSecureContext: () => true,
      getUserMedia: vi.fn().mockResolvedValue(stream),
      nowMs: () => now,
      startStreamDecode: (_stream, _videoEl, onPayload) => {
        triggerDecode = onPayload;
        return { stop: vi.fn() };
      },
    });

    const results: ScanResult[] = [];
    const videoEl = document.createElement('video');
    await controller.start(videoEl, (res) => results.push(res));

    triggerDecode(SYNTHETIC_NON_CCCD_ACCESS_QR_URL);
    now += 400;
    triggerDecode(SYNTHETIC_NON_CCCD_ACCESS_QR_URL);
    now += 1600;
    triggerDecode(SYNTHETIC_NON_CCCD_ACCESS_QR_URL);

    expect(controller.isActive()).toBe(true);
    expect(results).toHaveLength(2);
    expect(results[0]?.status === 'error' && results[0].error.code).toBe('NOT_CCCD_FORMAT');

    controller.stop();
    expect(controller.isActive()).toBe(false);
  });
});
