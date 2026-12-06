# Implementation Plan: Tạo Mã QR Truy Cập & Quét CCCD Hiển Thị Tức Thời Trên Điện Thoại

**Branch**: `001-cccd-qr-scanner` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-cccd-qr-scanner/spec.md`

**Note**: Kế hoạch thiết kế kỹ thuật theo quy trình `/speckit-plan` (chưa sinh mã nguồn ứng dụng).

## Summary

Xây dựng ứng dụng web tĩnh ưu tiên thiết bị di động (mobile-first, 100% client-side, không có backend hay cơ sở dữ liệu) gồm hai màn hình chính phối hợp chặt chẽ:
1. **Màn hình Tạo Mã QR Truy Cập (`#qr`)**: Sinh mã QR sắc nét (ECC level `Q`) trỏ tới URL trang quét để đặt trên màn hình/bàn hướng dẫn hoặc tải PNG in ấn, có kiểm tra cú pháp URL và cảnh báo bảo mật HTTPS cho camera di động, tuyệt đối không chứa PII.
2. **Màn hình Quét CCCD & Hiển Thị Tức Thời (`#scan`, mặc định)**: Người dùng quét mã QR truy cập bằng điện thoại để mở thẳng trang này, bật camera sau giải mã mã QR trên thẻ CCCD cục bộ trên điện thoại (có chế độ dự phòng tải ảnh <= 10 MB), xác thực chặt 7 trường chuẩn Việt Nam và hiển thị tức thời duy nhất 1 bản ghi lên màn hình điện thoại kèm tùy chọn ẩn/hiện số định danh và cơ chế tự động xóa khi đóng trang, quét thẻ mới hoặc sau 180 giây không tương tác.

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022 target) + HTML5 / CSS3 mobile-first (Node.js 24 LTS cho build & test)

**Primary Dependencies**: Vite (bundler tĩnh), `@zxing/browser` + `@zxing/library` (giải mã QR cục bộ từ camera sau & tệp ảnh dự phòng), `qrcode` (tạo mã QR đường dẫn cục bộ ra Canvas/PNG không cần API ngoài), không dùng framework UI nặng (Vanilla TypeScript mô-đun hóa)

**Storage**: Không lưu trữ dài hạn (chỉ giữ tối đa 1 bản ghi `CitizenIdRecord` trong `EphemeralDisplayState` ở RAM; tuyệt đối không dùng database, `localStorage`, `sessionStorage`, `IndexedDB` hay cookie)

**Testing**: Vitest (unit, contract & privacy-audit tests dùng 100% dữ liệu giả lập) + kiểm thử trình duyệt/điện thoại thực theo `quickstart.md`

**Target Platform**: Trình duyệt di động hiện đại (iOS Safari 15+, Android Chrome 100+) cho luồng quét camera CCCD và trình duyệt Desktop/Mobile cho màn hình tạo & in mã QR truy cập; triển khai trên host tĩnh hỗ trợ HTTPS

**Project Type**: Single-project static mobile-first web application (tách biệt lõi thuần `src/core/`, adapters thiết bị `src/adapters/` và giao diện `src/ui/`)

**Performance Goals**: Thời gian giải mã QR CCCD sau khi bắt nét camera hoặc tải ảnh < 2 giây (`SC-001`), tổng hành trình mở trang và xem thông tin < 10 giây; sinh lại mã QR đường dẫn < 100 ms

**Constraints**: 0 byte PII gửi ra mạng (`FR-001`, `SC-004`); không lưu ảnh chụp hay lịch sử quét; camera di động bắt buộc chạy trong ngữ cảnh bảo mật HTTPS (hoặc `localhost`); tự xóa màn hình kết quả sau 180 giây không tương tác hoặc sự kiện `pagehide`

**Scale/Scope**: Ứng dụng web tĩnh phục vụ không giới hạn người dùng đồng thời (vì mọi xử lý đều diễn ra cục bộ trên điện thoại từng người); 2 màn hình chính (`#scan` và `#qr`) cùng 1 thẻ hiển thị kết quả tức thời

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Nguyên tắc Constitution (v1.1.0) | Pre-Design | Post-Design | Bằng chứng tuân thủ trong thiết kế |
| --- | --- | --- | --- |
| **I. Privacy-First Local Processing (NON-NEGOTIABLE)** | PASS | PASS | Toàn bộ giải mã QR (`@zxing/browser`) và tạo QR đường dẫn (`qrcode`) chạy 100% trên thiết bị người dùng; không có server API; không lưu ảnh/PII vào storage hay disk. |
| **II. Strict CCCD Schema Validation** | PASS | PASS | `src/core/parser.ts` và `src/core/validator.ts` xác thực đủ 7 trường `\|` (12 số CCCD, 0/9 số CMND, lịch thực tế `DDMMYYYY`, `issueDate >= dateOfBirth`), từ chối chính Access QR URL hoặc VietQR với mã `NOT_CCCD_FORMAT`. |
| **III. Modular Core & Contract-First Boundaries** | PASS | PASS | Tách rõ `src/core/` (thuần TypeScript, không phụ thuộc DOM) với `src/adapters/` (`qr-renderer`, `camera-scanner`, `image-decoder`) và `src/ui/`; giao tiếp theo hợp đồng trong `contracts/cccd-core-contract.md`. |
| **IV. Test-First Verification with Synthetic Data** | PASS | PASS | Toàn bộ unit/contract/integration tests trong `tests/` dùng dữ liệu giả lập (`001200000001`, tên giả tưởng) và không lưu ảnh CCCD thật. |
| **V. Simplicity & Mobile-First Offline Reliability** | PASS | PASS | Không có backend, không có database, không thêm danh sách lịch sử/xuất tệp ngoài phạm vi; gói tĩnh tối giản chạy mượt trên trình duyệt điện thoại và hoạt động offline sau khi tải trang. |

**Gate Result**: PASS (0 vi phạm; không cần ngoại lệ trong Complexity Tracking).

## Project Structure

### Documentation (this feature)

```text
specs/001-cccd-qr-scanner/
├── plan.md                         # Kế hoạch triển khai (/speckit-plan)
├── research.md                     # Quyết định kỹ thuật Phase 0 (/speckit-plan)
├── data-model.md                   # Mô hình thực thể & quy tắc xác thực (/speckit-plan)
├── quickstart.md                   # Kịch bản kiểm thử đầu-cuối (/speckit-plan)
├── contracts/
│   └── cccd-core-contract.md       # Hợp đồng giao tiếp giữa Core, Adapters và UI
├── checklists/
│   └── requirements.md             # Checklist chất lượng spec (/speckit-specify)
└── tasks.md                        # Danh sách công việc theo User Story (/speckit-tasks)
```

### Source Code (repository root - planned layout)

```text
index.html                          # Trang tĩnh mobile-first (không dùng CDN ngoài)
package.json                        # Phụ thuộc Vite, TypeScript, @zxing/*, qrcode, Vitest
tsconfig.json                       # Cấu hình TypeScript strict
vite.config.ts                      # Cấu hình build tĩnh offline

src/
├── core/
│   ├── types.ts                    # AccessQrConfig, CitizenIdRecord, ScanResult, ScanError, EphemeralDisplayState
│   ├── errors.ts                   # Bảng 8 mã lỗi & thông báo tiếng Việt (không chèn PII)
│   ├── logger.ts                   # Bộ ghi nhật ký an toàn (chỉ mã trạng thái & thời gian, 0 PII)
│   ├── validator.ts                # Kiểm tra 7 trường CCCD, ngày lịch DDMMYYYY & chuẩn URL Access QR
│   ├── parser.ts                   # Tách chuỗi QR CCCD phân tách bằng '|' và trường mở rộng
│   ├── display-state.ts            # EphemeralDisplayState: 1 bản ghi RAM, che số CCCD, đếm ngược 180s & tự xóa
│   └── access-qr.ts                # Xác thực URL, cảnh báo HTTPS, chuẩn hóa URL sạch không PII
├── adapters/
│   ├── qr-renderer.ts              # Sinh mã QR truy cập (Canvas/PNG, ECC level Q) bằng thư viện `qrcode` cục bộ
│   ├── camera-scanner.ts           # Quản lý getUserMedia (camera sau), kiểm tra HTTPS, tự dừng & giải phóng stream
│   └── image-decoder.ts            # Kiểm tra định dạng/<=10MB & giải mã QR dự phòng từ ảnh, hủy ObjectURL ngay
├── ui/
│   ├── styles.css                  # Giao diện mobile-first (khung camera, thẻ CCCD, chế độ toàn màn hình/in QR)
│   ├── app.ts                      # Điều phối 2 màn hình (#scan và #qr), gắn sự kiện pagehide/visibilitychange
│   ├── scan-view.ts                # Khung camera sau, nút dự phòng tải ảnh, banner lỗi tiếng Việt
│   ├── result-view.ts              # Thẻ 7 trường CCCD tức thời, nút ẩn/hiện số, đếm ngược tự xóa & nút Xóa/Quét lại
│   └── access-qr-view.ts           # Ô nhập URL, mã QR truy cập, cảnh báo HTTPS, tải PNG & chế độ trình chiếu/in
└── main.ts                         # Điểm khởi chạy ứng dụng tĩnh

tests/
├── fixtures/
│   └── synthetic-cccd.ts           # Dữ liệu QR CCCD giả lập & URL mẫu (tuyệt đối không chứa PII thật)
├── contract/
│   ├── cccd-core.contract.test.ts  # Kiểm thử hợp đồng parser, access-qr, display-state & 8 mã lỗi cấu trúc
│   └── privacy-audit.test.ts       # Kiểm toán 0 request mạng, 0 persistent storage, 0 PII trong logs & Access QR
├── unit/
│   ├── parser-validator.test.ts    # Kiểm thử 7 trường, CMND rỗng, số 0 đầu, ngày nhuận, UTF-8, >7 trường
│   ├── access-qr.test.ts           # Kiểm thử cú pháp URL, HTTPS vs localhost vs HTTP warning, lọc PII
│   └── display-state.test.ts       # Kiểm thử ghi đè bản ghi mới, mask/unmask CCCD/CMND, auto-clear 180s & reset
└── integration/
    ├── camera-scan-flow.test.ts    # Luồng US1: camera sau -> quét CCCD -> ngắt stream -> hiện kết quả & tự xóa
    ├── access-qr-flow.test.ts      # Luồng US2: tạo QR đường dẫn -> xuất PNG -> đọc lại khớp URL
    └── fallback-upload-flow.test.ts # Luồng US3: từ chối camera -> tải ảnh dự phòng -> hiện kết quả & hủy ObjectURL
```

**Structure Decision**: Chọn cấu trúc **Single Project** (`src/` + `tests/`) không có backend vì toàn bộ luồng (tạo mã QR đường dẫn, quét camera trên điện thoại, giải mã và hiển thị tức thời 1 bản ghi) chạy hoàn toàn trên thiết bị người dùng, đảm bảo quyền riêng tư tối đa theo Constitution v1.1.0 và đơn giản hóa triển khai tĩnh (chỉ cần deploy lên bất kỳ static HTTPS host nào như GitHub Pages, Cloudflare Pages, Netlify hoặc Nginx HTTPS).

## Complexity Tracking

Không có vi phạm Constitution Check nào cần biện minh.
