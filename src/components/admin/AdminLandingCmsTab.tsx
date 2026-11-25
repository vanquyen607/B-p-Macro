import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  FileEdit,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  fetchAdminLandingCms,
  resetAdminLandingCms,
  updateAdminLandingCms,
} from '../../services/adminApi';
import { syncPublicConfig } from '../../services/publicConfig';
import { LandingCmsContent } from '../../types/nutrition';

interface AdminLandingCmsTabProps {
  user: User;
}

export const AdminLandingCmsTab: React.FC<AdminLandingCmsTabProps> = ({
  user,
}) => {
  const [cms, setCms] = useState<LandingCmsContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [subTab, setSubTab] = useState<'hero' | 'gallery' | 'faqs'>('hero');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const loadCms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminLandingCms(user);
      setCms(res.cms);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải nội dung Landing.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadCms();
  }, [loadCms]);

  const showSuccess = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cms) return;
    setSaving(true);
    setError('');
    try {
      const res = await updateAdminLandingCms(user, cms);
      setCms(res.cms);
      await syncPublicConfig();
      showSuccess('Đã xuất bản nội dung Landing Page mới.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu nội dung Landing.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await resetAdminLandingCms(user);
      setCms(res.cms);
      await syncPublicConfig();
      showSuccess('Đã khôi phục nội dung Landing mặc định.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể khôi phục mặc định.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Quản lý nội dung Landing (CMS)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chỉnh sửa nhanh câu chữ Hero, danh sách món Việt nổi bật ở Gallery và mục Hỏi đáp (FAQ)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCms()}
            disabled={loading}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại
          </button>
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={saving}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Khôi phục mặc định
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
        {(
          [
            { id: 'hero', label: 'Phần đầu (Hero)' },
            { id: 'gallery', label: `Gallery món (${cms?.gallery.length || 0})` },
            { id: 'faqs', label: `Hỏi đáp (${cms?.faqs.length || 0})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold ${
              subTab === tab.id
                ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {cms && (
        <form onSubmit={handleSave} className="space-y-4">
          {subTab === 'hero' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center gap-2 font-display text-lg font-bold">
                <FileEdit className="w-4 h-4 text-[#2F6BFF]" />
                Nội dung Hero Trang chủ
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nhãn phụ phía trên tiêu đề
                </label>
                <input
                  type="text"
                  maxLength={140}
                  required
                  value={cms.hero.badgeText}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      hero: { ...cms.hero, badgeText: e.target.value },
                    })
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tiêu đề chính (H1)
                </label>
                <input
                  type="text"
                  maxLength={140}
                  required
                  value={cms.hero.headline}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      hero: { ...cms.hero, headline: e.target.value },
                    })
                  }
                  className="w-full min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mô tả ngắn dưới tiêu đề
                </label>
                <textarea
                  rows={3}
                  maxLength={320}
                  required
                  value={cms.hero.subheadline}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      hero: { ...cms.hero, subheadline: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Chữ nút chính (CTA)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    required
                    value={cms.hero.primaryCtaText}
                    onChange={(e) =>
                      setCms({
                        ...cms,
                        hero: { ...cms.hero, primaryCtaText: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Chữ nút phụ
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    required
                    value={cms.hero.secondaryCtaText}
                    onChange={(e) =>
                      setCms({
                        ...cms,
                        hero: { ...cms.hero, secondaryCtaText: e.target.value },
                      })
                    }
                    className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {subTab === 'gallery' && (
            <div className="space-y-3">
              {cms.gallery.map((dish, idx) => (
                <div
                  key={dish.id}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">
                      Món #{idx + 1} · ID: {dish.id}
                    </span>
                    {cms.gallery.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCms({
                            ...cms,
                            gallery: cms.gallery.filter((g) => g.id !== dish.id),
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Xóa món
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={dish.name}
                      onChange={(e) => {
                        const next = [...cms.gallery];
                        next[idx] = { ...dish, name: e.target.value };
                        setCms({ ...cms, gallery: next });
                      }}
                      placeholder="Tên món"
                      className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      required
                      value={dish.serving}
                      onChange={(e) => {
                        const next = [...cms.gallery];
                        next[idx] = { ...dish, serving: e.target.value };
                        setCms({ ...cms, gallery: next });
                      }}
                      placeholder="Khẩu phần (vd: 1 tô · 450g)"
                      className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={dish.imageUrl}
                      onChange={(e) => {
                        const next = [...cms.gallery];
                        next[idx] = { ...dish, imageUrl: e.target.value };
                        setCms({ ...cms, gallery: next });
                      }}
                      placeholder="URL ảnh"
                      className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Kcal
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={dish.calories}
                        onChange={(e) => {
                          const next = [...cms.gallery];
                          next[idx] = {
                            ...dish,
                            calories: Number(e.target.value) || 0,
                          };
                          setCms({ ...cms, gallery: next });
                        }}
                        className="w-full min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Đạm (g)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={400}
                        value={dish.protein}
                        onChange={(e) => {
                          const next = [...cms.gallery];
                          next[idx] = {
                            ...dish,
                            protein: Number(e.target.value) || 0,
                          };
                          setCms({ ...cms, gallery: next });
                        }}
                        className="w-full min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Bột (g)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={600}
                        value={dish.carbs}
                        onChange={(e) => {
                          const next = [...cms.gallery];
                          next[idx] = {
                            ...dish,
                            carbs: Number(e.target.value) || 0,
                          };
                          setCms({ ...cms, gallery: next });
                        }}
                        className="w-full min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">
                        Béo (g)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={dish.fat}
                        onChange={(e) => {
                          const next = [...cms.gallery];
                          next[idx] = {
                            ...dish,
                            fat: Number(e.target.value) || 0,
                          };
                          setCms({ ...cms, gallery: next });
                        }}
                        className="w-full min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setCms({
                    ...cms,
                    gallery: [
                      ...cms.gallery,
                      {
                        id: `dish-${Date.now().toString(36)}`,
                        name: 'Món Việt mới',
                        serving: '1 phần · 400g',
                        calories: 450,
                        protein: 32,
                        carbs: 50,
                        fat: 12,
                        imageUrl:
                          '/src/assets/images/com_tam_healthy_1795137204987.jpg',
                        alt: 'Món ăn mẫu trong thực đơn Bếp Macro',
                      },
                    ],
                  })
                }
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 text-xs font-semibold text-[#2F6BFF]"
              >
                <Plus className="w-4 h-4" />
                Thêm món vào Gallery Landing
              </button>
            </div>
          )}

          {subTab === 'faqs' && (
            <div className="space-y-3">
              {cms.faqs.map((faq, idx) => (
                <div
                  key={faq.id}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">
                      Câu hỏi #{idx + 1}
                    </span>
                    {cms.faqs.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCms({
                            ...cms,
                            faqs: cms.faqs.filter((f) => f.id !== faq.id),
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Xóa câu hỏi
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={180}
                    value={faq.q}
                    onChange={(e) => {
                      const next = [...cms.faqs];
                      next[idx] = { ...faq, q: e.target.value };
                      setCms({ ...cms, faqs: next });
                    }}
                    placeholder="Câu hỏi..."
                    className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
                  />
                  <textarea
                    rows={3}
                    required
                    minLength={5}
                    maxLength={1000}
                    value={faq.a}
                    onChange={(e) => {
                      const next = [...cms.faqs];
                      next[idx] = { ...faq, a: e.target.value };
                      setCms({ ...cms, faqs: next });
                    }}
                    placeholder="Câu trả lời..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setCms({
                    ...cms,
                    faqs: [
                      ...cms.faqs,
                      {
                        id: `faq-${Date.now().toString(36)}`,
                        q: 'Câu hỏi mới?',
                        a: 'Nội dung giải đáp chi tiết tại đây.',
                      },
                    ],
                  })
                }
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-4 text-xs font-semibold text-[#2F6BFF]"
              >
                <Plus className="w-4 h-4" />
                Thêm câu hỏi FAQ
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-500">
              {cms.updatedAt
                ? `Cập nhật lần cuối: ${new Date(cms.updatedAt).toLocaleString('vi-VN')}`
                : 'Chưa chỉnh sửa kể từ bản mặc định.'}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#FF4D3D] hover:bg-[#e84233] text-white px-5 text-xs font-bold disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Đang xuất bản...' : 'Lưu & Xuất bản Landing'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
