# Module Interface Contracts: Access QR, Camera Scanner, CCCD Core & Ephemeral Display

**Feature**: `001-cccd-qr-scanner`  
**Date**: 2026-12-06  
**Scope**: Internal TypeScript module contracts separating pure domain logic (`src/core/`), browser/device adapters (`src/adapters/`), and UI (`src/ui/`), per Constitution Principle III (v1.1.0).

---

## 1. CCCD Payload Parser & Validator Contract (`src/core/parser.ts`, `src/core/validator.ts`)

### `parseAndValidateCccdPayload(rawPayload: string, nowDate?: Date): ParseOutcome`

- **Input**:
  - `rawPayload: string` — Chuỗi UTF-8 đọc được từ mã QR (tuyệt đối không log ra console).
  - `nowDate?: Date` — Tùy chọn mốc thời gian hiện tại (phục vụ kiểm thử tất định kiểm tra `dateOfBirth <= today` và `scannedAtIso`).
- **Output (`ParseOutcome`)**:
  - Thành công: `{ ok: true; record: CitizenIdRecord }`
  - Thất bại: `{ ok: false; error: ScanError }`
- **Contract Guarantees**:
  - Số trường tách theo `|` < 7 (bao gồm mọi URL `https://...`, Access QR hoặc VietQR) -> `error.code = "NOT_CCCD_FORMAT"`.
  - `cccdNumber` không khớp `/^\d{12}$/` -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "cccdNumber"`.
  - `oldIdNumber` không rỗng và không khớp `/^\d{9}$/` -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "oldIdNumber"`.
  - `fullName.trim()` rỗng hoặc > 120 ký tự -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "fullName"`.
  - `dateOfBirth` không đúng 8 chữ số `DDMMYYYY`, không tồn tại trên lịch hoặc `> today` -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "dateOfBirth"`.
  - `gender.trim()` không thuộc `["Nam", "Nữ"]` -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "gender"`.
  - `permanentAddress.trim()` rỗng hoặc > 300 ký tự -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "permanentAddress"`.
  - `issueDate` không đúng 8 chữ số `DDMMYYYY`, không tồn tại trên lịch hoặc `issueDateIso < dateOfBirthIso` -> `error.code = "INVALID_CCCD_FIELD"`, `invalidField = "issueDate"`.
  - Các trường từ chỉ số `7` trở đi (nếu có) được lưu vào `record.extraFields`.
  - Hàm thuần khiết (pure function): 0 side-effect mạng, DOM hoặc storage.

---

## 2. Access QR Config & Renderer Contract (`src/core/access-qr.ts`, `src/adapters/qr-renderer.ts`)

### `buildAccessQrConfig(rawUrl: string, titleVi?: string): AccessQrConfig`

- **Input**: `rawUrl: string` (mặc định là URL gốc của ứng dụng trỏ tới `#scan`), `titleVi?: string`.
- **Behavior & Guarantees**:
  - Phân tích bằng chuẩn `URL`; chỉ chấp nhận protocol `https:` hoặc `http:`; loại bỏ `username`/`password` và kiểm tra độ dài `<= 512`.
  - Không bao giờ nhúng dữ liệu cá nhân hay token theo dõi vào `targetUrl`.
  - Đặt `isSecureContextUrl = true` nếu `protocol === "https:"` hoặc `hostname` là `localhost` / `127.0.0.1` / `[::1]`; ngược lại đặt `false` và điền `warningVi` cảnh báo trình duyệt di động yêu cầu HTTPS để mở camera.
  - Nếu URL sai cú pháp hoặc giao thức bị cấm (`javascript:`, `data:`, v.v.) -> trả `isValid = false` cùng `errorVi` tiếng Việt.

### `renderAccessQrToCanvas(canvas: HTMLCanvasElement, targetUrl: string): Promise<void>` & `exportAccessQrPngDataUrl(targetUrl: string): Promise<string>`

- **Behavior & Guarantees**:
  - Sử dụng thư viện `qrcode` chạy 100% cục bộ (không gọi API ngoài).
  - Error Correction Level cố định `"Q"`, `margin: 4`, độ tương phản đen trên nền trắng (`#000000` / `#FFFFFF`), kích thước xuất PNG tối thiểu `512x512` px để quét rõ từ khoảng cách 20–50 cm (`SC-005`).

---

## 3. Mobile Camera Scanner Adapter Contract (`src/adapters/camera-scanner.ts`)

### `CameraScannerController`

| Method | Signature | Behavior & Guarantees |
| --- | --- | --- |
| `start` | `start(videoEl: HTMLVideoElement, onResult: (result: ScanResult) => void): Promise<void>` | Kiểm tra `isSecureContext` (nếu `false` -> báo `INSECURE_CONTEXT`). Yêu cầu camera sau (`facingMode: { ideal: "environment" }`, ưu tiên độ phân giải HD). Khi đọc được mã QR CCCD hợp lệ -> **tự động gọi `stop()` ngay lập tức** rồi trả `onResult({ status: "success", ... })`. Khi đọc phải QR không phải CCCD -> báo `NOT_CCCD_FORMAT` / `INVALID_CCCD_FIELD` (có throttle báo lỗi 1500 ms để tránh nhấp nháy). Lỗi quyền/thiết bị -> `CAMERA_PERMISSION_DENIED` / `CAMERA_NOT_AVAILABLE`. |
| `stop` | `stop(): void` | Dừng vòng quét, gọi `track.stop()` cho mọi `MediaStreamTrack` và gán `videoEl.srcObject = null`. Idempotent. |
| `isActive` | `isActive(): boolean` | Trả về `true` nếu camera đang hoạt động. |

---

## 4. Fallback Image QR Decoder Contract (`src/adapters/image-decoder.ts`)

### `scanCccdFromImageFile(file: File): Promise<ScanResult>`

- **Pre-decode Validation**:
  - MIME thuộc `["image/png", "image/jpeg", "image/webp"]`; sai -> `UNSUPPORTED_FILE_TYPE`.
  - Dung lượng `<= 10 * 1024 * 1024` byte (10 MB); vượt -> `FILE_TOO_LARGE`.
- **Decode & Privacy**:
  - Giải mã cục bộ bằng `@zxing/browser` và xác thực qua `parseAndValidateCccdPayload`. Không có QR -> `QR_NOT_FOUND`.
  - Hủy mọi `ObjectURL` / `ImageBitmap` tạm trong khối `finally`; không lưu tệp ảnh.

---

## 5. Ephemeral Display State Contract (`src/core/display-state.ts`)

### `EphemeralDisplayController`

| Method | Signature | Behavior & Guarantees |
| --- | --- | --- |
| `setRecord` | `setRecord(record: CitizenIdRecord): EphemeralDisplayState` | Xóa bản ghi cũ (nếu có), gán `currentRecord = record`, reset `remainingSeconds = 180` và bắt đầu/khởi động lại bộ đếm tự xóa. |
| `toggleMask` | `toggleMask(): EphemeralDisplayState` | Đảo `maskSensitiveIds` và làm mới bộ đếm tương tác về `180` giây. |
| `clear` | `clear(): EphemeralDisplayState` | Xóa sạch `currentRecord = null`, dừng bộ đếm, đặt `remainingSeconds = 0`. |
| `getState` | `getState(): Readonly<EphemeralDisplayState>` | Trả về trạng thái hiện tại (bất biến). |
| `subscribe` | `subscribe(listener: (state: Readonly<EphemeralDisplayState>) => void): () => void` | Đăng ký cập nhật UI mỗi khi bản ghi, trạng thái ẩn hoặc giây đếm ngược thay đổi. |

### `maskIdNumber(value: string): string`

- Chuỗi 12 chữ số (`001200000001`) -> `"0012****0001"`.
- Chuỗi 9 chữ số (`012345678`) -> `"012****78"`.
- Thuần khiết, không thay đổi dữ liệu gốc khi người dùng tắt chế độ che.
