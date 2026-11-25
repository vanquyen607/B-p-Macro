# Tài liệu giải thích Security Rules & Kịch bản kiểm thử hai tài khoản

> Mục tiêu: Đảm bảo mỗi người dùng chỉ đọc, ghi, sửa và xóa được dữ liệu và ảnh tiến độ của chính mình (`uid` trùng khớp, đã xác minh email), từ chối hoàn toàn truy cập chưa đăng nhập và giới hạn dung lượng/định dạng tệp tải lên.

---

## 1. Giải thích ngắn gọn từng rule trong `firestore.rules`

1. **Lưới an toàn mặc định (`match /{document=**}`):**
   - `allow read, write: if false;` — Từ chối mọi truy cập vào các đường dẫn không được khai báo tường minh.
2. **Hàm kiểm tra danh tính (`isSignedIn`, `isVerifiedUser`, `isVerifiedOwner(userId)`):**
   - Bắt buộc `request.auth != null` (chưa đăng nhập bị từ chối ngay), `request.auth.token.email_verified == true` (tài khoản Email phải xác minh email) và `request.auth.uid == userId`.
3. **Hồ sơ người dùng (`/users/{userId}`):**
   - `get`: Chỉ chủ tài khoản (`isVerifiedOwner(userId)`) đọc được hồ sơ của chính mình.
   - `list`: `false` — Chặn quét danh sách toàn bộ người dùng.
   - `create` / `update`: Kiểm tra cấu trúc hợp lệ qua `isValidUserProfile`, khóa bất biến `uid` và `createdAt`, ép dùng `request.time`, cho phép lưu thêm các trường đồng thuận & an toàn mới (`birthDate`, `hasChronicCondition`, `healthWarningAcknowledged`, `termsAcceptedAt`, `bodyPhotoConsentAt`), đồng thời ép ngưỡng calo tối thiểu an toàn theo giới tính (`>= 1500` cho nam, `>= 1200` cho nữ).
   - `delete`: Chỉ chính chủ (`isVerifiedOwner(userId)`) được xóa hồ sơ của mình.
4. **Các collection con dưới `/users/{userId}`:**
   - `/dailyLogs/{dateKey}`: Nhật ký món ăn, nước uống, cân nặng và buổi tập. Khóa `dateKey` theo định dạng `YYYY-MM-DD`, chỉ chủ sở hữu đọc/liệt kê/ghi/cập nhật/xóa (`isVerifiedOwner(userId)` + khớp `uid` ở tài liệu cha).
   - `/mealPlans/{dateKey}` & `/weeklyPlans/{weekKey}`: Thực đơn ngày/tuần và danh sách đi chợ. Chỉ chủ sở hữu thao tác trên `uid` của chính mình.
   - `/bodyProgress/{entryId}`: Số đo các vòng và ảnh tiến độ. Bắt buộc `isPrivate == true`, giới hạn độ dài chuỗi/giá trị đo hợp lệ và chỉ chủ sở hữu truy cập.
   - `/settings/{settingId}`: Cài đặt nhắc giờ & thông báo. Chỉ chủ sở hữu được đọc/ghi/xóa.

---

## 2. Giải thích ngắn gọn từng rule trong `storage.rules`

1. **Từ chối mặc định (`match /{allPaths=**}`):**
   - `allow read, write: if false;` — Mọi đường dẫn khác trong bucket đều bị khóa.
2. **Ảnh tiến độ cơ thể (`/progress_photos/{userId}/{fileName}`):**
   - `allow read`: Chỉ khi đã đăng nhập (`request.auth != null`), xác minh email (`email_verified == true`) và `request.auth.uid == userId`.
   - `allow create, update`: Chỉ chính chủ đã xác minh email, đồng thời kiểm tra nghiêm ngặt:
     - Kích thước tệp `request.resource.size <= 2 * 1024 * 1024` (tối đa **2 MB**).
     - Định dạng MIME `request.resource.contentType in ['image/jpeg', 'image/png', 'image/webp']` (chỉ JPEG, PNG, WebP).
   - `allow delete`: Chỉ chính chủ đã xác minh email mới được xóa ảnh của mình.

> **Lưu ý triển khai Storage Rules:** Công cụ deploy tích hợp triển khai tự động `firestore.rules`. Trước khi mở cho người dùng thật trên production, hãy chạy lệnh Firebase CLI:
> ```bash
> firebase deploy --only storage
> ```
> hoặc dán nội dung tệp `storage.rules` vào mục **Storage -> Rules** trong Firebase Console.

---

## 3. Kịch bản kiểm thử thực tế bằng 2 tài khoản khác nhau

Chuẩn bị 2 tài khoản đã xác minh email: **Tài khoản A (`uidA`)** và **Tài khoản B (`uidB`)** trên 2 trình duyệt hoặc tab ẩn danh khác nhau.

1. **Truy cập chưa đăng nhập (Anonymous / Chưa login):**
   - Mở DevTools Console ở trạng thái chưa đăng nhập, thử đọc `doc(db, 'users', uidA)` hoặc `list` collection `/users` -> **Kỳ vọng:** Lỗi `permission-denied`.
2. **Chống đọc/liệt kê chéo tài khoản (A đọc B):**
   - Đăng nhập **Tài khoản A**, gọi `getDoc(doc(db, 'users', uidB))`, `getDocs(collection(db, 'users', uidB, 'dailyLogs'))`, `getDocs(collection(db, 'users', uidB, 'bodyProgress'))` -> **Kỳ vọng:** Tất cả trả về `permission-denied`.
3. **Chống ghi đè / sửa dữ liệu chéo tài khoản (A sửa/xóa B):**
   - Đăng nhập **Tài khoản A**, thử `setDoc`/`updateDoc`/`deleteDoc` vào `users/{uidB}/dailyLogs/2026-01-01` hoặc mạo danh ghi `uid: uidB` vào nhánh của A -> **Kỳ vọng:** Từ chối `permission-denied`.
4. **Kiểm tra sàn calo an toàn ở tầng Firestore Rules:**
   - Đăng nhập **Tài khoản A** (giới tính `male`), thử ghi hồ sơ với `targetCalories: 1100` -> **Kỳ vọng:** Từ chối `permission-denied` vì dưới sàn 1500 kcal.
5. **Kiểm tra tài khoản chưa xác minh email:**
   - Tạo tài khoản email mới nhưng **chưa bấm link xác minh email**, thử ghi trực tiếp vào Firestore -> **Kỳ vọng:** Bị từ chối (`email_verified == true`).
6. **Kiểm tra quyền riêng tư ảnh Storage giữa A và B:**
   - **Tài khoản A** tải 1 ảnh tiến độ cơ thể trong tab *Tiến độ -> Số đo & Ảnh cơ thể*. Lấy `photoPath` (`progress_photos/{uidA}/...`).
   - Đăng nhập **Tài khoản B**, thử `getDownloadURL(ref(storage, photoPathCuaA))` hoặc `deleteObject(ref(storage, photoPathCuaA))` -> **Kỳ vọng:** `storage/unauthorized`.
7. **Kiểm tra giới hạn dung lượng (> 2 MB) và định dạng tệp trên Storage:**
   - Đăng nhập **Tài khoản A**, thử tải trực tiếp qua SDK một file ảnh nặng **2.5 MB** hoặc một file không phải ảnh (như `.pdf`, `.svg`, `.txt`) vào `progress_photos/{uidA}/test.pdf` -> **Kỳ vọng:** Storage từ chối `storage/unauthorized`.
8. **Kiểm tra xóa sạch tài khoản:**
   - Trên **Tài khoản A**, vào *Cá nhân -> Xóa tài khoản và toàn bộ dữ liệu* -> Xác nhận xóa. Đăng nhập lại hoặc kiểm tra Console: document `users/{uidA}`, các subcollection và các file trong `progress_photos/{uidA}/` đều đã bị xóa sạch.
