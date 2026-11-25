import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  MessageSquare,
  RefreshCw,
  Save,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  fetchAdminFeedback,
  replyAdminFeedback,
  updateAdminFeedback,
} from '../../services/adminApi';
import { AdminFeedbackRecord, AdminFeedbackStatus } from '../../types/nutrition';

interface AdminFeedbackTabProps {
  user: User;
}

const STATUS_LABELS: Record<AdminFeedbackStatus, string> = {
  new: 'Mới',
  in_progress: 'Đang xử lý',
  done: 'Hoàn tất',
};

const CATEGORY_LABELS: Record<AdminFeedbackRecord['category'], string> = {
  bug: 'Báo lỗi',
  feature: 'Đề xuất tính năng',
  food_data: 'Số liệu món ăn',
  other: 'Khác',
};

export const AdminFeedbackTab: React.FC<AdminFeedbackTabProps> = ({ user }) => {
  const [items, setItems] = useState<AdminFeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState<AdminFeedbackRecord | null>(null);
  const [editStatus, setEditStatus] = useState<AdminFeedbackStatus>('new');
  const [editAssignee, setEditAssignee] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [replyTarget, setReplyTarget] = useState<AdminFeedbackRecord | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [replySending, setReplySending] = useState(false);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminFeedback(user, {
        status: statusFilter,
        category: categoryFilter,
        search: search.trim() || undefined,
      });
      setItems(res.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải danh sách góp ý.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter, categoryFilter, search]);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const openEditor = (item: AdminFeedbackRecord) => {
    setSelected(item);
    setEditStatus(item.status || 'new');
    setEditAssignee(item.assigneeEmail || '');
    setEditNotes(item.internalNotes || '');
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const res = await updateAdminFeedback(user, selected.id, {
        status: editStatus,
        assigneeEmail: editAssignee.trim(),
        internalNotes: editNotes.trim(),
      });
      setItems((prev) =>
        prev.map((x) => (x.id === res.item.id ? res.item : x))
      );
      setSelected(res.item);
      setNotice('Đã cập nhật trạng thái & ghi chú xử lý góp ý.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu thay đổi góp ý.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !replyBody.trim()) return;
    setReplySending(true);
    setError('');
    try {
      const res = await replyAdminFeedback(user, replyTarget.id, replyBody.trim());
      setItems((prev) =>
        prev.map((x) => (x.id === res.item.id ? res.item : x))
      );
      if (selected?.id === res.item.id) {
        setSelected(res.item);
        setEditStatus(res.item.status);
      }
      setReplyTarget(null);
      setReplyBody('');
      setNotice(
        res.emailResult.mode === 'resend'
          ? `Đã gửi email phản hồi tới ${res.item.contactEmail}.`
          : `Đã lưu email phản hồi vào hộp thư đi (${res.emailResult.mode}) cho ${res.item.contactEmail}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể gửi email phản hồi.'
      );
    } finally {
      setReplySending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Hộp thư góp ý & Báo lỗi
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Phân loại, giao người xử lý, ghi chú nội bộ và trả lời qua email liên hệ
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFeedback()}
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
          <button type="button" onClick={() => setNotice('')} className="text-xs underline">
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

      {/* Filter bar */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tiêu đề, nội dung hoặc email..."
            className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 pl-9 pr-3 text-xs text-[#14213D] dark:text-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Lọc trạng thái góp ý"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold text-[#14213D] dark:text-white"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="new">Mới</option>
          <option value="in_progress">Đang xử lý</option>
          <option value="done">Hoàn tất</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Lọc phân loại góp ý"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold text-[#14213D] dark:text-white"
        >
          <option value="all">Mọi phân loại</option>
          <option value="bug">Báo lỗi</option>
          <option value="feature">Đề xuất tính năng</option>
          <option value="food_data">Số liệu món ăn</option>
          <option value="other">Khác</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-[#14213D] dark:text-white">
              Chưa có góp ý nào khớp bộ lọc
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Khi người dùng gửi góp ý từ mục Cá nhân hoặc Báo lỗi, nội dung sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 font-semibold">Thời gian</th>
                  <th className="py-2.5 px-3 font-semibold">Loại</th>
                  <th className="py-2.5 px-3 font-semibold">Tiêu đề & Nội dung</th>
                  <th className="py-2.5 px-3 font-semibold">Liên hệ</th>
                  <th className="py-2.5 px-3 font-semibold">Trạng thái</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-slate-500">
                      {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-[#14213D] dark:text-slate-200">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </td>
                    <td className="py-2.5 px-3 max-w-sm">
                      <div className="font-semibold text-[#14213D] dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 line-clamp-1">
                        {item.message}
                      </div>
                      {item.assigneeEmail && (
                        <div className="text-[11px] text-[#2F6BFF] mt-0.5">
                          Phụ trách: {item.assigneeEmail}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {item.contactEmail || 'Không để lại email'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          item.status === 'done'
                            ? 'text-[#16A34A]'
                            : item.status === 'in_progress'
                            ? 'text-[#D97706]'
                            : 'text-[#2F6BFF]'
                        }`}
                      >
                        {STATUS_LABELS[item.status || 'new']}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEditor(item)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Xử lý
                      </button>
                      {item.contactEmail && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTarget(item);
                            setReplyBody(
                              `Chào bạn,\n\nCảm ơn bạn đã góp ý về "${item.title}". Đội ngũ Bếp Macro xin phản hồi:\n\n`
                            );
                          }}
                          className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg bg-[#2F6BFF] text-white font-semibold hover:bg-[#2459d8]"
                        >
                          <Mail className="w-3 h-3" />
                          Trả lời
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline / Modal Process Panel */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-xl w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#2F6BFF]">
                  {CATEGORY_LABELS[selected.category]} · {selected.id}
                </div>
                <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white mt-0.5">
                  {selected.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Đóng"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {selected.message}
            </div>

            {selected.diagnostics && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Route: {selected.diagnostics.route || '-'} · Màn hình:{' '}
                {selected.diagnostics.viewport || '-'} · Chế độ:{' '}
                {selected.diagnostics.appMode || '-'}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveMeta(e)} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Trạng thái xử lý
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as AdminFeedbackStatus)
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
                  >
                    <option value="new">Mới</option>
                    <option value="in_progress">Đang xử lý</option>
                    <option value="done">Hoàn tất</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Người phụ trách (Email)
                  </label>
                  <input
                    type="email"
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    placeholder="vanquyen607@gmail.com"
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Ghi chú nội bộ (chỉ admin/editor xem)
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Ghi lại nguyên nhân, bản vá hoặc bước tiếp theo..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 p-3 text-xs"
                />
              </div>

              {selected.repliedAt && (
                <div className="text-[11px] text-[#16A34A]">
                  Đã gửi phản hồi email lúc{' '}
                  {new Date(selected.repliedAt).toLocaleString('vi-VN')}
                  {selected.replySummary ? `: "${selected.replySummary}"` : ''}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {selected.contactEmail && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTarget(selected);
                      setReplyBody(
                        `Chào bạn,\n\nCảm ơn bạn đã góp ý về "${selected.title}". Đội ngũ Bếp Macro xin phản hồi:\n\n`
                      );
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#2F6BFF] text-[#2F6BFF] px-3.5 text-xs font-semibold hover:bg-[#2F6BFF]/10"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Trả lời qua Email
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 text-xs font-semibold disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Đang lưu...' : 'Lưu cập nhật'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reply Email Modal */}
      {replyTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSendReply(e)}
            className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
                  Trả lời góp ý qua Email
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Người nhận: <strong>{replyTarget.contactEmail}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={6}
              required
              minLength={5}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Nhập nội dung phản hồi gửi cho người dùng..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 p-3 text-xs text-[#14213D] dark:text-white"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={replySending}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#2F6BFF] text-white px-4 text-xs font-semibold hover:bg-[#2459d8] disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {replySending ? 'Đang gửi...' : 'Gửi email & đánh dấu Hoàn tất'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
