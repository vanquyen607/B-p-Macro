import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Download,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  downloadAdminAuditLogsCsv,
  fetchAdminAuditLogs,
} from '../../services/adminApi';
import { AuditLogRecord } from '../../types/nutrition';

interface AdminAuditLogsTabProps {
  user: User;
}

const TARGET_LABELS: Record<AuditLogRecord['targetType'], string> = {
  food: 'Món ăn',
  food_report: 'Báo số liệu sai',
  feedback: 'Góp ý',
  user: 'Người dùng',
  config: 'Cấu hình / Báo cáo',
};

export const AdminAuditLogsTab: React.FC<AdminAuditLogsTabProps> = ({
  user,
}) => {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [targetType, setTargetType] = useState('all');
  const [actorRole, setActorRole] = useState('all');
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminAuditLogs(user, {
        limit: 200,
        targetType,
        actorRole,
        search,
      });
      setLogs(res.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải nhật ký kiểm toán.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, targetType, actorRole, search]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleExportCsv = async () => {
    setExporting(true);
    setError('');
    try {
      await downloadAdminAuditLogsCsv(user, 500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xuất CSV nhật ký.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#19B37A]" />
            Nhật ký kiểm toán (Audit Log)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chế độ chỉ đọc bất biến (Append-only): mọi thao tác của Admin/Editor đều được ghi nhận và không thể sửa hay xóa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            disabled={exporting}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-3.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Đang xuất...' : 'Xuất CSV'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo email, hành động, mã đối tượng hoặc mô tả..."
            className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 pl-9 pr-3 text-xs"
          />
        </div>

        <select
          value={targetType}
          onChange={(e) => setTargetType(e.target.value)}
          aria-label="Lọc theo đối tượng"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
        >
          <option value="all">Tất cả đối tượng</option>
          <option value="food">Món ăn</option>
          <option value="food_report">Báo số liệu sai</option>
          <option value="feedback">Góp ý</option>
          <option value="user">Người dùng</option>
          <option value="config">Cấu hình / Báo cáo</option>
        </select>

        <select
          value={actorRole}
          onChange={(e) => setActorRole(e.target.value)}
          aria-label="Lọc theo vai trò"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
        >
          <option value="all">Tất cả vai trò</option>
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Lock className="w-3.5 h-3.5 text-[#19B37A]" />
            Lưu trữ chỉ đọc · Không có thao tác sửa/xóa
          </span>
          <span className="tabular-nums">Hiển thị {logs.length} bản ghi</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F3F5F9] dark:bg-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Thời gian</th>
                <th className="px-4 py-2.5 font-semibold">Người thực hiện</th>
                <th className="px-4 py-2.5 font-semibold">Hành động</th>
                <th className="px-4 py-2.5 font-semibold">Đối tượng</th>
                <th className="px-4 py-2.5 font-semibold">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Đang tải nhật ký kiểm toán...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Chưa có bản ghi kiểm toán nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-500">
                      {new Date(log.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#14213D] dark:text-white">
                        {log.actorEmail}
                      </div>
                      <div className="text-[11px] text-slate-500 uppercase">
                        {log.actorRole}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-[#2F6BFF]">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-semibold">
                        {TARGET_LABELS[log.targetType] || log.targetType}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate max-w-[140px]">
                        {log.targetId}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 leading-relaxed max-w-md">
                      {log.summary}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
