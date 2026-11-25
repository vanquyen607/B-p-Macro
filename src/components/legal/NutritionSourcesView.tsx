import React from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Calculator,
  Database,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

const NutritionSourcesBody: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs font-semibold text-[#2F6BFF] mb-1">
          Minh bạch khoa học &amp; Dữ liệu dinh dưỡng
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
          Nguồn dữ liệu &amp; Phương pháp tính
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Giải thích công thức tính năng lượng, ngưỡng bảo vệ sức khỏe và nguồn tham chiếu giá trị dinh dưỡng của các món ăn trong Bếp Macro.
        </p>
      </div>

      {/* Section 1: BMR & TDEE */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/70 dark:bg-slate-800/40 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#14213D] dark:text-white">
          <Calculator className="w-5 h-5 text-[#2F6BFF] shrink-0" />
          <h2 className="font-display text-xl font-bold">
            1. Công thức tính BMR và TDEE (Mifflin-St Jeor, 1990)
          </h2>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          Bếp Macro sử dụng phương trình <strong>Mifflin-St Jeor</strong> — công thức được Hiệp hội Dinh dưỡng &amp; Chế độ ăn Hoa Kỳ (Academy of Nutrition and Dietetics) đánh giá có độ tin cậy cao cho người trưởng thành khỏe mạnh:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
          <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
            <div className="font-sans font-bold text-[#2F6BFF] mb-1">Nam giới</div>
            BMR = (10 × kg) + (6,25 × cm) − (5 × tuổi) + 5
          </div>
          <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
            <div className="font-sans font-bold text-[#FF4D3D] mb-1">Nữ giới</div>
            BMR = (10 × kg) + (6,25 × cm) − (5 × tuổi) − 161
          </div>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          Tổng năng lượng tiêu hao hằng ngày <strong>(TDEE = BMR × hệ số vận động)</strong> áp dụng 5 mức: Ít vận động (1,2), Tập nhẹ 1–3 buổi/tuần (1,375), Tập vừa 3–5 buổi/tuần (1,55), Tập nặng 6–7 buổi/tuần (1,725), và Vận động viên / lao động thể lực cao (1,9).
        </p>
      </section>

      {/* Section 2: Goals, Safety Floor & Macro Split */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/70 dark:bg-slate-800/40 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#14213D] dark:text-white">
          <ShieldCheck className="w-5 h-5 text-[#19B37A] shrink-0" />
          <h2 className="font-display text-xl font-bold">
            2. Calo mục tiêu, ngưỡng an toàn &amp; phân bổ Macro
          </h2>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          <li>
            <strong>Điều chỉnh theo mục tiêu:</strong> Giảm mỡ (~ −20% TDEE), Giữ cân (0% TDEE), Tăng cơ (~ +10% TDEE).
          </li>
          <li>
            <strong>Ngưỡng sàn bảo vệ sức khỏe:</strong> Không bao giờ đề xuất dưới <strong>1.500 kcal/ngày (Nam)</strong> và <strong>1.200 kcal/ngày (Nữ)</strong>. Hệ thống tự động tắt mục tiêu giảm cân thâm hụt calo nếu người dùng dưới 18 tuổi, đang mang thai/cho con bú hoặc có bệnh nền.
          </li>
          <li>
            <strong>Đạm (Protein · 4 kcal/g):</strong> 1,8 – 2,2 g/kg cân nặng nhằm hỗ trợ phục hồi và bảo toàn khối cơ khi tập luyện (theo khuyến nghị phổ biến của ISSN cho người tập kháng lực).
          </li>
          <li>
            <strong>Chất béo (Fat · 9 kcal/g):</strong> Khoảng 25% tổng calo mục tiêu nhằm duy trì cân bằng nội tiết và hấp thu vitamin tan trong dầu.
          </li>
          <li>
            <strong>Tinh bột (Carbohydrate · 4 kcal/g):</strong> Toàn bộ phần calo còn lại để cung cấp năng lượng cho buổi tập và não bộ.
          </li>
          <li>
            <strong>Nước uống mục tiêu:</strong> Ước tính nền ~35 ml/kg cân nặng/ngày.
          </li>
        </ul>
      </section>

      {/* Section 3: MET */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/70 dark:bg-slate-800/40 p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center gap-2 text-[#14213D] dark:text-white">
          <Activity className="w-5 h-5 text-[#FFA400] shrink-0" />
          <h2 className="font-display text-xl font-bold">
            3. Calo tiêu hao khi tập luyện (MET)
          </h2>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          Nhật ký tập luyện áp dụng hệ số đương lượng trao đổi chất (<em>Compendium of Physical Activities</em>):{' '}
          <span className="font-mono text-xs bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
            Calo = MET × Cân nặng (kg) × (Phút tập / 60)
          </span>
          . Các mức cường độ nhẹ / vừa / cao cho tập tạ, chạy bộ, đạp xe, bơi lội, cầu lông, HIIT được hiệu chỉnh theo mặt bằng MET tiêu chuẩn.
        </p>
      </section>

      {/* Section 4: Food Data Sources & AI Role */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/70 dark:bg-slate-800/40 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#14213D] dark:text-white">
          <Database className="w-5 h-5 text-[#2F6BFF] shrink-0" />
          <h2 className="font-display text-xl font-bold">
            4. Nguồn dữ liệu thực phẩm &amp; vai trò của AI
          </h2>
        </div>
        <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          <p>
            <strong>• Bảng thành phần thực phẩm Việt Nam (Viện Dinh dưỡng Quốc gia):</strong> Làm cơ sở tham chiếu cho các món ăn thuần Việt (cơm tấm, phở bò/gà, bún chả, bún bò, thịt kho, canh chua, rau luộc...) với khẩu phần phổ biến tại quán ăn và bếp gia đình Việt Nam.
          </p>
          <p>
            <strong>• USDA FoodData Central:</strong> Tham chiếu cho các nguyên liệu tập gym chuẩn quốc tế (ức gà, yến mạch, trứng, cá hồi, khoai lang, whey protein...).
          </p>
          <p>
            <strong>• Open Food Facts:</strong> Nguồn cơ sở dữ liệu cộng đồng mở cho tính năng quét mã vạch thực phẩm đóng gói. Vì dữ liệu do cộng đồng đóng góp, bạn luôn có thể chỉnh sửa lại theo nhãn dinh dưỡng in trên bao bì.
          </p>
          <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#FFA400]" />
            <span>
              <strong>Lưu ý về Google Gemini AI:</strong> Tính năng nhận diện món qua ảnh và tra cứu món ăn AI trả về <em>ước tính gần đúng</em> dựa trên hình ảnh hoặc tên món. Lượng dầu mỡ, nước sốt hoặc khẩu phần thực tế tại mỗi quán có thể chênh lệch — hãy dùng nút chỉnh sửa khẩu phần trước khi lưu nhật ký.
            </span>
          </div>
        </div>
      </section>

      {/* Medical Disclaimer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <BookOpen className="w-4 h-4 text-[#19B37A] shrink-0 mt-0.5" />
        <span>
          <strong>Miễn trừ trách nhiệm y khoa:</strong> Mọi phép tính và thực đơn trong Bếp Macro chỉ mang tính tham khảo phục vụ tập luyện thể thao và theo dõi thói quen ăn uống lành mạnh, không thay thế tư vấn chẩn đoán hay phác đồ điều trị từ bác sĩ hoặc chuyên gia dinh dưỡng lâm sàng.
        </span>
      </div>
    </div>
  );
};

export const NutritionSourcesPageView: React.FC<{
  onBack: () => void;
}> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
          <span className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
            Bếp Macro
          </span>
        </header>

        <main className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm">
          <NutritionSourcesBody />
        </main>
      </div>
    </div>
  );
};

export const NutritionSourcesModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nguồn dữ liệu dinh dưỡng và phương pháp tính"
    >
      <div className="w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold text-[#2F6BFF]">
            <Database className="w-4 h-4" />
            <span>Nguồn dữ liệu &amp; Công thức dinh dưỡng</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng nguồn dữ liệu dinh dưỡng"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          <NutritionSourcesBody />
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] text-xs font-semibold"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
