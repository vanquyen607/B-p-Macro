# Hướng dẫn tích hợp Zalo Official Account (Zalo OA) & Zalo Notification Service (ZNS)

Ứng dụng **Bếp Macro** đã thiết kế sẵn cấu trúc dữ liệu (`ReminderSettings.zaloOaEnabled`, `zaloPhone`, `zaloUserId`), module adapter (`src/services/zaloZnsAdapter.ts`) và endpoint xem trước phía server (`POST /api/reminders/zalo-preview`) để mở rộng gửi nhắc nhở qua Zalo khi triển khai chính thức.

## Điều kiện bắt buộc để kích hoạt Zalo ZNS
Để gửi thông báo thực tế ngoài trình duyệt qua Zalo, bạn cần có:
1. **Tài khoản Zalo Official Account (Zalo OA)** thuộc loại Doanh nghiệp / Hộ kinh doanh đã **xác thực** (tích vàng).
2. **Zalo App** tạo trên [developers.zalo.me](https://developers.zalo.me) đã liên kết với Zalo OA và bật quyền **ZNS (Zalo Notification Service)**.
3. **OA Access Token & Refresh Token** (lưu an toàn trong biến môi trường server, ví dụ `ZALO_OA_ACCESS_TOKEN` / `ZALO_OA_REFRESH_TOKEN`, tuyệt đối không đưa xuống trình duyệt).
4. **Template ID (Mẫu tin ZNS)** đã được đội ngũ Zalo kiểm duyệt trước cho nội dung nhắc nhở (giờ ăn, uống nước, cân nặng, tập luyện).

## Kiến trúc đề xuất khi triển khai Production
1. Người dùng bật tùy chọn **Zalo OA / ZNS** trong mục **Cá nhân → Nhắc nhở**, nhập số điện thoại nhận tin hoặc liên kết Zalo User ID.
2. Một tác vụ định kỳ phía máy chủ (Cloud Scheduler / Cron Job chạy mỗi 5–15 phút) đọc danh sách người dùng bật `zaloOaEnabled == true` và khớp khung giờ nhắc.
3. Backend gọi API chính thức của Zalo:
   - Endpoint: `POST https://business.openapi.zalo.me/message/template`
   - Header: `access_token: <ZALO_OA_ACCESS_TOKEN>`, `Content-Type: application/json`
   - Body mẫu tương ứng với hàm `buildZaloZnsSamplePayload()` trong `src/services/zaloZnsAdapter.ts`.
4. Nếu token hết hạn, backend dùng `ZALO_APP_ID`, `ZALO_APP_SECRET`, và `ZALO_OA_REFRESH_TOKEN` để tự động làm mới trước khi gửi lại.
