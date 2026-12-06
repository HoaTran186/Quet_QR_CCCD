# Quickstart Validation Guide: Tạo Mã QR Truy Cập & Quét CCCD Trên Điện Thoại

**Feature**: `001-cccd-qr-scanner`  
**Date**: 2026-12-06  
**References**: [spec.md](spec.md) | [data-model.md](data-model.md) | [contracts/cccd-core-contract.md](contracts/cccd-core-contract.md)

> **Lưu ý**: Đây là hướng dẫn kịch bản kiểm thử đầu-cuối thuộc Phase 1 của Spec Kit; chưa có mã nguồn ứng dụng cho tới khi chạy `/speckit-implement`.

## Prerequisites (khi bắt đầu triển khai)

- Node.js 20+ (môi trường hiện tại: Node.js 24 LTS) và npm/pnpm.
- Trình duyệt Desktop (để kiểm thử màn hình tạo mã QR truy cập `#qr`) và một điện thoại thật (iOS Safari hoặc Android Chrome) để kiểm thử quét mã QR truy cập & camera quét CCCD qua HTTPS.
- Ảnh/mã QR CCCD giả lập sinh từ dữ liệu synthetic trong [data-model.md](data-model.md) (tuyệt đối không dùng thẻ CCCD thật trong kiểm thử phát triển/ảnh chụp màn hình).

## Planned Setup & Test Commands

```powershell
# Cài đặt phụ thuộc (sau khi chạy /speckit-implement)
npm install

# Chạy toàn bộ unit, contract, integration & privacy-audit tests
npm test

# Khởi chạy dev server cục bộ (localhost được trình duyệt xem là secure context)
npm run dev
```

## End-to-End Validation Scenarios

### Scenario 1 — Tạo & Quét Mã QR Đường Dẫn Truy Cập (US2 -> US1 Entry)

1. Mở màn hình `#qr` (**Tạo mã QR truy cập**) trên máy tính.
2. Nhập đường dẫn HTTPS triển khai của ứng dụng (ví dụ `https://<domain>/#scan`) và bấm cập nhật.
   - **Expected**: Mã QR sắc nét hiển thị ngay, không có cảnh báo lỗi; thử nhập `http://192.168.1.10:5173/#scan` sẽ hiện cảnh báo yêu cầu HTTPS cho camera điện thoại; thử nhập chuỗi không phải URL sẽ báo lỗi tiếng Việt.
3. Bấm **Tải ảnh mã QR (PNG)** và bật **Chế độ trình chiếu / In**.
   - **Expected**: Tải được tệp PNG rõ nét (>= 512x512 px); dùng camera mặc định của điện thoại quét từ khoảng cách 20–50 cm mở chính xác trang `#scan` (`SC-005`).

### Scenario 2 — Quét CCCD Bằng Camera Điện Thoại & Hiển Thị Tức Thời (US1 / MVP)

1. Trên điện thoại vừa mở trang `#scan`, bấm **Bật camera quét CCCD** và cấp quyền camera.
2. Đưa mã QR CCCD giả lập hợp lệ (có CMND cũ, số bắt đầu bằng `0`, tiếng Việt đủ dấu) vào khung định vị.
   - **Expected**: Trong dưới 2 giây sau khi bắt nét (`SC-001`), camera tự ngắt và màn hình điện thoại hiển thị đầy đủ 7 trường đúng tiếng Việt có dấu, giữ nguyên số `0` đầu (`SC-002`).
3. Bấm **Quét thẻ mới** và quét mã QR CCCD giả lập không có số CMND cũ (`001200000002||TRẦN THỊ MẪU|...`).
   - **Expected**: Thông tin thẻ trước biến mất hoàn toàn, hiển thị thẻ mới với Số CMND cũ ghi `"Không có"`.
4. Quét nhầm vào chính mã QR truy cập từ Scenario 1 (hoặc một QR URL bất kỳ).
   - **Expected**: Từ chối và báo lỗi `NOT_CCCD_FORMAT` bằng tiếng Việt hướng dẫn quét đúng mã QR trên góc thẻ CCCD (`SC-003`).
5. Bấm **Xóa thông tin**, sau đó tải lại trang.
   - **Expected**: Toàn bộ thông tin biến mất và trang trở về trạng thái trống ban đầu.

### Scenario 3 — Dự Phòng Tải Ảnh & Bảo Vệ Quyền Riêng Tư Phiên (US3)

1. Mở trang `#scan` trong trạng thái từ chối quyền camera.
   - **Expected**: Hiển thị lỗi `CAMERA_PERMISSION_DENIED` kèm nút chuyển nhanh sang **Chọn ảnh từ thiết bị**.
2. Chọn ảnh QR CCCD giả lập (PNG/JPG/WebP <= 10 MB), sau đó thử tải tệp PDF hoặc ảnh trắng không có QR.
   - **Expected**: Ảnh hợp lệ hiển thị đúng 7 trường như US1; tệp sai định dạng / không có QR báo đúng lỗi tiếng Việt `UNSUPPORTED_FILE_TYPE` / `QR_NOT_FOUND`.
3. Trên thẻ kết quả, bấm nút **Ẩn số định danh**.
   - **Expected**: Số CCCD hiển thị dạng `0012****0001` và Số CMND cũ dạng `012****78`; bấm lần nữa hiện lại đầy đủ.
4. Để nguyên màn hình kết quả không tương tác quá 180 giây (hoặc đóng/rời tab rồi mở lại).
   - **Expected**: Màn hình tự động xóa sạch dữ liệu và quay về trạng thái trống (`SC-004`).

### Scenario 4 — Kiểm Toán Không Gửi PII & Không Lưu Dữ Liệu (Constitution Principle I & V)

1. Mở DevTools -> tab **Network** (bật chế độ **Offline** sau khi trang đã tải xong).
2. Thực hiện lại tạo mã QR đường dẫn (US2) và quét QR CCCD giả lập (US1/US3).
   - **Expected**: Mọi chức năng vẫn chạy hoàn chỉnh với **0 byte** gửi ra ngoài mạng (`SC-004`).
3. Kiểm tra DevTools -> tab **Application** (`Local Storage`, `Session Storage`, `IndexedDB`, `Cookies`) và tab **Console**.
   - **Expected**: Không tồn tại bất kỳ khóa lưu trữ dữ liệu công dân nào và không có PII / chuỗi QR thô trong Console logs (`FR-010`).
