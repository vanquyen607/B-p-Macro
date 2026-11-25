import React, { useRef, useState } from 'react';
import {
  Bell,
  CalendarRange,
  Camera,
  Cloud,
  Dumbbell,
  Filter,
  Ruler,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

interface FeatureDefinition {
  icon: LucideIcon;
  title: string;
  desc: string;
  color: string;
}

const FEATURES: FeatureDefinition[] = [
  {
    icon: Cloud,
    title: 'Đồng bộ nhiều thiết bị',
    desc: 'Dùng thử ngay trên máy rồi đồng bộ an toàn giữa điện thoại và máy tính khi đăng ký tài khoản.',
    color: '#2F6BFF',
  },
  {
    icon: CalendarRange,
    title: 'Thực đơn cả tuần & PDF',
    desc: 'Lên thực đơn 7 ngày, kéo đổi món, khóa món yêu thích, gộp danh sách đi chợ và xuất bản in PDF A4.',
    color: '#FF4D3D',
  },
  {
    icon: Filter,
    title: 'Lọc chế độ ăn & dị ứng',
    desc: 'Tự động loại món không hợp với ăn chay, thuần chay, ít tinh bột, không gluten/sữa và cảnh báo chất gây dị ứng.',
    color: '#19B37A',
  },
  {
    icon: Search,
    title: 'Tra cứu dinh dưỡng món Việt',
    desc: 'Tìm nhanh món ăn quen thuộc theo gam hoặc bát/đĩa, kèm ước tính AI cho các món ngoài thực đơn sẵn có.',
    color: '#FFA400',
  },
  {
    icon: Dumbbell,
    title: 'Nhật ký tập luyện theo MET',
    desc: 'Ước tính calo tiêu hao theo cân nặng và tự cộng thêm calo, tinh bột phù hợp cho ngày tập luyện.',
    color: '#2F6BFF',
  },
  {
    icon: Bell,
    title: 'Nhắc giờ ăn, uống nước & tập',
    desc: 'Đặt lịch nhắc Web Push linh hoạt cho 4 bữa ăn, uống nước định kỳ, cân sáng và giờ tập mỗi ngày.',
    color: '#FF4D3D',
  },
  {
    icon: Ruler,
    title: 'Ảnh tiến độ & số đo 6 vòng',
    desc: 'So sánh ảnh trước – sau bằng thanh trượt ở chế độ riêng tư mặc định cùng biểu đồ cân nặng và 6 vòng đo.',
    color: '#19B37A',
  },
  {
    icon: Camera,
    title: 'Nhận diện ảnh AI & mã vạch',
    desc: 'Chụp ảnh đĩa ăn để AI phân tách macro hoặc quét mã vạch sản phẩm đóng gói rồi tinh chỉnh lại số liệu.',
    color: '#FFA400',
  },
];

interface TiltFeatureCardProps {
  feature: FeatureDefinition;
  index: number;
  tiltEnabled: boolean;
  shouldReduceMotion: boolean;
}

const TiltFeatureCard: React.FC<TiltFeatureCardProps> = ({
  feature,
  index,
  tiltEnabled,
  shouldReduceMotion,
}) => {
  const Icon = feature.icon;
  const cardRef = useRef<HTMLElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const sheenX = useMotionValue(0);
  const sheenY = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24 });
  const smoothSheenX = useSpring(sheenX, { stiffness: 220, damping: 26 });
  const smoothSheenY = useSpring(sheenY, { stiffness: 220, damping: 26 });

  const { features: featCfg, easings } = LANDING_MOTION_CONFIG;

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!tiltEnabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;

    rawRotateX.set(-py * 2 * featCfg.tiltMaxDeg);
    rawRotateY.set(px * 2 * featCfg.tiltMaxDeg);
    sheenX.set(px * rect.width * 0.65);
    sheenY.set(py * rect.height * 0.65);
  };

  const resetCard = () => {
    setIsHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    sheenX.set(0);
    sheenY.set(0);
  };

  return (
    <motion.article
      ref={cardRef}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{
        duration: featCfg.cardDurationSec,
        delay: (index % 4) * featCfg.staggerDelaySec,
        ease: easings.expoOut,
      }}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={resetCard}
      style={
        tiltEnabled
          ? {
              rotateX,
              rotateY,
              transformPerspective: 900,
              transformStyle: 'preserve-3d',
            }
          : undefined
      }
      data-cursor="interactive"
      className="group relative overflow-hidden rounded-2xl bg-[#F3F5F9] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 transition-colors duration-200 hover:border-slate-300 dark:hover:border-slate-700 will-change-transform"
    >
      {/* Vệt sáng theo con trỏ (chỉ transform + opacity trên desktop chuột) */}
      {tiltEnabled && (
        <motion.div
          aria-hidden="true"
          style={{
            x: smoothSheenX,
            y: smoothSheenY,
            opacity: isHovered ? 1 : 0,
            background: `radial-gradient(220px circle at center, ${feature.color}24, transparent 70%)`,
          }}
          className="pointer-events-none absolute inset-0 -m-20 transition-opacity duration-200"
        />
      )}

      <div className="relative z-10">
        <motion.div
          animate={
            !shouldReduceMotion && isHovered
              ? { scale: 1.09, rotate: -6 }
              : { scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.18, ease: easings.expoOut }}
          className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 will-change-transform"
          style={{
            backgroundColor: `${feature.color}18`,
            color: feature.color,
          }}
        >
          <Icon className="w-5 h-5" />
        </motion.div>

        <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
          {feature.title}
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {feature.desc}
        </p>
      </div>
    </motion.article>
  );
};

export const FeatureCards: React.FC = () => {
  const { shouldReduceMotion, hasFinePointer, isMobile } =
    useLandingCapabilities();
  const tiltEnabled =
    LANDING_MOTION_CONFIG.effects.featureCards3DTilt &&
    hasFinePointer &&
    !isMobile &&
    !shouldReduceMotion;

  return (
    <section
      id="tinh-nang"
      className="py-16 sm:py-24 bg-white/65 dark:bg-slate-900/45 border-y border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs sm:text-sm font-semibold text-[#2F6BFF] dark:text-blue-400">
            Tính năng đầy đủ
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
            Mọi công cụ cần thiết cho dinh dưỡng và tập luyện tại Việt Nam
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feature, index) => (
            <TiltFeatureCard
              key={feature.title}
              feature={feature}
              index={index}
              tiltEnabled={tiltEnabled}
              shouldReduceMotion={shouldReduceMotion}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
