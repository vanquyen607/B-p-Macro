import React, { useMemo, useState } from 'react';
import {
  Award,
  Camera,
  Dumbbell,
  Flame,
  Lock,
  Plus,
  Ruler,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  INTENSITY_LABELS,
  VIETNAMESE_WEEKDAY_SHORT,
} from '../data/vietnameseFoods';
import {
  BodyProgressEntry,
  DailyLog,
  UserProfile,
} from '../types/nutrition';
import {
  formatShortViDate,
  getPastDateKeys,
  getWeekDateKeys,
  getWeekStartKey,
} from '../utils/nutrition';
import { compressImageFile } from '../utils/imageUtils';
import { loadLocalPhotoCache } from '../services/dataSync';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface ProgressViewProps {
  profile: UserProfile;
  logsByDate: Record<string, DailyLog>;
  bodyProgress: BodyProgressEntry[];
  streakCount: number;
  todayKey: string;
  onSaveWeight: (weightKg: number, dateKey?: string) => void;
  onSaveBodyProgress: (
    entry: Omit<BodyProgressEntry, 'uid' | 'id' | 'isPrivate'>,
    photoBlob?: Blob,
    photoDataUrl?: string
  ) => Promise<void>;
  onDeleteBodyProgress: (entry: BodyProgressEntry) => Promise<void>;
  onGrantBodyPhotoConsent: (acceptedAtIso: string) => Promise<void> | void;
}

const MEASUREMENT_SERIES = [
  { key: 'weightKg', label: 'Cân nặng (kg)', color: '#14213D' },
  { key: 'waistCm', label: 'Eo (cm)', color: '#FF4D3D' },
  { key: 'bellyCm', label: 'Bụng (cm)', color: '#FFA400' },
  { key: 'chestCm', label: 'Ngực (cm)', color: '#2F6BFF' },
  { key: 'hipsCm', label: 'Mông (cm)', color: '#19B37A' },
  { key: 'armCm', label: 'Tay (cm)', color: '#8B5CF6' },
  { key: 'thighCm', label: 'Đùi (cm)', color: '#EC4899' },
] as const;

export const ProgressView: React.FC<ProgressViewProps> = ({
  profile,
  logsByDate,
  bodyProgress,
  streakCount,
  todayKey,
  onSaveWeight,
  onSaveBodyProgress,
  onDeleteBodyProgress,
  onGrantBodyPhotoConsent,
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'body'>('overview');
  const [weightInput, setWeightInput] = useState(
    String(logsByDate[todayKey]?.weightKg ?? profile.weightKg)
  );

  // Body progress form state
  const [bpDate, setBpDate] = useState(todayKey);
  const [bpWeight, setBpWeight] = useState(String(profile.weightKg));
  const [bpWaist, setBpWaist] = useState('');
  const [bpChest, setBpChest] = useState('');
  const [bpBelly, setBpBelly] = useState('');
  const [bpHips, setBpHips] = useState('');
  const [bpArm, setBpArm] = useState('');
  const [bpThigh, setBpThigh] = useState('');
  const [bpNote, setBpNote] = useState('');
  const [bpPhotoBlob, setBpPhotoBlob] = useState<Blob | undefined>(undefined);
  const [bpPhotoPreview, setBpPhotoPreview] = useState<string>('');
  const [bpPhotoError, setBpPhotoError] = useState<string>('');
  const [photoConsentOpen, setPhotoConsentOpen] = useState(false);
  const [bpSaving, setBpSaving] = useState(false);
  const photoInputRef = React.useRef<HTMLInputElement | null>(null);

  // Selected measurement lines on chart
  const [visibleLines, setVisibleLines] = useState<string[]>([
    'weightKg',
    'waistCm',
    'bellyCm',
    'chestCm',
  ]);

  const localPhotoMap = useMemo(() => loadLocalPhotoCache(), [bodyProgress]);

  const resolvePhotoUrl = (entry: BodyProgressEntry): string => {
    return entry.photoUrl || localPhotoMap[entry.id] || '';
  };

  const past14Keys = useMemo(() => getPastDateKeys(14), []);
  const past7Keys = useMemo(() => getPastDateKeys(7), []);
  const currentWeekKeys = useMemo(
    () => getWeekDateKeys(getWeekStartKey()),
    []
  );

  const calorie7Data = useMemo(() => {
    return past7Keys.map((key) => {
      const log = logsByDate[key];
      const kcal = log ? log.meals.reduce((s, m) => s + m.calories, 0) : 0;
      const protein = log ? log.meals.reduce((s, m) => s + m.protein, 0) : 0;
      return {
        day: formatShortViDate(key),
        calo: kcal,
        dam: protein,
      };
    });
  }, [logsByDate, past7Keys]);

  const weightData = useMemo(() => {
    const points: { day: string; weight: number }[] = [];
    for (const key of past14Keys) {
      const w = logsByDate[key]?.weightKg;
      if (typeof w === 'number' && w > 0) {
        points.push({ day: formatShortViDate(key), weight: w });
      }
    }
    if (points.length === 0) {
      points.push({ day: formatShortViDate(todayKey), weight: profile.weightKg });
    }
    return points;
  }, [logsByDate, past14Keys, profile.weightKg, todayKey]);

  const sortedBodyEntries = useMemo(
    () => [...bodyProgress].sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
    [bodyProgress]
  );

  const entriesWithPhotos = useMemo(
    () =>
      sortedBodyEntries.filter((e) => Boolean(resolvePhotoUrl(e))),
    [sortedBodyEntries, localPhotoMap]
  );

  const measurementChartData = useMemo(() => {
    return sortedBodyEntries.map((e) => ({
      day: formatShortViDate(e.dateKey),
      weightKg: e.weightKg,
      waistCm: e.waistCm,
      bellyCm: e.bellyCm,
      chestCm: e.chestCm,
      hipsCm: e.hipsCm,
      armCm: e.armCm,
      thighCm: e.thighCm,
    }));
  }, [sortedBodyEntries]);

  const weeklyWorkoutSummary = useMemo(() => {
    let totalMinutes = 0;
    let totalBurned = 0;
    let totalSessions = 0;
    const days = currentWeekKeys.map((key, idx) => {
      const ws = logsByDate[key]?.workouts || [];
      const mins = ws.reduce((s, w) => s + w.durationMin, 0);
      const burn = ws.reduce((s, w) => s + w.caloriesBurned, 0);
      totalMinutes += mins;
      totalBurned += burn;
      totalSessions += ws.length;
      return {
        dateKey: key,
        shortDay: VIETNAMESE_WEEKDAY_SHORT[idx],
        workouts: ws,
        mins,
        burn,
      };
    });
    return { totalMinutes, totalBurned, totalSessions, days };
  }, [currentWeekKeys, logsByDate]);

  const avg7 = useMemo(() => {
    const active = calorie7Data.filter((d) => d.calo > 0);
    if (active.length === 0) return { kcal: 0, protein: 0 };
    const totalKcal = active.reduce((s, d) => s + d.calo, 0);
    const totalPro = active.reduce((s, d) => s + d.dam, 0);
    return {
      kcal: Math.round(totalKcal / active.length),
      protein: Math.round(totalPro / active.length),
    };
  }, [calorie7Data]);

  const weightDelta =
    weightData.length >= 2
      ? Number(
          (weightData[weightData.length - 1].weight - weightData[0].weight).toFixed(1)
        )
      : 0;

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(weightInput);
    if (Number.isFinite(val) && val >= 25 && val <= 300) {
      onSaveWeight(Number(val.toFixed(1)), todayKey);
    }
  };

  const ALLOWED_BODY_PHOTO_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);
  const MAX_BODY_PHOTO_BYTES = 2 * 1024 * 1024;

  const handleTriggerPhotoPicker = () => {
    setBpPhotoError('');
    if (!profile.bodyPhotoConsentAt) {
      setPhotoConsentOpen(true);
      return;
    }
    photoInputRef.current?.click();
  };

  const handleConfirmBodyPhotoConsent = async () => {
    await onGrantBodyPhotoConsent(new Date().toISOString());
    setPhotoConsentOpen(false);
    setTimeout(() => {
      photoInputRef.current?.click();
    }, 50);
  };

  const handleSelectBodyPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBpPhotoError('');

    if (!ALLOWED_BODY_PHOTO_MIMES.has(file.type.toLowerCase())) {
      setBpPhotoError(
        'Chỉ hỗ trợ ảnh định dạng JPEG, PNG hoặc WebP (tối đa 2 MB).'
      );
      return;
    }

    try {
      const compressed = await compressImageFile(file, 900, 0.8);
      if (compressed.blob.size > MAX_BODY_PHOTO_BYTES) {
        setBpPhotoError(
          'Ảnh sau khi nén vẫn vượt quá 2 MB. Vui lòng chọn ảnh nhẹ hơn.'
        );
        return;
      }
      setBpPhotoBlob(compressed.blob);
      setBpPhotoPreview(compressed.dataUrl);
    } catch {
      setBpPhotoError('Không thể đọc ảnh này. Vui lòng thử lại với ảnh khác.');
    }
  };

  const handleBodyProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBpSaving(true);
    try {
      const parseNum = (s: string) => {
        const n = parseFloat(s);
        return Number.isFinite(n) && n > 0 ? n : undefined;
      };
      await onSaveBodyProgress(
        {
          dateKey: bpDate,
          weightKg: parseNum(bpWeight),
          waistCm: parseNum(bpWaist),
          chestCm: parseNum(bpChest),
          bellyCm: parseNum(bpBelly),
          hipsCm: parseNum(bpHips),
          armCm: parseNum(bpArm),
          thighCm: parseNum(bpThigh),
          note: bpNote.trim() || undefined,
        },
        bpPhotoBlob,
        bpPhotoPreview || undefined
      );
      setBpWaist('');
      setBpChest('');
      setBpBelly('');
      setBpHips('');
      setBpArm('');
      setBpThigh('');
      setBpNote('');
      setBpPhotoBlob(undefined);
      setBpPhotoPreview('');
    } finally {
      setBpSaving(false);
    }
  };

  const toggleLine = (key: string) => {
    setVisibleLines((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
            Tiến độ & Cơ thể
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Theo dõi calo, lịch tập tuần, số đo các vòng và ảnh so sánh Trước / Sau riêng tư
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setSubTab('overview')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'overview'
                ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Calo & Tập luyện
          </button>
          <button
            type="button"
            onClick={() => setSubTab('body')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'body'
                ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Số đo & Ảnh cơ thể ({bodyProgress.length})
          </button>
        </div>
      </div>

      {subTab === 'overview' && (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Chuỗi ghi chép</span>
                <Award className="w-4 h-4 text-[#FF4D3D]" />
              </div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white mt-1">
                {streakCount} ngày
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>TB Calo 7 ngày</span>
                <Flame className="w-4 h-4 text-[#FFA400]" />
              </div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white mt-1">
                {avg7.kcal} kcal
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Tập luyện tuần này</span>
                <Dumbbell className="w-4 h-4 text-[#2F6BFF]" />
              </div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#2F6BFF] mt-1">
                {weeklyWorkoutSummary.totalMinutes} phút
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Thay đổi cân nặng</span>
                {weightDelta <= 0 ? (
                  <TrendingDown className="w-4 h-4 text-[#19B37A]" />
                ) : (
                  <TrendingUp className="w-4 h-4 text-[#2F6BFF]" />
                )}
              </div>
              <div className="font-display text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white mt-1">
                {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
              </div>
            </div>
          </div>

          {/* Weekly Workout Schedule */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Lịch tập luyện tuần này (T2 – CN)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {weeklyWorkoutSummary.totalSessions} buổi tập · Tổng tiêu hao{' '}
                  {weeklyWorkoutSummary.totalBurned} kcal
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {weeklyWorkoutSummary.days.map((d) => {
                const isToday = d.dateKey === todayKey;
                return (
                  <div
                    key={d.dateKey}
                    className={`rounded-xl border p-3 ${
                      isToday
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/8'
                        : 'border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/70 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#14213D] dark:text-white">
                        {d.shortDay}
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        {formatShortViDate(d.dateKey)}
                      </span>
                    </div>
                    {d.workouts.length === 0 ? (
                      <div className="mt-3 text-[11px] text-slate-400">
                        Nghỉ phục hồi
                      </div>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {d.workouts.map((w) => (
                          <div
                            key={w.id}
                            className="text-[11px] leading-tight text-[#14213D] dark:text-slate-200"
                          >
                            <div className="font-semibold truncate">{w.name}</div>
                            <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                              {w.durationMin}p · {INTENSITY_LABELS[w.intensity]} · -
                              {w.caloriesBurned} kcal
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Calo nạp 7 ngày so với mục tiêu
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Đường nét đứt đỏ cam là ngưỡng {profile.targetCalories} kcal/ngày
              </p>

              <div
                className="h-64 w-full mt-4"
                role="img"
                aria-label="Biểu đồ cột calo 7 ngày so với đường mục tiêu"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={calorie7Data}
                    margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(148,163,184,0.2)"
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [`${value ?? 0} kcal`, 'Calo đã nạp']}
                      contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                    />
                    <ReferenceLine
                      y={profile.targetCalories}
                      stroke="#FF4D3D"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                    />
                    <Bar
                      dataKey="calo"
                      fill="#2F6BFF"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                    Biểu đồ cân nặng (14 ngày)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Nên cân vào buổi sáng khi bụng đói để theo dõi chuẩn xác nhất
                  </p>
                </div>
                <form onSubmit={handleWeightSubmit} className="flex items-center gap-2">
                  <div className="relative w-24">
                    <input
                      type="number"
                      step="0.1"
                      min={25}
                      max={300}
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      aria-label="Nhập cân nặng hôm nay"
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 pr-7 font-display text-lg font-bold tabular-nums text-[#14213D] dark:text-white"
                    />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                      kg
                    </span>
                  </div>
                  <button
                    type="submit"
                    className="min-h-[40px] px-3 rounded-xl bg-[#19B37A] text-white text-xs font-semibold hover:opacity-90"
                  >
                    Ghi
                  </button>
                </form>
              </div>

              <div
                className="h-64 w-full mt-4"
                role="img"
                aria-label="Biểu đồ diễn biến cân nặng 14 ngày"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={weightData}
                    margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#19B37A" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#19B37A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(148,163,184,0.2)"
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={['dataMin - 2', 'dataMax + 2']}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [`${value ?? 0} kg`, 'Cân nặng']}
                      contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="weight"
                      stroke="#19B37A"
                      strokeWidth={2.5}
                      fill="url(#weightGrad)"
                      dot={{ r: 4, fill: '#19B37A' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* 7-Day Log History Table */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Scale className="w-5 h-5 text-[#2F6BFF]" />
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Tổng hợp nhật ký 7 ngày
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4">Ngày</th>
                    <th className="py-2.5 px-3 text-right">Số món</th>
                    <th className="py-2.5 px-3 text-right">Calo nạp</th>
                    <th className="py-2.5 px-3 text-right">Tập luyện</th>
                    <th className="py-2.5 px-3 text-right">Nước</th>
                    <th className="py-2.5 pl-3 text-right">Cân nặng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {[...past7Keys].reverse().map((key) => {
                    const log = logsByDate[key];
                    const kcal = log
                      ? log.meals.reduce((s, m) => s + m.calories, 0)
                      : 0;
                    const burn = log?.workouts
                      ? log.workouts.reduce((s, w) => s + w.caloriesBurned, 0)
                      : 0;
                    return (
                      <tr key={key}>
                        <td className="py-3 pr-4 font-semibold text-[#14213D] dark:text-white">
                          {formatShortViDate(key)}
                          {key === todayKey && (
                            <span className="ml-2 text-xs font-normal text-[#FF4D3D]">
                              Hôm nay
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-600 dark:text-slate-300">
                          {log?.meals.length || 0}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#FF4D3D]">
                          {kcal} kcal
                        </td>
                        <td className="py-3 px-3 text-right text-[#2F6BFF]">
                          {burn > 0 ? `-${burn} kcal` : '—'}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-600 dark:text-slate-300">
                          {log?.waterMl || 0} ml
                        </td>
                        <td className="py-3 pl-3 text-right text-slate-600 dark:text-slate-300">
                          {log?.weightKg ? `${log.weightKg} kg` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* SUBTAB 2: BODY PROGRESS (MEASUREMENTS + PRIVATE PHOTOS + BEFORE/AFTER SLIDER) */}
      {subTab === 'body' && (
        <div className="space-y-6">
          {/* Before / After Slider */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  So sánh Trước / Sau
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kéo thanh trượt để đối chiếu thay đổi hình thể giữa 2 mốc thời gian
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#19B37A]">
                <Lock className="w-3.5 h-3.5" />
                Riêng tư mặc định
              </span>
            </div>

            <BeforeAfterSlider
              entriesWithPhotos={entriesWithPhotos}
              resolvePhotoUrl={resolvePhotoUrl}
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Add Body Measurements + Private Photo Form */}
            <form
              onSubmit={(e) => void handleBodyProgressSubmit(e)}
              className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Ruler className="w-5 h-5 text-[#2F6BFF]" />
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Ghi số đo & Ảnh tiến độ
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Ngày ghi
                  </label>
                  <input
                    type="date"
                    required
                    value={bpDate}
                    onChange={(e) => setBpDate(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Cân nặng (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={20}
                    max={350}
                    value={bpWeight}
                    onChange={(e) => setBpWeight(e.target.value)}
                    placeholder="68.5"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  { label: 'Vòng eo (cm)', val: bpWaist, set: setBpWaist, ph: '76' },
                  { label: 'Bụng (cm)', val: bpBelly, set: setBpBelly, ph: '82' },
                  { label: 'Ngực (cm)', val: bpChest, set: setBpChest, ph: '96' },
                  { label: 'Mông (cm)', val: bpHips, set: setBpHips, ph: '95' },
                  { label: 'Tay (cm)', val: bpArm, set: setBpArm, ph: '34' },
                  { label: 'Đùi (cm)', val: bpThigh, set: setBpThigh, ph: '55' },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={10}
                      max={250}
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      placeholder={f.ph}
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-sm font-bold tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Ảnh cơ thể riêng tư (JPEG, PNG, WebP · tối đa 2 MB · tùy chọn)
                </label>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleSelectBodyPhoto(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleTriggerPhotoPicker}
                  className="min-h-[44px] w-full cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700"
                >
                  <Camera className="w-4 h-4 text-[#FF4D3D]" />
                  {bpPhotoPreview ? 'Đổi ảnh tiến độ khác' : 'Chụp hoặc chọn ảnh tiến độ'}
                </button>
                {bpPhotoError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    {bpPhotoError}
                  </p>
                )}
                {bpPhotoPreview && (
                  <div className="mt-2 relative w-32 h-32 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                    <img
                      src={bpPhotoPreview}
                      alt="Xem trước ảnh tiến độ"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              <input
                type="text"
                maxLength={200}
                value={bpNote}
                onChange={(e) => setBpNote(e.target.value)}
                placeholder="Ghi chú (vd: sáng khi đói, tuần 4 cắt mỡ)..."
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
              />

              <button
                type="submit"
                disabled={bpSaving}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#e84233] disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {bpSaving ? 'Đang lưu...' : 'Lưu số đo & ảnh tiến độ'}
              </button>
            </form>

            {/* Right: Circumference Multi-Line Chart + Photo Timeline */}
            <div className="lg:col-span-7 space-y-5">
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Biểu đồ số đo & Cân nặng theo thời gian
                </h2>

                <div className="flex flex-wrap gap-1.5">
                  {MEASUREMENT_SERIES.map((s) => {
                    const active = visibleLines.includes(s.key);
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => toggleLine(s.key)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                          active
                            ? 'text-white border-transparent'
                            : 'bg-[#F3F5F9] dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                        style={active ? { backgroundColor: s.color } : undefined}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>

                {measurementChartData.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">
                    Chưa có bản ghi số đo nào. Hãy nhập số đo đầu tiên bên cạnh để bắt đầu vẽ biểu đồ.
                  </p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={measurementChartData}
                        margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="rgba(148,163,184,0.2)"
                        />
                        <XAxis
                          dataKey="day"
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        {MEASUREMENT_SERIES.filter((s) =>
                          visibleLines.includes(s.key)
                        ).map((s) => (
                          <Line
                            key={s.key}
                            type="monotone"
                            dataKey={s.key}
                            name={s.label}
                            stroke={s.color}
                            strokeWidth={2.2}
                            dot={{ r: 3.5 }}
                            connectNulls
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              {/* Milestone Gallery & Measurements Table */}
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Lịch sử mốc cơ thể ({sortedBodyEntries.length})
                </h2>

                {sortedBodyEntries.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Chưa có mốc cơ thể nào được lưu.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[...sortedBodyEntries].reverse().map((entry) => {
                      const img = resolvePhotoUrl(entry);
                      return (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex gap-3 items-start"
                        >
                          {img && (
                            <img
                              src={img}
                              alt={`Tiến độ ${entry.dateKey}`}
                              className="w-16 h-20 rounded-lg object-cover shrink-0 bg-slate-100"
                            />
                          )}
                          <div className="flex-1 min-w-0 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#14213D] dark:text-white tabular-nums">
                                {formatShortViDate(entry.dateKey)}
                              </span>
                              <button
                                type="button"
                                onClick={() => void onDeleteBodyProgress(entry)}
                                aria-label="Xóa mốc cơ thể"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-slate-600 dark:text-slate-300 tabular-nums">
                              {[
                                entry.weightKg && `${entry.weightKg}kg`,
                                entry.waistCm && `Eo ${entry.waistCm}`,
                                entry.bellyCm && `Bụng ${entry.bellyCm}`,
                                entry.chestCm && `Ngực ${entry.chestCm}`,
                                entry.hipsCm && `Mông ${entry.hipsCm}`,
                                entry.armCm && `Tay ${entry.armCm}`,
                                entry.thighCm && `Đùi ${entry.thighCm}`,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                            {entry.note && (
                              <div className="text-[11px] text-slate-400 truncate">
                                {entry.note}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* First-Time Explicit Consent Modal for Private Body Progress Photos */}
      {photoConsentOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="body-photo-consent-title"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#19B37A]/15 flex items-center justify-center text-[#19B37A] shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <h3
                id="body-photo-consent-title"
                className="font-display text-2xl font-bold text-[#14213D] dark:text-white"
              >
                Đồng ý tải lên ảnh cơ thể riêng tư
              </h3>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
              <p>
                Ảnh tiến độ hình thể là dữ liệu nhạy cảm. Trước khi bạn tải ảnh đầu tiên, Bếp Macro cam kết:
              </p>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  Ảnh chỉ dùng để bạn tự so sánh Trước / Sau trong mục Tiến độ và được khóa riêng tư theo tài khoản của bạn.
                </li>
                <li>
                  Ảnh cơ thể <strong>không được công khai</strong> và{' '}
                  <strong>không bao giờ gửi sang Gemini AI</strong>.
                </li>
                <li>
                  Hỗ trợ ảnh JPEG, PNG, WebP tối đa 2 MB. Bạn có thể xóa từng ảnh hoặc xóa toàn bộ dữ liệu bất kỳ lúc nào.
                </li>
              </ul>
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPhotoConsentOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Để sau
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmBodyPhotoConsent()}
                className="flex-1 min-h-[44px] rounded-xl bg-[#19B37A] text-white text-xs font-bold hover:opacity-90"
              >
                Tôi đồng ý tải ảnh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
