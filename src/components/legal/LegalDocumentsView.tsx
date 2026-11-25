import React from 'react';
import { AlertTriangle, ArrowLeft, FileText, ShieldCheck, X } from 'lucide-react';
import {
  LegalDocumentContent,
  LegalDocumentId,
  OPERATOR_INFO,
  PRIVACY_POLICY_CONTENT,
  TERMS_OF_USE_CONTENT,
} from '../../data/legalDocuments';

function getDocContent(docId: LegalDocumentId): LegalDocumentContent {
  return docId === 'privacy' ? PRIVACY_POLICY_CONTENT : TERMS_OF_USE_CONTENT;
}

const LegalDocumentBody: React.FC<{
  doc: LegalDocumentContent;
  onSwitchDoc?: (next: LegalDocumentId) => void;
}> = ({ doc, onSwitchDoc }) => {
  return (
    <div className="space-y-6">
      {/* Banner cảnh báo bản nháp pháp lý */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        <div>
          <div className="font-bold">Văn bản nháp tham khảo</div>
          <p className="mt-0.5">{OPERATOR_INFO.draftNotice}</p>
        </div>
      </div>

      {onSwitchDoc && (
        <div className="inline-flex p-1 rounded-xl bg-[#F3F5F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => onSwitchDoc('privacy')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              doc.id === 'privacy'
                ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Chính sách quyền riêng tư
          </button>
          <button
            type="button"
            onClick={() => onSwitchDoc('terms')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              doc.id === 'terms'
                ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Điều khoản sử dụng
          </button>
        </div>
      )}

      <div>
        <div className="text-xs font-semibold text-slate-400 mb-1">
          {OPERATOR_INFO.lastUpdated}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
          {doc.title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {doc.subtitle}
        </p>
      </div>

      <div className="space-y-5">
        {doc.sections.map((section) => (
          <section
            key={section.title}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/60 dark:bg-slate-800/40 p-4 sm:p-5 space-y-2.5"
          >
            <h2 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
              {section.title}
            </h2>
            {section.paragraphs.map((p, idx) => (
              <p
                key={idx}
                className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
              >
                {p}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {section.bullets.map((b, bIdx) => (
                  <li key={bIdx}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};

export const LegalPageView: React.FC<{
  docId: LegalDocumentId;
  onSwitchDoc: (next: LegalDocumentId) => void;
  onBack: () => void;
}> = ({ docId, onSwitchDoc, onBack }) => {
  const doc = getDocContent(docId);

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
          <LegalDocumentBody doc={doc} onSwitchDoc={onSwitchDoc} />
        </main>
      </div>
    </div>
  );
};

export const LegalDocumentModal: React.FC<{
  docId: LegalDocumentId | null;
  onSelectDoc: (next: LegalDocumentId | null) => void;
}> = ({ docId, onSelectDoc }) => {
  if (!docId) return null;
  const doc = getDocContent(docId);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
    >
      <div className="w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold text-[#2F6BFF]">
            {doc.id === 'privacy' ? (
              <ShieldCheck className="w-4 h-4 text-[#19B37A]" />
            ) : (
              <FileText className="w-4 h-4 text-[#2F6BFF]" />
            )}
            <span>Tài liệu pháp lý (Bản nháp)</span>
          </div>
          <button
            type="button"
            onClick={() => onSelectDoc(null)}
            aria-label="Đóng tài liệu pháp lý"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          <LegalDocumentBody doc={doc} onSwitchDoc={(next) => onSelectDoc(next)} />
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => onSelectDoc(null)}
            className="min-h-[42px] px-5 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] text-xs font-semibold"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
