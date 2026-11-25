/**
 * ============================================================================
 * BẢN NHÁP THAM KHẢO — CẦN NGƯỜI CÓ CHUYÊN MÔN PHÁP LÝ RÀ SOÁT TRƯỚC KHI DÙNG THẬT
 * ============================================================================
 * Trước khi phát hành chính thức cho người dùng thật, hãy thay thế toàn bộ các
 * ô giữ chỗ ([ĐIỀN ...]) bên dưới bằng thông tin pháp lý chính thức của bạn:
 *   - Tên đơn vị / cá nhân vận hành
 *   - Địa chỉ liên hệ
 *   - Email hỗ trợ / phụ trách bảo vệ dữ liệu cá nhân
 */

export type LegalDocumentId = 'privacy' | 'terms';

export const OPERATOR_INFO = {
  brandName: 'Bếp Macro',
  operatorName: 'Ban quản trị Bếp Macro',
  operatorAddress: 'Thành phố Hồ Chí Minh, Việt Nam',
  contactEmail: 'vanquyen607@gmail.com',
  lastUpdated: 'Cập nhật: 25/11/2026',
  draftNotice:
    'Lưu ý: Văn bản này có hiệu lực từ ngày công bố trên ứng dụng. Đơn vị vận hành sẽ thông báo khi có thay đổi nội dung; người dùng nên đọc lại định kỳ. Khuyến nghị rà soát bởi chuyên viên pháp lý về bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP) khi mở rộng quy mô dịch vụ.',
} as const;

export interface LegalSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocumentContent {
  id: LegalDocumentId;
  title: string;
  subtitle: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY_CONTENT: LegalDocumentContent = {
  id: 'privacy',
  title: 'Chính sách quyền riêng tư (Bản nháp)',
  subtitle:
    'Mô tả rõ cách Bếp Macro thu thập, lưu trữ, xử lý và bảo vệ dữ liệu dinh dưỡng và hình ảnh của bạn.',
  sections: [
    {
      title: '1. Đơn vị vận hành và phạm vi áp dụng',
      paragraphs: [
        `Ứng dụng web và PWA Bếp Macro được vận hành bởi ${OPERATOR_INFO.operatorName} (địa chỉ: ${OPERATOR_INFO.operatorAddress}, email liên hệ: ${OPERATOR_INFO.contactEmail}).`,
        'Chính sách này áp dụng khi bạn sử dụng Bếp Macro ở chế độ dùng thử trên trình duyệt hoặc khi đăng ký tài khoản đồng bộ đám mây.',
      ],
    },
    {
      title: '2. Dữ liệu chúng tôi thu thập',
      paragraphs: [
        'Chúng tôi chỉ thu thập những dữ liệu do bạn chủ động cung cấp để phục vụ tính toán macro và theo dõi tiến độ:',
      ],
      bullets: [
        'Thông tin tài khoản: Email, tên hiển thị và mã định danh người dùng (uid) khi bạn đăng nhập bằng Email hoặc Google.',
        'Hồ sơ thể chất & an toàn sức khỏe: Giới tính sinh học, ngày sinh/tuổi, chiều cao, cân nặng, mức độ vận động, mục tiêu tập luyện, chế độ ăn, dị ứng thực phẩm, cũng như xác nhận trạng thái đặc thù (mang thai/cho con bú hoặc bệnh nền) để áp dụng cảnh báo an toàn.',
        'Nhật ký dinh dưỡng & tập luyện: Các bữa ăn đã ghi, lượng nước uống hàng ngày, cân nặng theo ngày, thực đơn ngày/tuần, danh sách đi chợ và buổi tập.',
        'Số đo cơ thể & ảnh tiến độ: Số đo các vòng (eo, bụng, ngực, mông, tay, đùi) và ảnh cơ thể riêng tư do bạn tải lên trong mục Tiến độ.',
        'Dữ liệu gửi tra cứu AI: Tên món ăn bạn gõ tìm hoặc ảnh đĩa thức ăn bạn chủ động chụp/tải lên tại mục "Chụp món AI" / "Tra cứu AI".',
      ],
    },
    {
      title: '3. Mục đích sử dụng dữ liệu',
      paragraphs: [
        'Dữ liệu của bạn được dùng duy nhất cho các chức năng cốt lõi bạn yêu cầu trong ứng dụng:',
      ],
      bullets: [
        'Tính toán mức năng lượng duy trì (BMR/TDEE), mục tiêu calo/đạm/tinh bột/chất béo và gợi ý thực đơn món Việt.',
        'Loại trừ thực phẩm gây dị ứng, không hợp chế độ ăn và kích hoạt cảnh báo an toàn cho người dưới 18 tuổi, phụ nữ mang thai/cho con bú hoặc người có bệnh nền.',
        'Đồng bộ nhật ký và thực đơn giữa điện thoại và máy tính của chính bạn.',
        'Ước tính nhanh giá trị dinh dưỡng từ tên món hoặc ảnh bữa ăn qua tính năng AI.',
        'Kiểm soát hạn mức sử dụng AI hàng ngày và ngăn chặn gửi yêu cầu tự động quá mức nhằm duy trì sự ổn định của hệ thống.',
      ],
    },
    {
      title: '4. Nơi lưu trữ và xử lý qua Google Gemini / Firebase',
      paragraphs: [
        'Khi bạn dùng thử không đăng nhập, dữ liệu được lưu cục bộ trên trình duyệt của thiết bị bạn đang sử dụng (localStorage) và một mã phiên dùng thử được kiểm tra trên máy chủ để đếm lượt AI.',
        'Khi bạn đăng nhập và xác minh email, hồ sơ, nhật ký và số đo được lưu trên hạ tầng Google Firebase (Cloud Firestore và Firebase Authentication), còn ảnh tiến độ cơ thể được lưu riêng tư trong Firebase Storage dưới thư mục riêng gắn với uid của bạn.',
        'Đối với tính năng nhận diện món ăn từ ảnh và tra cứu dinh dưỡng AI: ảnh chụp đĩa ăn hoặc tên món bạn gửi tại mục Thêm món sẽ được chuyển qua máy chủ bảo mật của Bếp Macro tới Google Gemini API để phân tích thành phần và ước tính macro. Chúng tôi KHÔNG dùng ảnh để quảng cáo và KHÔNG tự động lưu vĩnh viễn ảnh đĩa ăn AI trên máy chủ ứng dụng sau khi trả kết quả.',
        'Đặc biệt: Ảnh tiến độ cơ thể tải lên trong mục Tiến độ được đánh dấu riêng tư mặc định theo tài khoản của bạn và KHÔNG BAO GIỜ được gửi sang Gemini AI.',
      ],
    },
    {
      title: '5. Thời gian lưu trữ dữ liệu',
      paragraphs: [
        'Dữ liệu tài khoản của bạn được lưu giữ trong suốt thời gian bạn duy trì tài khoản để phục vụ tra cứu lịch sử tập luyện và dinh dưỡng.',
        'Dữ liệu bộ đếm lượt dùng AI theo ngày trên máy chủ chỉ lưu tạm theo ngày để thực thi hạn mức sử dụng và tự động dọn dẹp các ngày cũ.',
        'Khi bạn chọn xóa tài khoản, toàn bộ hồ sơ, nhật ký, thực đơn, số đo và ảnh cơ thể trên Firestore và Firebase Storage sẽ bị xóa vĩnh viễn ngay lập tức.',
      ],
    },
    {
      title: '6. Quyền xem, sửa, xuất và xóa dữ liệu của bạn',
      paragraphs: [
        'Bạn có toàn quyền kiểm soát dữ liệu cá nhân của mình trực tiếp ngay trong ứng dụng tại tab Cá nhân:',
      ],
      bullets: [
        'Quyền xem và chỉnh sửa: Xem lại mọi thông số hồ sơ, nhật ký và chỉnh sửa mục tiêu bất cứ lúc nào.',
        'Quyền xuất (mang đi) dữ liệu: Tải về toàn bộ dữ liệu cá nhân dưới dạng tệp JSON hoặc bảng nhật ký CSV (mở được bằng Excel).',
        'Quyền xóa dữ liệu & xóa tài khoản: Nhấn "Xóa tài khoản và toàn bộ dữ liệu" (hoặc "Xóa toàn bộ dữ liệu trên máy" nếu dùng thử) để xóa sạch dữ liệu khỏi hệ thống.',
        'Quyền rút lại đồng ý: Bạn có thể xóa từng ảnh tiến độ cơ thể hoặc ngừng sử dụng tính năng AI bất cứ lúc nào.',
      ],
    },
    {
      title: '7. Thông tin liên hệ',
      paragraphs: [
        `Mọi thắc mắc hoặc yêu cầu hỗ trợ liên quan đến quyền riêng tư và dữ liệu cá nhân, vui lòng liên hệ:`,
        `Đơn vị vận hành: ${OPERATOR_INFO.operatorName}`,
        `Địa chỉ: ${OPERATOR_INFO.operatorAddress}`,
        `Email: ${OPERATOR_INFO.contactEmail}`,
      ],
    },
  ],
};

export const TERMS_OF_USE_CONTENT: LegalDocumentContent = {
  id: 'terms',
  title: 'Điều khoản sử dụng (Bản nháp)',
  subtitle:
    'Quy định về phạm vi sử dụng, lưu ý sức khỏe, giới hạn trách nhiệm và quyền sở hữu dữ liệu trên Bếp Macro.',
  sections: [
    {
      title: '1. Chấp nhận điều khoản',
      paragraphs: [
        `Bằng việc tạo tài khoản hoặc sử dụng ứng dụng Bếp Macro do ${OPERATOR_INFO.operatorName} cung cấp, bạn xác nhận đã đọc, hiểu và đồng ý tuân thủ các Điều khoản sử dụng này cùng Chính sách quyền riêng tư.`,
      ],
    },
    {
      title: '2. Miễn trừ trách nhiệm y khoa & Lưu ý sức khỏe',
      paragraphs: [
        'Bếp Macro chỉ cung cấp công cụ tính toán ước lượng năng lượng (Mifflin-St Jeor, MET), gợi ý thực đơn món Việt và tra cứu dinh dưỡng mang tính tham khảo cho người trưởng thành khỏe mạnh tập luyện thể thao hoặc ăn uống lành mạnh.',
        'Ứng dụng KHÔNG phải thiết bị y tế, KHÔNG chẩn đoán, điều trị hay thay thế lời khuyên của bác sĩ hoặc chuyên gia dinh dưỡng.',
        'Nếu bạn dưới 18 tuổi, đang mang thai, cho con bú hoặc có bệnh lý nền (tim mạch, tiểu đường, bệnh thận, rối loạn ăn uống, v.v.), bạn cần tham khảo ý kiến phụ huynh/bác sĩ chuyên khoa và không sử dụng các chế độ thâm hụt calo giảm cân trên ứng dụng.',
        'Các số liệu dinh dưỡng do AI ước tính từ ảnh hoặc văn bản chỉ mang tính tham khảo gần đúng; bạn cần tự kiểm tra và điều chỉnh theo khẩu phần thực tế.',
      ],
    },
    {
      title: '3. Tài khoản, bảo mật và giới hạn sử dụng hợp lý',
      paragraphs: [
        'Bạn chịu trách nhiệm bảo mật thông tin đăng nhập Email/Google của mình và tính chính xác của dữ liệu tải lên.',
        'Để kiểm soát chi phí và đảm bảo chất lượng dịch vụ cho cộng đồng, các tính năng AI (nhận diện ảnh đĩa ăn, tra cứu món bằng AI) được áp dụng hạn mức sử dụng theo ngày và giới hạn tần suất chống spam. Mọi hành vi cố tình vượt rào, tấn công tự động hoặc gửi nội dung trái pháp luật đều bị từ chối.',
      ],
    },
    {
      title: '4. Ảnh tiến độ cơ thể & nội dung người dùng',
      paragraphs: [
        'Bạn giữ toàn quyền sở hữu đối với nhật ký và ảnh tiến độ cơ thể của mình. Ảnh cơ thể chỉ được tải lên sau khi bạn xác nhận đồng ý rõ ràng và chỉ lưu ở chế độ riêng tư phục vụ chính bạn.',
        'Không tải lên nội dung vi phạm pháp luật, hình ảnh của người khác khi chưa có sự đồng ý, hoặc tệp sai định dạng/vượt dung lượng cho phép.',
      ],
    },
    {
      title: '5. Thay đổi dịch vụ và liên hệ',
      paragraphs: [
        `${OPERATOR_INFO.operatorName} có quyền cập nhật tính năng, hạn mức sử dụng hoặc điều khoản này khi cần thiết và sẽ thông báo rõ trong ứng dụng.`,
        `Liên hệ: ${OPERATOR_INFO.operatorName} · ${OPERATOR_INFO.operatorAddress} · Email: ${OPERATOR_INFO.contactEmail}`,
      ],
    },
  ],
};
