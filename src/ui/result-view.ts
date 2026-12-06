import { maskIdNumber } from '../core/display-state';
import type { EphemeralDisplayState, ScanError } from '../core/types';

export interface ResultViewCallbacks {
  onRescan: () => void;
  onClear: () => void;
  onToggleMask?: () => void;
  onFallbackUpload?: () => void;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function createFieldItem(
  label: string,
  value: string,
  valueClass?: string,
): HTMLDivElement {
  const item = document.createElement('div');
  item.className = 'field-item';

  const lbl = document.createElement('span');
  lbl.className = 'field-label';
  lbl.textContent = label;

  const val = document.createElement('span');
  val.className = valueClass ? `field-value ${valueClass}` : 'field-value';
  val.textContent = value;

  item.append(lbl, val);
  return item;
}

export class ResultView {
  readonly root: HTMLDivElement;
  private readonly callbacks: ResultViewCallbacks;
  private latestState: Readonly<EphemeralDisplayState> | null = null;
  private latestError: ScanError | null = null;

  constructor(callbacks: ResultViewCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'result-region';
    this.root.setAttribute('aria-live', 'polite');
  }

  render(state: Readonly<EphemeralDisplayState>, error: ScanError | null): void {
    this.latestState = state;
    this.latestError = error;
    this.root.replaceChildren();

    if (error) {
      this.root.appendChild(this.buildErrorBanner(error));
    }

    if (state.currentRecord) {
      this.root.appendChild(this.buildResultCard(state));
    }
  }

  getLatestError(): ScanError | null {
    return this.latestError;
  }

  getLatestState(): Readonly<EphemeralDisplayState> | null {
    return this.latestState;
  }

  private buildErrorBanner(error: ScanError): HTMLElement {
    const alert = document.createElement('div');
    alert.className = 'alert alert-error';
    alert.setAttribute('role', 'alert');

    const title = document.createElement('div');
    title.className = 'alert-title';
    title.textContent = error.messageVi;
    alert.appendChild(title);

    if (error.hintVi) {
      const hint = document.createElement('div');
      hint.textContent = error.hintVi;
      alert.appendChild(hint);
    }

    const cameraBlocked =
      error.code === 'CAMERA_PERMISSION_DENIED' ||
      error.code === 'CAMERA_NOT_AVAILABLE' ||
      error.code === 'INSECURE_CONTEXT';

    if (cameraBlocked && this.callbacks.onFallbackUpload) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-emphasis';
      btn.style.marginTop = '8px';
      btn.textContent = 'Chọn ảnh từ thiết bị';
      btn.addEventListener('click', () => this.callbacks.onFallbackUpload?.());
      alert.appendChild(btn);
    }

    return alert;
  }

  private buildResultCard(state: Readonly<EphemeralDisplayState>): HTMLElement {
    const record = state.currentRecord!;
    const card = document.createElement('section');
    card.className = 'card cccd-card';
    card.setAttribute('aria-label', 'Thông tin Căn cước công dân');

    const topbar = document.createElement('div');
    topbar.className = 'result-topbar';

    const verified = document.createElement('span');
    verified.className = 'verified-badge';
    verified.textContent = '✓ Thông tin CCCD hợp lệ';

    const countdown = document.createElement('span');
    countdown.className = 'countdown-badge';
    countdown.dataset.testid = 'auto-clear-countdown';
    countdown.textContent = `Tự xóa sau ${formatCountdown(state.remainingSeconds)}`;

    topbar.append(verified, countdown);
    card.appendChild(topbar);

    if (this.callbacks.onToggleMask) {
      const maskRow = document.createElement('div');
      maskRow.className = 'mask-row';

      const maskBtn = document.createElement('button');
      maskBtn.type = 'button';
      maskBtn.className = 'btn btn-secondary btn-compact';
      maskBtn.dataset.testid = 'toggle-mask-btn';
      maskBtn.textContent = state.maskSensitiveIds ? 'Hiện đầy đủ số định danh' : 'Ẩn số định danh';
      maskBtn.addEventListener('click', () => this.callbacks.onToggleMask?.());

      maskRow.appendChild(maskBtn);
      card.appendChild(maskRow);
    }

    const displayCccd = state.maskSensitiveIds
      ? maskIdNumber(record.cccdNumber)
      : record.cccdNumber;
    const displayOldId =
      record.oldIdNumber === null
        ? 'Không có'
        : state.maskSensitiveIds
          ? maskIdNumber(record.oldIdNumber)
          : record.oldIdNumber;

    const fields = document.createElement('div');
    fields.className = 'field-list';

    fields.appendChild(createFieldItem('Số CCCD', displayCccd, 'field-value-id'));
    fields.appendChild(createFieldItem('Họ và tên', record.fullName, 'field-value-name'));

    const birthGenderRow = document.createElement('div');
    birthGenderRow.className = 'field-pair';
    birthGenderRow.append(
      createFieldItem('Ngày sinh', record.dateOfBirthDisplay),
      createFieldItem('Giới tính', record.gender),
    );
    fields.appendChild(birthGenderRow);

    const oldIdIssueRow = document.createElement('div');
    oldIdIssueRow.className = 'field-pair';
    oldIdIssueRow.append(
      createFieldItem(
        'Số CMND cũ',
        displayOldId,
        record.oldIdNumber === null ? 'field-value-muted' : 'field-value-id',
      ),
      createFieldItem('Ngày cấp', record.issueDateDisplay),
    );
    fields.appendChild(oldIdIssueRow);

    fields.appendChild(createFieldItem('Nơi thường trú', record.permanentAddress));

    if (record.extraFields.length > 0) {
      fields.appendChild(
        createFieldItem(
          'Trường mở rộng trên thẻ',
          record.extraFields.join(' · '),
          'field-value-muted',
        ),
      );
    }

    card.appendChild(fields);

    const actions = document.createElement('div');
    actions.className = 'action-row';

    const rescanBtn = document.createElement('button');
    rescanBtn.type = 'button';
    rescanBtn.className = 'btn btn-primary';
    rescanBtn.textContent = 'Quét thẻ mới';
    rescanBtn.addEventListener('click', () => this.callbacks.onRescan());

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-danger-outline';
    clearBtn.textContent = 'Xóa thông tin';
    clearBtn.addEventListener('click', () => this.callbacks.onClear());

    actions.append(rescanBtn, clearBtn);
    card.appendChild(actions);

    return card;
  }
}
