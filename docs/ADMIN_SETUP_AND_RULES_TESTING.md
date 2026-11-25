# Hướng dẫn thiết lập Admin (Custom Claims), 2FA & Kiểm thử bảo mật Bếp Macro

## 1. Nguyên tắc bảo mật phân quyền
- Trang `/admin` và toàn bộ API `/api/admin/*` xác thực **Firebase Auth ID Token** do Google ký (`emailVerified == true`), chấp nhận đồng thời:
  1. **Firebase Custom Claims** (`admin: true` hoặc `editor: true`) khi dự án dùng gói Blaze / IAM.
  2. **Starter Tier Verified Admin Allowlist** (`ADMIN_EMAILS` ở máy chủ và `request.auth.token.email == 'vanquyen607@gmail.com'` đã `email_verified == true` trong `firestore.rules`) khi dự án chạy trên AI Studio Starter Tier.
- **Không** dùng cờ trong `localStorage`, query string, hay trường tự khai trong tài liệu `/users/{uid}`.
- Người chưa đăng nhập hoặc tài khoản thường khi mở `/admin` sẽ chỉ thấy **trang 404** (`Không tìm thấy trang`), và khi gọi `/api/admin/*` sẽ nhận HTTP `401/403/404`.
- **Cách ly quyền riêng tư**: `firestore.rules` và `storage.rules` giữ nguyên quy tắc chỉ chủ sở hữu (`request.auth.uid == userId`) mới đọc được `bodyProgress`, ảnh tiến độ `progress_photos/{uid}`, `dailyLogs`, `mealPlans`. Tài khoản `admin` cũng bị từ chối (`PERMISSION_DENIED`) nếu cố đọc trực tiếp các dữ liệu riêng tư này.

---

## 2. Gán quyền Admin trên Starter Tier vs Dự án nâng cấp (Blaze/IAM)

### Chế độ Starter Tier (đang kích hoạt sẵn cho `vanquyen607@gmail.com`)
- Chỉ cần bấm **Đăng nhập → Tiếp tục với Google** bằng đúng email `vanquyen607@gmail.com` — máy chủ xác thực ID Token qua Firebase Identity Toolkit và đưa bạn thẳng vào `/admin`.

### Chế độ Custom Claims (khi nâng cấp dự án lên Blaze / tự quản lý IAM)
1. Đảm bảo email `vanquyen607@gmail.com` đã đăng ký và **xác minh email** (`emailVerified = true`) trên Bếp Macro.
2. Trong Google Cloud / Firebase Console của dự án (`gen-lang-client-0531773690`):
   - Nếu muốn deploy Cloud Functions (`/functions`), cần gói **Blaze** trên Firebase Console để dùng Cloud Functions v2.

### Bước B — Chạy script cấp Custom Claim lần đầu trên máy cá nhân
```bash
# 1. Cài dependencies cho thư mục functions
cd functions && npm install && cd ..

# 2. Trỏ biến môi trường tới file service account vừa tải
export GOOGLE_APPLICATION_CREDENTIALS="/duong/dan/toi/serviceAccountKey.json"

# 3. Chạy script gán claim { admin: true, editor: true } cho email của bạn
node scripts/set-admin-claim.mjs vanquyen607@gmail.com admin
```
Sau khi chạy xong:
- Đăng xuất khỏi Bếp Macro trên trình duyệt rồi đăng nhập lại (hoặc tải lại phiên) để trình duyệt nhận ID token mới chứa claim `admin: true`.
- Mở `/admin` để truy cập Bảng điều hành.

### Bước C — Triển khai Cloud Functions (`/functions`) để quản trị claim về sau
```bash
cd functions
npm run build
npx firebase deploy --only functions
```
Cloud Functions được tạo sẵn trong `functions/src/index.ts`:
- `grantAdminRole`: Admin cấp/gỡ quyền `admin` hoặc `editor` cho thành viên khác và tự động ghi nhật ký kiểm toán bất biến `/auditLogs`.
- `adminSetUserDisabled`: Khóa / mở khóa tài khoản trực tiếp trên Firebase Auth và thu hồi refresh token.
- `adminDeleteUserData`: Xóa trọn vẹn subcollection Firestore, Storage `progress_photos/{uid}/` và Auth user khi xử lý yêu cầu xóa dữ liệu.

---

## 3. Bật xác thực hai bước (2FA / MFA) cho tài khoản Admin
1. **Lớp 1 — Google Account 2-Step Verification** (nếu đăng nhập bằng Google):
   - Vào `https://myaccount.google.com/security` cho `vanquyen607@gmail.com` → bật **Xác minh 2 bước (2-Step Verification)** bằng Google Prompt / Authenticator App / Passkey.
2. **Lớp 2 — Firebase Auth Multi-Factor Authentication (MFA)**:
   - Mở **Firebase Console → Authentication → Settings → Multi-factor authentication (MFA)**.
   - Nâng cấp lên **Identity Platform** (miễn phí bậc đầu nếu có quota) và bật **TOTP Authenticator App** và/hoặc **SMS**.
   - Bảng điều hành `/admin` kiểm tra trường `mfaInfo` từ Firebase ID Token; nếu tài khoản admin chưa bật MFA ở lớp Firebase, giao diện sẽ hiển thị nhắc nhở bảo mật trên thanh đầu trang.

---

## 4. Các kịch bản kiểm thử Rules & Phân quyền (khuyến nghị tự thử với 2 tài khoản)

| STT | Kịch bản thử nghiệm | Tài khoản thử | Kết quả mong đợi |
|---|---|---|---|
| 1 | Truy cập `/admin` khi chưa đăng nhập | Khách chưa đăng nhập | Hiện trang **404 — Không tìm thấy trang**, không lộ nút hay API admin |
| 2 | Truy cập `/admin` bằng tài khoản người dùng thường (không có claim `admin`/`editor`) | Tài khoản B (`userB@gmail.com`) | Hiện trang **404 — Không tìm thấy trang** |
| 3 | Dùng tài khoản thường gọi thẳng `GET /api/admin/overview` hoặc `POST /api/admin/foods` kèm Bearer token | Tài khoản B | Máy chủ trả `403 Forbidden` |
| 4 | Dùng tài khoản thường đọc `/auditLogs` hoặc sửa `/foods/{foodId}` trên Firestore | Tài khoản B | Firestore từ chối `PERMISSION_DENIED` |
| 5 | Dùng **tài khoản Admin** đọc trực tiếp `/users/{uidB}/bodyProgress` hoặc tải Storage `progress_photos/{uidB}/...` | Admin (`vanquyen607@gmail.com`) | Firestore & Storage từ chối `PERMISSION_DENIED` (đảm bảo riêng tư tuyệt đối) |
| 6 | Dùng **tài khoản Admin** cố gắng `update` hoặc `delete` một bản ghi trong `/auditLogs/{logId}` | Admin (`vanquyen607@gmail.com`) | Firestore từ chối `PERMISSION_DENIED` (nhật ký kiểm toán chỉ đọc, bất biến) |
| 7 | Tự gắn `isAdmin: true` trong trình duyệt (`localStorage`) rồi mở `/admin` | Tài khoản B | Vẫn hiện **404**, vì client chỉ đọc `getIdTokenResult().claims` và server xác thực chữ ký ID Token |
