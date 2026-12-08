import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Globe } from 'lucide-react';
import type { DecimalSeparator } from '../types/quantum';
import { getLocaleNativeName, SUPPORTED_LOCALES, translate, useI18n } from '../i18n';

interface LanguageSwitcherProps {
  decimalSeparator: DecimalSeparator;
  onDecimalSeparatorChange: (sep: DecimalSeparator) => void;
  onNotify?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  decimalSeparator,
  onDecimalSeparatorChange,
  onNotify,
}) => {
  const {
    languageSetting,
    exportLanguage,
    locale,
    detectedBrowserLocale,
    setLanguage,
    setExportLanguage,
    t,
  } = useI18n();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'ui' | 'export'>('ui');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const activeMeta = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];
  const isPubEnOverride = exportLanguage === 'en' && locale !== 'en';

  const handleSelectUi = (next: typeof languageSetting) => {
    setLanguage(next);
    const resolved = next === 'auto' ? detectedBrowserLocale : next;
    if (onNotify) {
      const name = getLocaleNativeName(resolved);
      onNotify(translate(resolved, 'lang.toastChanged', { lang: name }), 'info');
    }
  };

  const handleSelectExport = (mode: 'ui' | 'en') => {
    setExportLanguage(mode);
    if (onNotify) {
      onNotify(
        mode === 'en'
          ? t('lang.toastExportEn')
          : t('lang.toastExportUi', { lang: activeMeta.nativeName }),
        'success'
      );
    }
  };

  return (
    <div ref={rootRef} className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isPubEnOverride
            ? 'border-blue-200 bg-blue-50/80 text-blue-800 hover:bg-blue-100/70'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
        }`}
        title={t('lang.buttonTitle')}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Globe className="h-3.5 w-3.5 text-slate-500" />
        <span className="font-mono font-semibold">{activeMeta.shortLabel}</span>
        {isPubEnOverride && (
          <span className="ml-0.5 rounded bg-[#1D4ED8] px-1 py-0.2 text-[9.5px] font-mono font-semibold text-white leading-tight">
            {t('lang.exportBadge')}
          </span>
        )}
        <ChevronDown className="h-3 w-3 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
          {/* Dual-tab header: Interface | Export (Publications) */}
          <div className="grid grid-cols-2 border-b border-slate-200 bg-[#F8FAFC] p-1 gap-1">
            <button
              type="button"
              onClick={() => setTab('ui')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'ui'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="truncate">{t('lang.tabInterface')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('export')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 px-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'export'
                  ? 'bg-white text-[#1D4ED8] shadow-xs border border-blue-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="truncate">{t('lang.tabExport')}</span>
              {exportLanguage === 'en' && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
              )}
            </button>
          </div>

          {tab === 'ui' ? (
            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => handleSelectUi('auto')}
                className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                  languageSetting === 'auto'
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div>
                  <div>{t('lang.autoLabel')}</div>
                  <div className="text-[10.5px] font-normal text-slate-500">
                    {t('lang.autoDetected', {
                      lang: getLocaleNativeName(detectedBrowserLocale),
                    })}
                  </div>
                </div>
                {languageSetting === 'auto' && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>

              <div className="my-1 border-t border-slate-100" />

              {SUPPORTED_LOCALES.map((item) => {
                const selected = languageSetting === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelectUi(item.code)}
                    className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="inline-block w-6 font-mono text-[10.5px] text-slate-400">
                        {item.shortLabel}
                      </span>
                      <span>{item.nativeName}</span>
                    </span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}

              <p className="px-2 pt-1.5 text-[10.5px] text-slate-400 leading-snug">
                {t('lang.interfaceHint')}
              </p>
            </div>
          ) : (
            <div className="p-3 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-800">{t('lang.exportTitle')}</div>

              <button
                type="button"
                onClick={() => handleSelectExport('ui')}
                className={`w-full rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                  exportLanguage === 'ui'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between font-medium">
                  <span>{t('lang.exportModeUi', { lang: activeMeta.nativeName })}</span>
                  {exportLanguage === 'ui' && <Check className="h-3.5 w-3.5 text-[#1D4ED8]" />}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                  {t('lang.exportModeUiDesc')}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectExport('en')}
                className={`w-full rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                  exportLanguage === 'en'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between font-semibold text-[#1D4ED8]">
                  <span>{t('lang.exportModeEn')}</span>
                  {exportLanguage === 'en' && <Check className="h-3.5 w-3.5 text-[#1D4ED8]" />}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">
                  {t('lang.exportModeEnDesc')}
                </p>
              </button>

              <div className="rounded-md bg-[#F8FAFC] border border-slate-200/80 p-2.5 space-y-1 text-[11px] text-slate-600">
                <div className="font-medium text-slate-700">{t('lang.exportAffectsTitle')}</div>
                <ul className="space-y-0.5 list-disc list-inside text-[10.5px]">
                  <li>{t('lang.exportAffectsCharts')}</li>
                  <li>{t('lang.exportAffectsTables')}</li>
                  <li>{t('lang.exportAffectsStructures')}</li>
                  <li>{t('lang.exportAffectsPreview')}</li>
                </ul>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-[11px] text-slate-600">{t('lang.exportDecimalLabel')}</span>
                <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => onDecimalSeparatorChange(',')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      decimalSeparator === ','
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    1,23
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecimalSeparatorChange('.')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      decimalSeparator === '.'
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    1.23
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Compact inline toggle chip for spectrum modals and export panels: switches exported data between UI language and English.
 */
export const ExportLangChip: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { locale, exportLanguage, setExportLanguage, t } = useI18n();
  if (locale === 'en') return null;

  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-md border border-slate-200 bg-slate-100 text-[10.5px] font-medium shrink-0 ${className}`}
      title={t('lang.chipTitle')}
    >
      <button
        type="button"
        onClick={() => setExportLanguage('ui')}
        className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap ${
          exportLanguage === 'ui'
            ? 'bg-white text-slate-900 shadow-xs font-semibold'
            : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        {locale.toUpperCase()}
      </button>
      <button
        type="button"
        onClick={() => setExportLanguage('en')}
        className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer whitespace-nowrap ${
          exportLanguage === 'en'
            ? 'bg-[#1D4ED8] text-white shadow-xs font-semibold'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        {t('lang.chipEn')}
      </button>
    </div>
  );
};
