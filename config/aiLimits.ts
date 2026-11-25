/**
 * Cấu hình giới hạn sử dụng AI (nhận diện ảnh món ăn & tra cứu dinh dưỡng).
 * Có thể ghi đè qua biến môi trường trên máy chủ khi triển khai thực tế.
 */
export const AI_LIMITS = {
  /** Số lượt AI tối đa mỗi ngày cho người dùng đã đăng nhập tài khoản */
  dailyLimitAccount: Math.max(
    1,
    Number(process.env.AI_DAILY_LIMIT_ACCOUNT) || 10
  ),
  /** Số lượt AI tối đa mỗi ngày cho phiên dùng thử chưa đăng nhập */
  dailyLimitGuest: Math.max(
    1,
    Number(process.env.AI_DAILY_LIMIT_GUEST) || 3
  ),
  /** Thời gian giãn cách tối thiểu giữa 2 lần gọi AI liên tiếp (ms) */
  minCooldownMs: Math.max(
    1000,
    Number(process.env.AI_MIN_COOLDOWN_MS) || 4000
  ),
  /** Cửa sổ chống spam tần suất cao (ms) */
  burstWindowMs: 60_000,
  /** Số lần gọi tối đa trong 1 cửa sổ chống spam */
  burstMaxRequests: Math.max(
    2,
    Number(process.env.AI_BURST_MAX_PER_MIN) || 5
  ),
  /** Múi giờ reset lượt AI hàng ngày (00:00 giờ Việt Nam) */
  timeZone: 'Asia/Ho_Chi_Minh',
} as const;
