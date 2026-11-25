import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import {
  fetchAdminUsers,
  processAdminUserDeletion,
  sendAdminUserPasswordReset,
  toggleAdminUserLock,
} from '../../services/adminApi';
import { AdminUserSummary } from '../../types/nutrition';

interface AdminUsersTabProps {
  user: User;
  role: 'admin' | 'editor';
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({ user, role }) => {
  const [items, setItems] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [busyUid, setBusyUid] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminUserSummary | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminUsers(user, {
        search: search.trim() || undefined,
        status: statusFilter,
      });
      setItems(res.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách tài khoản người dùng.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, search, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleToggleLock = async (target: AdminUserSummary) => {
    setBusyUid(target.uid);
    setError('');
    setNotice('');
    try {
      const nextLocked = target.status !== 'locked';
      const res = await toggleAdminUserLock(user, target.uid, nextLocked);
      setItems((prev) =>
        prev.map((u) => (u.uid === target.uid ? res.user : u))
      );
      setNotice(
        `${nextLocked ? 'Đã khóa' : 'Đã mở khóa'} tài khoản ${target.email}. ${
          res.note || ''
        }`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể thay đổi trạng thái khóa.'
      );
    } finally {
      setBusyUid('');
    }
  };

  const handlePasswordReset = async (target: AdminUserSummary) => {
    setBusyUid(target.uid);
    setError('');
    setNotice('');
    try {
      const res = await sendAdminUserPasswordReset(user, target.uid, target.email);
      setNotice(res.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể gửi email đặt lại mật khẩu.'
      );
    } finally {
      setBusyUid('');
    }
  };

  const handleConfirmDeleteData = async () => {
    if (!deleteTarget) return;
    setBusyUid(deleteTarget.uid);
    setError('');
    setNotice('');
    try {
      const res = await processAdminUserDeletion(user, deleteTarget.uid);
      setItems((prev) => prev.filter((u) => u.uid !== deleteTarget.uid));
      setNotice(res.message);
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xử lý yêu cầu xóa dữ liệu.'
      );
    } finally {
      setBusyUid('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Quản lý tài khoản người dùng
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tìm theo email, khóa/mở khóa quyền truy cập, gửi email đặt lại mật khẩu và xử lý xóa dữ liệu
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {/* Strict Privacy Isolation Notice */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Shield className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[#14213D] dark:text-white">
            Bảo vệ quyền riêng tư:
          </strong>{' '}
          Quản trị viên chỉ xem được thông tin tài khoản tối thiểu (email, ngày đăng ký, trạng thái, số lượt AI hôm nay). Ảnh tiến độ cơ thể, số đo, ảnh đĩa ăn và nhật ký bữa ăn chi tiết của người dùng bị chặn ở tầng Rules & Backend.
        </div>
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

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo email hoặc UID..."
            className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 pl-9 pr-3 text-xs text-[#14213D] dark:text-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'active' | 'locked')
          }
          aria-label="Lọc trạng thái tài khoản"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="locked">Đang khóa</option>
        </select>
      </div>

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-[#14213D] dark:text-white">
              Chưa có tài khoản nào khớp bộ lọc
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Khi người dùng đăng nhập và sử dụng ứng dụng, thông tin tài khoản tối thiểu sẽ được ghi nhận tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 font-semibold">Email & UID</th>
                  <th className="py-2.5 px-3 font-semibold">Ngày đăng ký</th>
                  <th className="py-2.5 px-3 font-semibold">Hoạt động gần nhất</th>
                  <th className="py-2.5 px-3 font-semibold text-right">AI hôm nay</th>
                  <th className="py-2.5 px-3 font-semibold">Trạng thái</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((u) => (
                  <tr
                    key={u.uid}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#14213D] dark:text-white">
                        {u.email}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {u.uid}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                      {new Date(u.registeredAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-slate-500">
                      {new Date(u.lastActiveAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[#2F6BFF]">
                      {u.aiUsedToday}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          u.status === 'locked'
                            ? 'text-red-600'
                            : 'text-[#16A34A]'
                        }`}
                      >
                        {u.status === 'locked' ? 'Đang khóa' : 'Hoạt động'}
                      </span>
                      {u.deletionRequestedAt && (
                        <div className="text-[11px] text-[#D97706] font-semibold">
                          Yêu cầu xóa dữ liệu
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        disabled={busyUid === u.uid || u.uid === user.uid}
                        onClick={() => void handleToggleLock(u)}
                        className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        {u.status === 'locked' ? (
                          <>
                            <Unlock className="w-3 h-3 text-[#16A34A]" />
                            Mở khóa
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-[#D97706]" />
                            Khóa
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={() => void handlePasswordReset(u)}
                        className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        <KeyRound className="w-3 h-3 text-[#2F6BFF]" />
                        Đặt lại MK
                      </button>

                      {role === 'admin' && u.uid !== user.uid && (
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => setDeleteTarget(u)}
                          className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold disabled:opacity-40"
                        >
                          <Trash2 className="w-3 h-3" />
                          Xóa dữ liệu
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

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
              Xử lý yêu cầu xóa dữ liệu người dùng
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Thao tác này sẽ xóa thông tin vận hành của <strong>{deleteTarget.email}</strong> khỏi máy chủ Bếp Macro (hồ sơ đăng ký, hạn mức AI, góp ý) và ghi nhận vào nhật ký kiểm toán.
            </p>
            <p className="text-[11px] text-[#D97706] leading-relaxed">
              Lưu ý: Để xóa toàn bộ tài liệu Firestore cá nhân & ảnh Storage của người dùng trên Firebase Blaze, hãy chạy thêm Cloud Function <code className="font-mono">adminDeleteUserData</code> với UID <code className="font-mono">{deleteTarget.uid}</code>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={busyUid === deleteTarget.uid}
                onClick={() => void handleConfirmDeleteData()}
                className="min-h-[38px] rounded-xl bg-red-600 text-white px-4 text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
