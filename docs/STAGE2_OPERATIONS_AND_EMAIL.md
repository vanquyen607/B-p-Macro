# Tài liệu vận hành Giai đoạn 2 — Giám sát, Phân tích, Phản hồi & Email giao dịch

## 1. Giám sát lỗi & hiệu năng (Sentry)
- **Frontend (`@sentry/react`):** cấu hình qua biến `VITE_SENTRY_DSN`. Khi biến rỗng, ứng dụng chạy bình thường và chỉ ghi lỗi ra console ở chế độ `DEV`.
  - Đã đặt `sendDefaultPii: false` và bộ lọc `beforeSend` trong `src/lib/monitoring.ts` để loại bỏ email người dùng, IP, cookie, token xác thực và dữ liệu ảnh/ngày sinh.
  - `ErrorBoundary.tsx` tự động gửi lỗi render kèm đường dẫn hiện tại về Sentry khi bật DSN.
- **Backend (`server/errorMonitor.ts`):** cấu hình qua biến `SENTRY_DSN` (không bắt buộc cài SDK nặng; dùng trực tiếp Sentry Envelope API qua HTTPS). Bắt cả Express error middleware và `unhandledRejection`.

## 2. Google Analytics 4 & Biểu ngữ đồng ý Cookie
- Biểu ngữ phân tích ẩn danh (`ConsentBanner.tsx`) chỉ hỏi người dùng một lần và lưu lựa chọn tại `localStorage` (`bepmacro_analytics_consent_v1`).
- Script `https://www.googletagmanager.com/gtag/js` **chỉ được tải** khi đồng thời thỏa mãn:
  1. `VITE_GA_MEASUREMENT_ID` đã được cấu hình.
  2. Người dùng nhấn **Chấp nhận phân tích**.
- Nếu chọn **Chỉ dùng thiết yếu**, ứng dụng đặt `window['ga-disable-' + id] = true` và không gửi bất kỳ sự kiện GA4 nào.
- Người dùng có thể thay đổi lại lựa chọn bất cứ lúc nào từ footer Landing Page (**Cài đặt Cookie**) hoặc tab Cá nhân (**Cài đặt Cookie & Phân tích**).

## 3. Góp ý & Báo lỗi trong ứng dụng
- Mở từ Footer Landing Page hoặc mục **Quyền riêng tư & Dữ liệu** trong tab **Cá nhân**.
- Gửi tới `POST /api/feedback` (yêu cầu Firebase ID Token hoặc Guest Session Token hợp lệ, giới hạn tần suất 25 giây/lần và tối đa 6 lượt/giờ để chống spam).
- Dữ liệu phản hồi được lưu tại `.data/feedback.json` và chuyển qua dịch vụ email (`ADMIN_FEEDBACK_EMAIL`, kèm email xác nhận nếu người dùng để lại email).

## 4. Email giao dịch (Resend API + Firebase Auth Templates)
- Cấu hình trong môi trường máy chủ:
  - `RESEND_API_KEY`: API key lấy từ [Resend](https://resend.com).
  - `EMAIL_FROM`: Ví dụ `Bếp Macro <no-reply@tenmiencuaban.vn>`.
  - `ADMIN_FEEDBACK_EMAIL`: Email quản trị nhận thông báo mỗi khi có góp ý/báo lỗi.
- Khi chưa điền `RESEND_API_KEY` (môi trường thử nghiệm nội bộ), toàn bộ email sẽ được kết xuất đầy đủ HTML + văn bản thuần và lưu tại `.data/email-outbox.json` để bạn xem trước trực tiếp.
- **Các endpoint hiện có:**
  - `POST /api/emails/welcome`: Gửi tối đa 1 lần duy nhất cho mỗi `uid` sau khi xác minh email và hoàn tất onboarding.
  - `POST /api/emails/weekly-summary-preview`: Tạo bản xem trước email tổng kết dinh dưỡng 7 ngày.

### Việt hóa email xác minh & đặt lại mật khẩu trên Firebase Authentication
1. Mở [Firebase Console](https://console.firebase.google.com) -> chọn dự án -> **Authentication** -> tab **Templates**.
2. Chọn ngôn ngữ **Vietnamese (vi)** (hoặc chỉnh trực tiếp nội dung mặc định):
   - **Email address verification**:
     - Tiêu đề: `[Bếp Macro] Xác minh địa chỉ email của bạn`
     - Nội dung: *"Chào bạn, hãy bấm vào liên kết bên dưới để xác minh email và bật đồng bộ thực đơn, nhật ký tập luyện trên Bếp Macro: %LINK%. Nếu bạn không yêu cầu thao tác này, vui lòng bỏ qua email."*
   - **Password reset**:
     - Tiêu đề: `[Bếp Macro] Đặt lại mật khẩu tài khoản`
     - Nội dung: *"Chào bạn, bấm vào liên kết sau để tạo mật khẩu mới cho tài khoản Bếp Macro (%EMAIL%): %LINK%. Liên kết chỉ có hiệu lực trong thời gian ngắn."*
   - **Action URL**: Đặt về tên miền chính thức của ứng dụng sau khi deploy để tăng độ tin cậy.

## 5. Nguồn dữ liệu dinh dưỡng & Phương pháp tính (`/sources`)
- Trang công khai `/sources` (và hộp thoại tương ứng trong Onboarding / Cá nhân) trình bày minh bạch công thức Mifflin-St Jeor, hệ số vận động PAL, ngưỡng sàn an toàn 1.500/1.200 kcal, chia macro, công thức MET, cùng các nguồn: **Bảng thành phần thực phẩm Việt Nam (Viện Dinh dưỡng Quốc gia)**, **USDA FoodData Central**, **Open Food Facts**, và vai trò ước tính tham khảo của **Google Gemini AI**.
