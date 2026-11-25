import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Flag,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  fetchAdminFoodReports,
  updateAdminFoodReportStatus,
} from '../../services/adminApi';
import { FoodReportRecord, FoodReportStatus } from '../../types/nutrition';

interface AdminFoodReportsTabProps {
  user: User;
  onQuickEditFood: (foodId: string, reportId: string) => void;
}

const REPORT_STATUS_LABELS: Record<FoodReportStatus, string> = {
  open: 'Chờ duyệt',
  resolved: 'Đã sửa',
  rejected: 'Bác bỏ',
};

export const AdminFoodReportsTab: React.FC<AdminFoodReportsTabProps> = ({
  user,
  onQuickEditFood,
}) => {
  const [items, setItems] = useState<FoodReportRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | FoodReportStatus>('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<string>('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminFoodReports(user, statusFilter);
      setItems(res.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải hàng đợi báo cáo số liệu sai.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleSetStatus = async (
    id: string,
    status: FoodReportStatus,
    resolutionNote: string
  ) => {
    setBusyId(id);
    setError('');
    try {
      const res = await updateAdminFoodReportStatus(user, id, {
        status,
        resolutionNote,
      });
      setItems((prev) =>
        statusFilter === 'all'
          ? prev.map((r) => (r.id === res.item.id ? res.item : r))
          : prev.filter((r) => r.id !== res.item.id)
      );
      setNotice(
        status === 'resolved'
          ? 'Đã đánh dấu báo cáo là Đã sửa.'
          : 'Đã bác bỏ báo cáo.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể cập nhật báo cáo.'
      );
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Hàng đợi &ldquo;Báo số liệu sai&rdquo;
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kiểm tra báo cáo từ người dùng, bấm &ldquo;Sửa món ngay&rdquo; để chỉnh nhanh trong kho món ăn và tự động đóng báo cáo
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadReports()}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
        {(
          [
            { id: 'open', label: 'Chờ duyệt' },
            { id: 'resolved', label: 'Đã sửa' },
            { id: 'rejected', label: 'Bác bỏ' },
            { id: 'all', label: 'Tất cả' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[34px] px-3 rounded-md text-xs font-semibold transition-colors ${
              statusFilter === tab.id
                ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <Flag className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-semibold text-[#14213D] dark:text-white">
            Không có báo cáo nào trong mục này
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Khi người dùng bấm &ldquo;Báo số liệu sai&rdquo; trong chi tiết món ăn, yêu cầu sẽ hiển thị ở đây.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((rep) => (
            <div
              key={rep.id}
              className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-[#14213D] dark:text-white text-sm">
                    {rep.foodName}
                  </span>
                  <span className="text-slate-400 font-mono">({rep.foodId})</span>
                  <span
                    className={`font-semibold ${
                      rep.status === 'resolved'
                        ? 'text-[#16A34A]'
                        : rep.status === 'rejected'
                        ? 'text-slate-500'
                        : 'text-[#D97706]'
                    }`}
                  >
                    · {REPORT_STATUS_LABELS[rep.status]}
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    · {new Date(rep.createdAt).toLocaleString('vi-VN')}
                  </span>
                </div>

                <div className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
                  Số liệu lúc báo cáo: {rep.currentSnapshot.servingLabel} ({rep.currentSnapshot.servingGrams}g) —{' '}
                  <strong>{rep.currentSnapshot.calories} kcal</strong> · {rep.currentSnapshot.protein}P · {rep.currentSnapshot.carbs}C · {rep.currentSnapshot.fat}F
                </div>

                <div className="text-xs text-[#14213D] dark:text-slate-200">
                  <span className="font-semibold text-[#FF4D3D]">Lý do: </span>
                  {rep.reason}
                </div>

                {rep.suggestedCorrection && (
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-[#2F6BFF]">Đề xuất sửa: </span>
                    {rep.suggestedCorrection}
                  </div>
                )}

                <div className="text-[11px] text-slate-500">
                  Người gửi: {rep.reporterType === 'account' ? rep.reporterEmail || 'Tài khoản' : 'Người dùng thử'}
                  {rep.resolutionNote ? ` · Ghi chú xử lý: ${rep.resolutionNote}` : ''}
                </div>
              </div>

              {rep.status === 'open' && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onQuickEditFood(rep.foodId, rep.id)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#2F6BFF] text-white px-3.5 text-xs font-semibold hover:bg-[#2459d8] whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa món ngay
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() =>
                      void handleSetStatus(
                        rep.id,
                        'resolved',
                        'Đã kiểm tra và xác nhận xong.'
                      )
                    }
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 text-[#16A34A] px-3 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/30 disabled:opacity-50 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Đã xử lý
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={() =>
                      void handleSetStatus(
                        rep.id,
                        'rejected',
                        'Số liệu hiện tại đã đúng theo chuẩn tham chiếu.'
                      )
                    }
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 px-3 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Bác bỏ
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
