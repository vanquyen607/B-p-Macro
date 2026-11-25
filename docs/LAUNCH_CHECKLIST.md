# Danh sách kiểm tra trước khi phát hành chính thức (Bếp Macro Go-Live Checklist)

Tài liệu này tổng hợp toàn bộ các hạng mục đã hoàn thiện qua 3 giai đoạn và những thông tin thực tế bạn cần điền/cấu hình trước khi mở cho người dùng thật.

---

## A. Biến môi trường & Khóa bảo mật (`.env` / Secret Manager)
- [ ] `GEMINI_API_KEY`: Chỉ đặt ở môi trường máy chủ (tuyệt đối không đặt tiền tố `VITE_`).
- [ ] `SESSION_SECRET`: Chuỗi ngẫu nhiên >= 32 ký tự để ký HMAC token phiên dùng thử.
- [ ] `AI_DAILY_LIMIT_ACCOUNT` (`10`) & `AI_DAILY_LIMIT_GUEST` (`3`): Kiểm soát chi phí AI theo ngày (múi giờ Việt Nam UTC+7).
- [ ] `VITE_SENTRY_DSN` & `SENTRY_DSN`: DSN dự án Sentry (bắt lỗi giao diện + máy chủ, đã tắt PII).
- [ ] `VITE_GA_MEASUREMENT_ID`: Mã đo lường Google Analytics 4 (chỉ nạp khi người dùng chọn **Chấp nhận phân tích**).
- [ ] `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_FEEDBACK_EMAIL`: Kích hoạt gửi email chào mừng & thông báo góp ý.
- [ ] `APP_URL`: URL tên miền chính thức (ví dụ `https://bepmacro.vn`) dùng cho liên kết email, `robots.txt` và `sitemap.xml`.

## B. Pháp lý & Quyền riêng tư (Giai đoạn 1)
- [ ] Mở `src/data/legalDocuments.ts` và thay thế các ô giữ chỗ trong `OPERATOR_INFO`:
  - `operatorName`: Tên doanh nghiệp / hộ kinh doanh / cá nhân vận hành.
  - `operatorAddress`: Địa chỉ liên hệ thực tế.
  - `contactEmail`: Email hỗ trợ & tiếp nhận yêu cầu dữ liệu cá nhân.
- [ ] Nhờ chuyên viên pháp lý rà soát lần cuối bản nháp Chính sách quyền riêng tư (`/privacy`) và Điều khoản sử dụng (`/terms`).
- [ ] Kiểm thử chéo 2 tài khoản trên Firebase theo kịch bản trong `docs/SECURITY_RULES_AND_TESTING.md`.

## C. Firebase Console (Xác thực & Lưu trữ)
- [ ] Bật nhà cung cấp **Email/Mật khẩu** và **Google** trong Firebase Authentication.
- [ ] Thêm tên miền production vào **Authorized domains**.
- [ ] Việt hóa mẫu email **Email verification** và **Password reset** trong **Authentication -> Templates** (hướng dẫn chi tiết tại `docs/STAGE2_OPERATIONS_AND_EMAIL.md`).
- [ ] Triển khai `storage.rules` lên Firebase Storage bucket và kiểm tra giới hạn 2 MB, định dạng `jpeg/png/webp`.

## D. Vận hành, SEO, PWA & Sao lưu (Giai đoạn 2 & 3)
- [ ] Xác nhận `/robots.txt`, `/sitemap.xml`, `/sources`, `/privacy`, `/terms` đều trả về `HTTP 200`.
- [ ] Kiểm tra cài đặt PWA trên Chrome (Android/Desktop) và Safari iOS (*Thêm vào Màn hình chính*).
- [ ] Kiểm tra nút **Xuất JSON / Xuất CSV** và **Khôi phục dữ liệu từ tệp sao lưu JSON** ở tab **Cá nhân**.
- [ ] Chạy đầy đủ kiểm tra trước mỗi lần build deploy:
  ```bash
  npm test
  npm run lint
  npm run build
  ```
