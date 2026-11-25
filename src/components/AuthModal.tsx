import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { LegalDocumentId } from '../data/legalDocuments';
import { savePendingTermsAcceptedAt } from '../services/dataSync';
import { LegalDocumentModal } from './legal/LegalDocumentsView';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register' | 'reset';
  hasGuestData?: boolean;
}

function mapFirebaseAuthError(code?: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Địa chỉ email không hợp lệ.';
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị vô hiệu hóa.';
    case 'auth/user-not-found':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu chưa chính xác.';
    case 'auth/wrong-password':
      return 'Mật khẩu chưa chính xác.';
    case 'auth/email-already-in-use':
      return 'Email này đã được đăng ký. Vui lòng đăng nhập.';
    case 'auth/weak-password':
      return 'Mật khẩu cần tối thiểu 6 ký tự.';
    case 'auth/operation-not-allowed':
      return 'Đăng nhập Email/Mật khẩu chưa được bật trong Firebase Console. Bạn có thể dùng Đăng nhập Google hoặc bật Email/Password trong Authentication.';
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google.';
    case 'auth/network-request-failed':
      return 'Không có kết nối mạng. Vui lòng thử lại khi có internet.';
    default:
      return 'Không thể thực hiện yêu cầu xác thực. Vui lòng thử lại.';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  initialMode = 'login',
  hasGuestData = false,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [legalPreviewDoc, setLegalPreviewDoc] = useState<LegalDocumentId | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setInfoMsg('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const ensureRegisterConsent = (): boolean => {
    if (mode === 'register' && !acceptedLegal) {
      setError(
        'Vui lòng tích đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư trước khi đăng ký tài khoản.'
      );
      return false;
    }
    return true;
  };

  const handleGoogleSignIn = async () => {
    if (!ensureRegisterConsent()) return;
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (mode === 'register' || acceptedLegal) {
        savePendingTermsAcceptedAt(new Date().toISOString());
      }
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(mapFirebaseAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureRegisterConsent()) return;
    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg(
          'Đã gửi email đặt lại mật khẩu. Vui lòng kiểm tra hộp thư (kể cả mục Thư rác).'
        );
      } else if (mode === 'register') {
        const acceptedIso = new Date().toISOString();
        savePendingTermsAcceptedAt(acceptedIso);
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Đăng ký thành công! Vui lòng mở email xác minh để kích hoạt đồng bộ đám mây giữa các thiết bị.'
        );
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onClose();
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(mapFirebaseAuthError(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-3xl font-bold tracking-tight text-[#14213D] dark:text-white"
            >
              {mode === 'login' && 'Đăng nhập Bếp Macro'}
              {mode === 'register' && 'Tạo tài khoản đồng bộ'}
              {mode === 'reset' && 'Quên mật khẩu'}
            </h2>
            {hasGuestData && mode !== 'reset' && (
              <p className="mt-1 text-xs text-[#19B37A] font-medium">
                Dữ liệu dùng thử trên máy sẽ được tự động chuyển lên tài khoản của bạn.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ tài khoản"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode !== 'reset' && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="mt-5 w-full min-h-[46px] flex items-center justify-center gap-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {mode === 'register'
                ? 'Đăng ký nhanh với Google'
                : 'Tiếp tục với Google'}
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-xs text-slate-500">hoặc dùng Email</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tên hiển thị
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ví dụ: Minh Tuấn"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
                />
              </div>
            </div>
          )}

          {mode === 'register' && (
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9]/70 dark:bg-slate-800/70 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedLegal}
                onChange={(e) => {
                  setAcceptedLegal(e.target.checked);
                  if (e.target.checked) setError('');
                }}
                className="mt-0.5 h-4 w-4 rounded accent-[#2F6BFF]"
              />
              <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Tôi đã đọc và đồng ý với{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalPreviewDoc('terms');
                  }}
                  className="font-semibold text-[#2F6BFF] underline underline-offset-2"
                >
                  Điều khoản sử dụng
                </button>{' '}
                và{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalPreviewDoc('privacy');
                  }}
                  className="font-semibold text-[#2F6BFF] underline underline-offset-2"
                >
                  Chính sách quyền riêng tư
                </button>{' '}
                của Bếp Macro.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e84233] transition-colors disabled:opacity-50"
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
              ? 'Đăng nhập'
              : mode === 'register'
              ? 'Đăng ký tài khoản'
              : 'Gửi liên kết đặt lại mật khẩu'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          {mode === 'login' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setInfoMsg('');
                }}
                className="min-h-[36px] font-medium text-[#2F6BFF] hover:underline"
              >
                Chưa có tài khoản? Đăng ký
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError('');
                  setInfoMsg('');
                }}
                className="min-h-[36px] hover:underline"
              >
                Quên mật khẩu?
              </button>
            </>
          )}
          {(mode === 'register' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setInfoMsg('');
              }}
              className="min-h-[36px] font-medium text-[#2F6BFF] hover:underline"
            >
              Quay lại đăng nhập
            </button>
          )}
        </div>
      </div>

      <LegalDocumentModal
        docId={legalPreviewDoc}
        onSelectDoc={setLegalPreviewDoc}
      />
    </div>
  );
};
