import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EphemeralDisplayController,
  maskIdNumber,
} from '../../src/core/display-state';
import { parseAndValidateCccdPayload } from '../../src/core/parser';
import { ResultView } from '../../src/ui/result-view';
import {
  SYNTHETIC_CCCD_WITHOUT_OLD_ID,
  SYNTHETIC_CCCD_WITH_OLD_ID,
} from '../fixtures/synthetic-cccd';

describe('Ephemeral Display State & Privacy Unit Tests (T023)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('masks 12-digit CCCD and 9-digit old CMND numbers without mutating originals', () => {
    expect(maskIdNumber('001200000001')).toBe('0012****0001');
    expect(maskIdNumber('012345678')).toBe('012****78');
  });

  it('replaces existing record on new scan and resets countdown to 180 seconds', () => {
    vi.useFakeTimers();
    const controller = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });

    const first = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_OLD_ID);
    const second = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITHOUT_OLD_ID);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    controller.setRecord(first.record);
    vi.advanceTimersByTime(45_000);
    expect(controller.getState().remainingSeconds).toBe(135);

    controller.setRecord(second.record);
    expect(controller.getState().currentRecord?.cccdNumber).toBe('001200000002');
    expect(controller.getState().remainingSeconds).toBe(180);

    controller.clear();
  });

  it('toggles maskSensitiveIds and extends the 180-second inactivity timer', () => {
    vi.useFakeTimers();
    const controller = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });
    const parsed = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_OLD_ID);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    controller.setRecord(parsed.record);
    vi.advanceTimersByTime(60_000);
    expect(controller.getState().remainingSeconds).toBe(120);

    const toggled = controller.toggleMask();
    expect(toggled.maskSensitiveIds).toBe(true);
    expect(toggled.remainingSeconds).toBe(180);

    const unmasked = controller.toggleMask();
    expect(unmasked.maskSensitiveIds).toBe(false);

    controller.clear();
  });

  it('automatically clears displayed record after 180 seconds of inactivity', () => {
    vi.useFakeTimers();
    const controller = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });
    const parsed = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_OLD_ID);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    controller.setRecord(parsed.record);
    expect(controller.getState().currentRecord).not.toBeNull();

    vi.advanceTimersByTime(179_000);
    expect(controller.getState().currentRecord).not.toBeNull();
    expect(controller.getState().remainingSeconds).toBe(1);

    vi.advanceTimersByTime(1_000);
    expect(controller.getState().currentRecord).toBeNull();
    expect(controller.getState().remainingSeconds).toBe(0);
  });

  it('renders masked/unmasked ID numbers, "Không có" for empty CMND, and auto-clear countdown in ResultView', () => {
    const controller = new EphemeralDisplayController({ autoClearTimeoutSeconds: 180 });
    const view = new ResultView({
      onRescan: vi.fn(),
      onClear: () => controller.clear(),
      onToggleMask: () => controller.toggleMask(),
    });
    controller.subscribe((state) => view.render(state, null));

    const parsed = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITH_OLD_ID);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    controller.setRecord(parsed.record);
    expect(view.root.textContent).toContain('001200000001');
    expect(view.root.textContent).toContain('012345678');
    expect(view.root.textContent).toContain('Tự xóa sau 03:00');

    const toggleBtn = view.root.querySelector<HTMLButtonElement>('[data-testid="toggle-mask-btn"]');
    expect(toggleBtn).not.toBeNull();
    toggleBtn?.click();

    expect(view.root.textContent).toContain('0012****0001');
    expect(view.root.textContent).toContain('012****78');
    expect(view.root.textContent).not.toContain('001200000001');

    const withoutOldId = parseAndValidateCccdPayload(SYNTHETIC_CCCD_WITHOUT_OLD_ID);
    expect(withoutOldId.ok).toBe(true);
    if (withoutOldId.ok) {
      controller.setRecord(withoutOldId.record);
      expect(view.root.textContent).toContain('Không có');
    }

    controller.clear();
    expect(view.root.textContent).toBe('');
  });
});
