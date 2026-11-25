import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  downloadAdminMonthlyReportCsv,
  fetchAdminMonthlyReport,
  fetchAdminOverview,
} from '../../services/adminApi';
import { AdminMonthlyReport, AdminOverviewMetrics } from '../../types/nutrition';

interface AdminOverviewTabProps {
  user: User;
  onJumpTab: (tab: 'feedback' | 'reports') => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  user,
  onJumpTab,
}) => {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [data, setData] = useState<AdminOverviewMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [monthlyReport, setMonthlyReport] = useState<AdminMonthlyReport | null>(
    null
  );
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [showDailyBreakdown, setShowDailyBreakdown] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminOverview(user, days);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải số liệu tổng quan.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, days]);

  const loadMonthlyReport = useCallback(async () => {
    setMonthlyLoading(true);
    try {
      const res = await fetchAdminMonthlyReport(user, selectedMonth);
      setMonthlyReport(res.report);
    } catch {
      // ignore transient error
    } finally {
      setMonthlyLoading(false);
    }
  }, [user, selectedMonth]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    void loadMonthlyReport();
  }, [loadMonthlyReport]);

  const handleExportMonthlyCsv = async () => {
    setExportingCsv(true);
    try {
      await downloadAdminMonthlyReportCsv(user, selectedMonth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xuất báo cáo tháng.'
      );
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Tổng quan vận hành
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chỉ số tổng hợp ẩn danh · Không hiển thị ảnh tiến độ, số đo hoặc nhật ký chi tiết của người dùng
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                  days === d
                    ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {d} ngày
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : data ? (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Người dùng mới hôm nay</span>
                <UserPlus className="w-4 h-4 text-[#2F6BFF]" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white">
                {data.kpis.newUsersToday}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                Tổng tài khoản ghi nhận: {data.kpis.totalRegisteredUsers}
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Hoạt động hôm nay (DAU) / Tuần (WAU)</span>
                <Users className="w-4 h-4 text-[#19B37A]" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white">
                {data.kpis.dau}{' '}
                <span className="text-lg font-bold text-slate-400">
                  / {data.kpis.wau}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Phiên hoạt động duy nhất theo ngày / 7 ngày
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Tỉ lệ hoàn thành Onboarding</span>
                <CheckCircle2 className="w-4 h-4 text-[#19B37A]" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#19B37A]">
                {data.kpis.onboardingCompletionRate}%
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                {data.kpis.totalOnboardedUsers} / {data.kpis.totalRegisteredUsers} hồ sơ hoàn tất
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Bữa ăn đã ghi hôm nay</span>
                <Utensils className="w-4 h-4 text-[#FF4D3D]" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#FF4D3D]">
                {data.kpis.mealsLoggedToday}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                7 ngày gần nhất: {data.kpis.mealsLogged7d} bữa
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Lượt dùng AI hôm nay</span>
                <Bot className="w-4 h-4 text-[#FFA400]" />
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#FFA400]">
                {data.kpis.aiCallsToday}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Bao gồm nhận diện ảnh đĩa ăn & tra cứu món
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Hàng đợi cần xử lý</span>
                <Activity className="w-4 h-4 text-[#2F6BFF]" />
              </div>
              <div className="mt-2 flex items-baseline gap-4 tabular-nums">
                <button
                  type="button"
                  onClick={() => onJumpTab('reports')}
                  className="text-left hover:underline"
                >
                  <span className="font-display text-2xl font-extrabold text-[#FF4D3D]">
                    {data.kpis.openFoodReports}
                  </span>{' '}
                  <span className="text-xs text-slate-500">báo số liệu</span>
                </button>
                <button
                  type="button"
                  onClick={() => onJumpTab('feedback')}
                  className="text-left hover:underline"
                >
                  <span className="font-display text-2xl font-extrabold text-[#2F6BFF]">
                    {data.kpis.openFeedback}
                  </span>{' '}
                  <span className="text-xs text-slate-500">góp ý mở</span>
                </button>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Bấm để mở hàng đợi tương ứng
              </div>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white">
                    Người dùng hoạt động & Đăng ký mới ({days} ngày)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Xanh dương: Hoạt động ngày · Xanh lá: Đăng ký mới
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        borderColor: '#CBD5E1',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="activeUsers"
                      name="Hoạt động (DAU)"
                      stroke="#2F6BFF"
                      fill="#2F6BFF"
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="newUsers"
                      name="Người dùng mới"
                      stroke="#19B37A"
                      fill="#19B37A"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white">
                    Bữa ăn ghi nhận & Lượt AI ({days} ngày)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Đỏ cam: Bữa ăn đã ghi · Vàng: Lượt gọi Gemini AI
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        borderColor: '#CBD5E1',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="mealsLogged"
                      name="Bữa ăn đã ghi"
                      fill="#FF4D3D"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="aiCalls"
                      name="Lượt dùng AI"
                      fill="#FFA400"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Monthly Aggregate Report & CSV Export */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#2F6BFF]" />
                  Báo cáo tổng hợp hàng tháng &amp; Xuất CSV
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Số liệu ẩn danh theo tháng (Zero PII) phục vụ đánh giá tăng trưởng &amp; kiểm soát chi phí AI
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="Chọn tháng báo cáo"
                  className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold tabular-nums text-[#14213D] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleExportMonthlyCsv()}
                  disabled={exportingCsv || monthlyLoading}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-3.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingCsv ? 'Đang xuất...' : 'Xuất báo cáo tháng (CSV)'}
                </button>
              </div>
            </div>

            {monthlyLoading && !monthlyReport ? (
              <div className="h-24 rounded-lg bg-[#F3F5F9] dark:bg-slate-800 animate-pulse" />
            ) : monthlyReport ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">Ngày có hoạt động</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums">
                      {monthlyReport.summary.daysWithActivity}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">Người dùng mới</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#19B37A]">
                      {monthlyReport.summary.totalNewUsers}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">DAU TB / Đỉnh</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#2F6BFF]">
                      {monthlyReport.summary.avgDau} / {monthlyReport.summary.peakDau}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">Bữa ăn đã ghi</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#FF4D3D]">
                      {monthlyReport.summary.totalMealsLogged}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">Lượt gọi AI</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums text-[#FFA400]">
                      {monthlyReport.summary.totalAiCalls}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">Góp ý nhận mới</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums">
                      {monthlyReport.summary.feedbackCreated}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F3F5F9] dark:bg-slate-800/70 p-3">
                    <div className="text-[11px] text-slate-500">Báo số liệu sai</div>
                    <div className="mt-1 font-display text-xl font-bold tabular-nums">
                      {monthlyReport.summary.foodReportsCreated}
                    </div>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowDailyBreakdown((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6BFF] hover:underline"
                  >
                    {showDailyBreakdown ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Thu gọn chi tiết từng ngày ({monthlyReport.days.length} ngày)
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Xem chi tiết từng ngày tháng {monthlyReport.month}
                      </>
                    )}
                  </button>

                  {showDailyBreakdown && (
                    <div className="mt-3 overflow-x-auto max-h-72 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs tabular-nums">
                        <thead className="sticky top-0 bg-[#F3F5F9] dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Ngày</th>
                            <th className="px-3 py-2 font-semibold">Đăng ký mới</th>
                            <th className="px-3 py-2 font-semibold">Hoạt động (DAU)</th>
                            <th className="px-3 py-2 font-semibold">Bữa ăn ghi</th>
                            <th className="px-3 py-2 font-semibold">Lượt AI</th>
                            <th className="px-3 py-2 font-semibold">Xong Onboarding</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {monthlyReport.days.map((d) => (
                            <tr key={d.dateKey}>
                              <td className="px-3 py-1.5 font-medium">{d.dateKey}</td>
                              <td className="px-3 py-1.5">{d.newUsers}</td>
                              <td className="px-3 py-1.5">{d.activeUsers}</td>
                              <td className="px-3 py-1.5">{d.mealsLogged}</td>
                              <td className="px-3 py-1.5">{d.aiCalls}</td>
                              <td className="px-3 py-1.5">{d.onboardingCompleted}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
};
