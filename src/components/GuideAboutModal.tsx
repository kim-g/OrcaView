import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  Scale,
  User,
  X,
} from 'lucide-react';
import { GUIDE_CONTENT } from '../i18n/guideContent';
import { useI18n } from '../i18n';

export type GuideModalTab = 'guide' | 'about';

interface GuideAboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuideAboutModal: React.FC<GuideAboutModalProps> = ({ open, onClose }) => {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<GuideModalTab>('guide');
  const [activeChapterId, setActiveChapterId] = useState<string>('quickstart');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const bundle = GUIDE_CONTENT[locale] ?? GUIDE_CONTENT.en;
  const chapters = bundle.chapters;
  const chapterIdx = Math.max(
    0,
    chapters.findIndex((c) => c.id === activeChapterId)
  );
  const currentChapter = chapters[chapterIdx] ?? chapters[0];
  const prevChapter = chapterIdx > 0 ? chapters[chapterIdx - 1] : null;
  const nextChapter = chapterIdx < chapters.length - 1 ? chapters[chapterIdx + 1] : null;

  const handleCopyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl h-[min(84vh,690px)] flex flex-col rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Segmented Switcher (Guide / About Author) */}
        <div className="flex items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-200 bg-[#F8FAFC] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen className="h-5 w-5 text-[#1D4ED8] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                {t('guide.modalTitle')}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {t('guide.modalSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex p-0.5 bg-slate-200/75 rounded-md">
              <button
                type="button"
                onClick={() => setActiveTab('guide')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'guide'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                {t('guide.tabGuide')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('about')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-[5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'about'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                {t('guide.tabAbout')}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === 'guide' ? (
          <div className="flex-1 flex min-h-0 overflow-hidden flex-col md:flex-row">
            {/* Left Table of Contents */}
            <nav
              aria-label={t('guide.tocTitle')}
              className="md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 bg-[#F8FAFC] overflow-y-auto p-3"
            >
              <div className="px-2 pb-2 text-[11px] font-semibold text-slate-500">
                {t('guide.tocTitle')}
              </div>
              <div className="flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible">
                {chapters.map((ch) => {
                  const isActive = ch.id === currentChapter.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChapterId(ch.id)}
                      className={`text-left px-2.5 py-2 rounded-md text-xs transition-colors flex items-baseline gap-2 shrink-0 md:shrink cursor-pointer border ${
                        isActive
                          ? 'bg-white border-slate-200 text-[#1D4ED8] font-semibold shadow-2xs'
                          : 'border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900'
                      }`}
                    >
                      <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                        {ch.number}.
                      </span>
                      <span className="leading-snug">{ch.title}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Right Chapter Content */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-white">
              <header className="pb-3 border-b border-slate-100">
                <div className="font-mono tabular-nums text-[11px] text-[#1D4ED8] font-medium">
                  {currentChapter.number} / {String(chapters.length).padStart(2, '0')}
                </div>
                <h3 className="mt-0.5 text-lg font-semibold text-slate-900 text-balance">
                  {currentChapter.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {currentChapter.summary}
                </p>
              </header>

              <div className="space-y-3 text-[13px] text-slate-700 leading-relaxed max-w-2xl">
                {currentChapter.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>

              {currentChapter.bullets && currentChapter.bullets.length > 0 && (
                <ul className="space-y-2 text-[13px] text-slate-700 leading-relaxed max-w-2xl border-t border-slate-100 pt-4">
                  {currentChapter.bullets.map((b, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-slate-400 select-none mt-0.5">–</span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}

              {currentChapter.commands && currentChapter.commands.length > 0 && (
                <div className="space-y-2 pt-2 max-w-2xl">
                  {currentChapter.commandsTitle && (
                    <div className="text-xs font-semibold text-slate-800">
                      {currentChapter.commandsTitle}
                    </div>
                  )}
                  <div className="rounded-md border border-slate-200 bg-[#F8FAFC] divide-y divide-slate-200/70">
                    {currentChapter.commands.map((cmd, idx) => {
                      const cmdKey = `${currentChapter.id}-cmd-${idx}`;
                      const isCopied = copiedId === cmdKey;
                      return (
                        <div
                          key={cmdKey}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <code className="font-mono text-xs text-slate-800 break-all">
                            {cmd}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyText(cmdKey, cmd)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 shrink-0 cursor-pointer"
                            title={t('common.copy')}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                {t('common.copied')}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                {t('common.copy')}
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {currentChapter.tableRows && currentChapter.tableRows.length > 0 && (
                <div className="space-y-2 pt-2">
                  {currentChapter.tableTitle && (
                    <div className="text-xs font-semibold text-slate-800">
                      {currentChapter.tableTitle}
                    </div>
                  )}
                  <div className="rounded-md border border-slate-200 overflow-hidden">
                    <table className="w-full text-xs border-collapse">
                      <tbody className="divide-y divide-slate-100">
                        {currentChapter.tableRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/60">
                            <td className="py-2 px-3 font-mono text-[11.5px] font-medium text-slate-900 bg-[#F8FAFC] w-36 align-top border-r border-slate-100">
                              {row.key}
                            </td>
                            <td className="py-2 px-3 text-slate-700 leading-snug align-top">
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Prev / Next Chapter Footer */}
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                {prevChapter ? (
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(prevChapter.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span className="font-mono tabular-nums text-slate-400">
                      {prevChapter.number}.
                    </span>
                    <span>{prevChapter.title}</span>
                  </button>
                ) : (
                  <span />
                )}

                {nextChapter ? (
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(nextChapter.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#1D4ED8] text-right cursor-pointer"
                  >
                    <span className="font-mono tabular-nums text-slate-400">
                      {nextChapter.number}.
                    </span>
                    <span>{nextChapter.title}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span />
                )}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: ABOUT AUTHOR & BSD-3-CLAUSE LICENSE */
          <div className="flex-1 overflow-y-auto px-7 py-6 space-y-6 bg-white">
            {/* Author Identity Block */}
            <section className="rounded-md border border-slate-200 bg-[#F8FAFC] p-5 space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  {bundle.author.fullName}
                </h3>
                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed max-w-2xl">
                  {bundle.author.positionAndAffiliation}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {bundle.author.openNotice}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 font-medium">{bundle.author.orcidLabel}</div>
                  <div className="mt-1 flex items-center gap-2">
                    <a
                      href={`https://orcid.org/${bundle.author.orcidId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono tabular-nums text-sm font-semibold text-[#1D4ED8] hover:underline"
                    >
                      <span>{bundle.author.orcidId}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyText('orcid', bundle.author.orcidId)}
                      className="p-1 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 cursor-pointer"
                      title={t('common.copy')}
                      aria-label={t('common.copy')}
                    >
                      {copiedId === 'orcid' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-slate-500 font-medium">{bundle.author.emailLabel}</div>
                  <div className="mt-1 flex items-center gap-2">
                    <a
                      href={`mailto:${bundle.author.email}`}
                      className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[#1D4ED8] hover:underline"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>{bundle.author.email}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyText('email', bundle.author.email)}
                      className="p-1 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-800 cursor-pointer"
                      title={t('common.copy')}
                      aria-label={t('common.copy')}
                    >
                      {copiedId === 'email' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* License Block (BSD 3-Clause) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                  <Scale className="h-4 w-4 text-[#1D4ED8]" />
                  <span>{bundle.author.licenseTitle}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono text-xs font-medium text-slate-700">
                    {bundle.author.licenseName}
                  </span>
                </h4>
                <span className="font-mono text-xs text-slate-500">
                  {bundle.author.copyrightLine}
                </span>
              </div>

              <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <p>{bundle.author.licenseSummary}</p>
                <ol className="space-y-1.5 pl-1">
                  {bundle.author.licenseClauses.map((clause, idx) => (
                    <li key={idx}>{clause}</li>
                  ))}
                </ol>
                <p className="pt-2 border-t border-slate-200 text-slate-500">
                  {bundle.author.licenseDisclaimer}
                </p>
              </div>
            </section>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-3 border-t border-slate-200 bg-[#F8FAFC] shrink-0 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-mono tabular-nums truncate">
            <span>OrcaView</span>
            <span aria-hidden="true">·</span>
            <span>BSD-3-Clause</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
