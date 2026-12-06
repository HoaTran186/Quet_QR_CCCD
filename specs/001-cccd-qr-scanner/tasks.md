---
description: "Dependency-ordered task list for Tạo Mã QR Truy Cập & Quét CCCD Hiển Thị Tức Thời Trên Điện Thoại"
---

# Tasks: Tạo Mã QR Truy Cập & Quét CCCD Hiển Thị Tức Thời Trên Điện Thoại

**Input**: Design documents from `/specs/001-cccd-qr-scanner/`

**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/cccd-core-contract.md`, `quickstart.md`

**Tests**: Included per Constitution Principle IV (`Test-First Verification with Synthetic Data`) — viết test dùng 100% dữ liệu giả lập trước khi triển khai từng User Story.

**Organization**: Các tác vụ được tổ chức theo từng User Story (`US1`, `US2`, `US3`) để đảm bảo triển khai và kiểm thử độc lập; hoàn tất Phase 3 (`US1`) đã có bản MVP quét CCCD bằng camera điện thoại và hiển thị tức thời.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể thực hiện song song (khác tệp, không phụ thuộc tác vụ chưa hoàn tất)
- **[Story]**: Nhãn User Story (`US1`, `US2`, `US3`) — chỉ gắn trong các phase User Story
- Mọi tác vụ đều ghi rõ đường dẫn tệp cụ thể khớp 100% với `plan.md`

## Path Conventions

- **Single project**: `index.html`, `src/core/`, `src/adapters/`, `src/ui/`, `src/main.ts` và `tests/` tại thư mục gốc dự án.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Khởi tạo ứng dụng web tĩnh mobile-first (TypeScript + Vite) chạy hoàn toàn cục bộ và thiết lập môi trường kiểm thử Vitest.

- [X] T001 Create planned source and test directory tree (`src/core/`, `src/adapters/`, `src/ui/`, `tests/fixtures/`, `tests/contract/`, `tests/unit/`, `tests/integration/`) per `specs/001-cccd-qr-scanner/plan.md`
- [X] T002 Initialize Vite + TypeScript 5.x static project with `@zxing/browser`, `@zxing/library`, `qrcode`, `@types/qrcode`, and `vitest` in `package.json`, `tsconfig.json`, and `vite.config.ts`
- [X] T003 [P] Create mobile-first static entry page and local responsive styles (zero external CDN scripts/fonts, camera framing guide, single-hand CCCD card, print/fullscreen QR rules) in `index.html` and `src/ui/styles.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Xây dựng hợp đồng kiểu dữ liệu lõi, dữ liệu kiểm thử giả lập không chứa PII thật, bảng 8 mã lỗi tiếng Việt và bộ ghi nhật ký không PII.

**⚠️ CRITICAL**: Không bắt đầu triển khai bất kỳ User Story nào trước khi hoàn tất Phase 2.

- [X] T004 Define domain types (`AccessQrConfig`, `CitizenIdRecord`, `ScanResult`, `ScanError`, `ScanErrorCode`, `EphemeralDisplayState`, `ParseOutcome`) enforcing string ID fields and discriminated union results in `src/core/types.ts`
- [X] T005 [P] Create non-PII synthetic test fixtures (valid 7-field CCCD with 9-digit CMND, empty CMND, leading-zero `001200000001`, Vietnamese UTF-8 diacritics, >7 `extraFields`, invalid leap-year/future dates, Access QR URL, VietQR, and sample HTTPS/HTTP/invalid URLs) in `tests/fixtures/synthetic-cccd.ts`
- [X] T006 [P] Implement Vietnamese error catalog mapping all 8 `ScanErrorCode` values (`INSECURE_CONTEXT`, `CAMERA_PERMISSION_DENIED`, `CAMERA_NOT_AVAILABLE`, `UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `QR_NOT_FOUND`, `NOT_CCCD_FORMAT`, `INVALID_CCCD_FIELD`) with `messageVi` and `hintVi` and zero PII interpolation in `src/core/errors.ts`
- [X] T007 Implement safe diagnostic logger recording anonymized error codes and processing `durationMs` only (strictly forbidding raw QR payloads or PII per FR-010) in `src/core/logger.ts`

**Checkpoint**: Foundation ready — các User Story có thể bắt đầu triển khai độc lập.

---

## Phase 3: User Story 1 - Quét CCCD bằng camera điện thoại và hiển thị thông tin tức thời (Priority: P1) 🎯 MVP

**Goal**: Cho phép người dùng mở màn hình quét `#scan` trên điện thoại, bật camera sau quét mã QR trên thẻ CCCD của bản thân, giải mã & xác thực cục bộ 7 trường chuẩn, tự dừng camera và hiển thị tức thời 1 bản ghi duy nhất (tự thay thế khi quét thẻ mới, xóa sạch khi bấm xóa hoặc rời trang).

**Independent Test**: Mở trang `#scan`, cấp quyền camera, quét mã QR CCCD giả lập hợp lệ (có/không có CMND cũ, số `0` đầu) và mã QR không phải CCCD (URL/Access QR) -> xác minh hiển thị đủ 7 trường tiếng Việt, ngắt camera sau khi quét, xóa sạch khi bấm "Xóa thông tin / Quét thẻ mới" và báo lỗi `NOT_CCCD_FORMAT` khi quét sai.

### Tests for User Story 1 (Test-First) ⚠️

> **NOTE: Write these tests FIRST and confirm they FAIL before implementation**

- [X] T008 [P] [US1] Write contract tests for `parseAndValidateCccdPayload`, `EphemeralDisplayController`, and all 8 `ScanErrorCode` payloads per `specs/001-cccd-qr-scanner/contracts/cccd-core-contract.md` in `tests/contract/cccd-core.contract.test.ts`
- [X] T009 [P] [US1] Write unit tests verifying `cccdNumber` (`^\d{12}$`), `oldIdNumber` (`null` or `^\d{9}$`), `fullName` (`1..120` UTF-8 chars), calendar `DDMMYYYY` leap-year and `<= today` check, `gender` (`Nam` | `Nữ`), `permanentAddress` (`1..300` UTF-8 chars), `issueDateIso >= dateOfBirthIso`, `extraFields` retention, and `NOT_CCCD_FORMAT` rejection for Access QR/URL payloads in `tests/unit/parser-validator.test.ts`
- [X] T010 [P] [US1] Write integration tests for `CameraScannerController` and US1 lifecycle covering `isSecureContext` -> `INSECURE_CONTEXT`, `facingMode: { ideal: "environment" }`, auto-`stop()` + `MediaStreamTrack.stop()` immediately after valid CCCD scan, 1500 ms non-CCCD error throttle, single-record overwrite on rescan, and `pagehide` state clear in `tests/integration/camera-scan-flow.test.ts`

### Implementation for User Story 1

- [X] T011 [P] [US1] Implement CCCD field validators (`cccdNumber` `^\d{12}$`, `oldIdNumber` empty or `^\d{9}$`, `fullName` `1..120` chars, calendar `DDMMYYYY` `<= today` for `dateOfBirth`, `gender` enum `Nam` | `Nữ`, `permanentAddress` `1..300` chars, calendar `DDMMYYYY` with `issueDateIso >= dateOfBirthIso`) in `src/core/validator.ts`
- [X] T012 [US1] Implement pipe-delimited (`|`) UTF-8 CCCD payload parser (`parseAndValidateCccdPayload`) preserving leading zeros and capturing index >= 7 into `extraFields` (depends on T011) in `src/core/parser.ts`
- [X] T013 [P] [US1] Implement single-record in-memory `EphemeralDisplayController` (`setRecord`, `toggleMask`, `clear`, `getState`, `subscribe`) and pure `maskIdNumber` helper (`0012****0001` for 12-digit CCCD, `012****78` for 9-digit CMND) with 180-second inactivity countdown and zero browser storage in `src/core/display-state.ts`
- [X] T014 [US1] Implement `CameraScannerController` using `window.isSecureContext` check, `getUserMedia({ video: { facingMode: { ideal: "environment" } } })`, `@zxing/browser`, and `parseAndValidateCccdPayload` with immediate auto-`stop()` on valid CCCD and 1500 ms error throttle (depends on T012) in `src/adapters/camera-scanner.ts`
- [X] T015 [US1] Build mobile-first ephemeral 7-field CCCD result card (displaying `DD/MM/YYYY`, `"Không có"` when `oldIdNumber` is `null`, Vietnamese error banner, `"Quét thẻ mới"` and `"Xóa thông tin"` buttons) (depends on T013) in `src/ui/result-view.ts`
- [X] T016 [US1] Build `#scan` camera viewport with framing guide and wire `src/ui/app.ts` + `src/main.ts` bootstrap with automatic camera `stop()` and `EphemeralDisplayController.clear()` on `pagehide`/`visibilitychange` (depends on T014, T015) in `src/ui/scan-view.ts`, `src/ui/app.ts`, and `src/main.ts`

**Checkpoint**: User Story 1 (MVP) hoạt động hoàn chỉnh và kiểm thử độc lập được trên trình duyệt di động/cục bộ.

---

## Phase 4: User Story 2 - Tạo, hiển thị và tải mã QR đường dẫn mở nhanh trang quét (Priority: P2)

**Goal**: Cho phép người vận hành/người dùng mở màn hình `#qr`, tự động hoặc tùy chỉnh đường dẫn trang quét, kiểm tra hợp lệ URL & cảnh báo HTTPS cho camera di động, hiển thị mã QR độ tương phản cao cục bộ, trình chiếu toàn màn hình/in và tải tệp PNG sắc nét để người dùng quét mở thẳng `#scan`.

**Independent Test**: Mở màn hình `#qr`, kiểm tra mã QR mặc định, thử nhập URL `https://`, `http://localhost`, `http://<ip>` (phải hiện cảnh báo HTTPS) và URL sai cú pháp (phải báo lỗi), xuất PNG >= 512x512 px và xác minh giải mã lại ra chính xác `targetUrl` không chứa PII.

### Tests for User Story 2 (Test-First) ⚠️

- [X] T017 [P] [US2] Write unit tests for `buildAccessQrConfig` verifying default `#scan` URL, valid `https:` (`isSecureContextUrl: true`), `http://localhost` / `http://127.0.0.1` (`isSecureContextUrl: true`), non-local `http:` warning (`isSecureContextUrl: false`, `warningVi` populated), invalid URL/forbidden scheme rejection (`javascript:`, `data:`), embedded credential stripping, `<= 512` char limit, and zero PII in `tests/unit/access-qr.test.ts`
- [X] T018 [P] [US2] Write integration tests for `renderAccessQrToCanvas` and `exportAccessQrPngDataUrl` verifying local offline QR generation (ECC level `"Q"`, >= `512x512` px PNG) and round-trip QR decoding back to exact `targetUrl` in `tests/integration/access-qr-flow.test.ts`

### Implementation for User Story 2

- [X] T019 [P] [US2] Implement `buildAccessQrConfig` enforcing WHATWG URL validation (`http:`/`https:` only, max 512 chars, strip `username`/`password`, `titleVi` `1..100` chars, `isSecureContextUrl` detection, Vietnamese HTTPS warning and syntax error messages) in `src/core/access-qr.ts`
- [X] T020 [P] [US2] Implement local offline QR renderer (`renderAccessQrToCanvas` and `exportAccessQrPngDataUrl` with ECC `"Q"`, `margin: 4`, `#000000`/`#FFFFFF`, >= `512x512` px PNG) using `qrcode` in `src/adapters/qr-renderer.ts`
- [X] T021 [US2] Build `#qr` Access QR generator screen with default `#scan` URL input, editable `titleVi`, live QR preview, HTTPS security warning banner, PNG download button, and clean fullscreen/print presentation toggle (depends on T019, T020) in `src/ui/access-qr-view.ts`
- [X] T022 [US2] Wire `#qr` view routing and navigation switch between `#scan` and `#qr`, ensuring camera stream stops automatically whenever switching to `#qr` (depends on T021) in `src/ui/app.ts`

**Checkpoint**: User Story 1 và User Story 2 kết nối liền mạch (tạo mã QR đường dẫn -> quét mở trang `#scan` -> quét CCCD hiển thị tức thời).

---

## Phase 5: User Story 3 - Dự phòng quét từ ảnh chụp & bảo vệ quyền riêng tư khi hiển thị (Priority: P3)

**Goal**: Cung cấp luồng dự phòng chọn/chụp ảnh mã QR CCCD (`PNG/JPG/WebP <= 10 MB`) khi camera bị từ chối hoặc thiết bị không hỗ trợ, đồng thời bổ sung nút ẩn/hiện một phần Số CCCD/CMND và hiển thị đếm ngược tự động xóa sau 180 giây trên thẻ kết quả.

**Independent Test**: Từ chối quyền camera -> bấm nút chuyển sang tải ảnh QR CCCD giả lập -> xem đúng 7 trường; bật/tắt ẩn số định danh (`0012****0001`, `012****78`); xác minh hết 180 giây màn hình tự xóa sạch về trạng thái trống.

### Tests for User Story 3 (Test-First) ⚠️

- [X] T023 [P] [US3] Write unit tests for `EphemeralDisplayController` privacy features covering `maskIdNumber` (12-digit & 9-digit), `toggleMask` resetting 180-second timer, and automatic `clear()` upon 180-second timer expiration in `tests/unit/display-state.test.ts`
- [X] T024 [P] [US3] Write integration tests for fallback upload flow (`scanCccdFromImageFile`) covering camera-denied fallback prompt, allowed MIME (`image/png`, `image/jpeg`, `image/webp`), `<= 10 MB` limit, `QR_NOT_FOUND`, `NOT_CCCD_FORMAT`, and `ObjectURL` revocation in `finally` in `tests/integration/fallback-upload-flow.test.ts`

### Implementation for User Story 3

- [X] T025 [US3] Implement fallback local image QR decoder (`scanCccdFromImageFile`) using `@zxing/browser` and `parseAndValidateCccdPayload` with pre-decode MIME (`image/png`, `image/jpeg`, `image/webp`) and size (`<= 10 * 1024 * 1024` bytes) validation plus `finally` `ObjectURL`/`ImageBitmap` cleanup (depends on T012) in `src/adapters/image-decoder.ts`
- [X] T026 [US3] Add fallback `"Chọn ảnh từ thiết bị"` control (prominently displayed on `CAMERA_PERMISSION_DENIED` / `CAMERA_NOT_AVAILABLE` / `INSECURE_CONTEXT` and available as secondary option on `#scan`) (depends on T025) in `src/ui/scan-view.ts`
- [X] T027 [US3] Add sensitive ID mask/unmask toggle (`0012****0001`, `012****78`) and visible 180-second auto-clear countdown indicator to the result card (depends on T013) in `src/ui/result-view.ts`

**Checkpoint**: Toàn bộ 3 User Story đều hoàn thiện, độc lập và nhất quán theo đặc tả.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm toán quyền riêng tư & offline (0 byte PII ra mạng, 0 storage, 0 PII log), đo hiệu năng giải mã < 2 giây và chạy đủ 4 kịch bản xác minh cuối trong `quickstart.md`.

- [X] T028 [P] Implement automated privacy and offline audit tests verifying zero outbound network calls, zero persistent browser storage APIs (`localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`), zero PII in `src/core/logger.ts` or `src/core/errors.ts`, and zero PII in generated Access QR payloads per FR-001, FR-010, and SC-004 in `tests/contract/privacy-audit.test.ts`
- [X] T029 [P] Add decode latency assertion (`< 2000 ms` on synthetic CCCD QR image <= 10 MB per SC-001) in `tests/integration/fallback-upload-flow.test.ts`
- [X] T030 Execute full end-to-end validation checklist (Scenarios 1–4, real phone Access QR scan over HTTPS, DevTools Offline/Network/Storage/Console audit) per `specs/001-cccd-qr-scanner/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Không phụ thuộc — bắt đầu ngay.
- **Phase 2 (Foundational)**: Phụ thuộc Phase 1 — **CHẶN** toàn bộ các User Story (Phase 3–5).
- **Phase 3 (US1 - P1 MVP)**: Phụ thuộc Phase 2 — hoàn thành là đã có ứng dụng quét CCCD bằng camera điện thoại & hiển thị tức thời hoàn chỉnh.
- **Phase 4 (US2 - P2)**: Phụ thuộc Phase 2 — các mô-đun lõi `access-qr.ts` và `qr-renderer.ts` (T017–T021) hoàn toàn độc lập với US1, chỉ nối vào router `app.ts` ở T022.
- **Phase 5 (US3 - P3)**: Phụ thuộc Phase 2 (và dùng lại `parseAndValidateCccdPayload` từ T012 & `EphemeralDisplayController` từ T013).
- **Phase 6 (Polish)**: Phụ thuộc hoàn tất các User Story dự kiến phát hành.

### Parallel Opportunities

- **Phase 1**: T003 chạy song song sau khi T001 tạo thư mục.
- **Phase 2**: T005 và T006 song song sau T004.
- **Phase 3 (US1)**: T008, T009, T010 (test) song song; T011 và T013 (core) song song.
- **Phase 4 (US2)**: T017, T018 (test) và T019, T020 (core/adapter) song song độc lập với US1.
- **Phase 5 (US3)**: T023 và T024 (test) song song.
- **Phase 6**: T028 và T029 song song trước khi thực hiện T030.

---

## Parallel Example: User Story 1 & User Story 2

```text
# Sau khi hoàn tất Phase 2, có thể chạy song song hai nhánh độc lập:
Nhánh A (US1 - Camera quét CCCD): T008, T009, T010 -> T011 -> T012 -> T014 -> T016
Nhánh B (US2 - Tạo mã QR đường dẫn): T017, T018 -> T019, T020 -> T021 -> T022
```

---

## Implementation Strategy

### MVP First (User Story 1 + User Story 2 Core Loop)

1. Hoàn tất Phase 1 (Setup) + Phase 2 (Foundational).
2. Hoàn tất Phase 3 (US1): Quét CCCD bằng camera điện thoại + hiển thị tức thời tự xóa (**STOP & VALIDATE**).
3. Hoàn tất Phase 4 (US2): Tạo mã QR truy cập + tải PNG/trình chiếu để người dùng quét mở thẳng trang US1 (**STOP & VALIDATE** trọn hành trình người dùng).
4. Hoàn tất Phase 5 (US3): Dự phòng tải ảnh chụp & ẩn số định danh + đếm ngược tự xóa.
5. Hoàn tất Phase 6 (Polish): Kiểm toán riêng tư/offline và nghiệm thu toàn bộ `quickstart.md`.

---

## Notes

- Mọi tác vụ đều tuân thủ định dạng chuẩn Spec Kit (`- [ ] T### [P?] [US#?] Description with file path`).
- Tuyệt đối không đưa ảnh hoặc thông tin CCCD thật vào `tests/fixtures/` hay tài liệu (Constitution Principle IV).
- Toàn bộ 30 tác vụ (`T001`–`T030`) đã hoàn tất triển khai và kiểm thử qua `/speckit-implement`.
