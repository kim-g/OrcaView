import React, { createContext, useContext, useEffect, useMemo } from 'react';
import type {
  ExportLanguage,
  LanguageSetting,
  Locale,
  VibrationalMode,
} from '../types/quantum';
import { detectBrowserLocale } from '../utils/settings';
import { en, type TranslationDict, type TranslationKey } from './locales/en';
import { ru } from './locales/ru';
import { de } from './locales/de';
import { fr } from './locales/fr';
import { zh } from './locales/zh';
import { CJK_SVG_FONT_FAMILY, SUPPORTED_LOCALES } from './types';

export { CJK_SVG_FONT_FAMILY, SUPPORTED_LOCALES };
export type { TranslationKey };

const DICTS: Record<Locale, TranslationDict> = {
  en,
  ru,
  de,
  fr,
  zh,
};

export function resolveLocale(setting: LanguageSetting): Locale {
  return setting === 'auto' ? detectBrowserLocale() : setting;
}

export function resolveExportLocale(uiLocale: Locale, exportLanguage: ExportLanguage): Locale {
  return exportLanguage === 'en' ? 'en' : uiLocale;
}

export function getLocaleNativeName(locale: Locale): string {
  return SUPPORTED_LOCALES.find((l) => l.code === locale)?.nativeName ?? 'English';
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = DICTS[locale] ?? en;
  let text = dict[key] ?? en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function localizeSpinLabel(multiplicity: number, locale: Locale): string {
  switch (multiplicity) {
    case 1:
      return translate(locale, 'spin.singlet');
    case 2:
      return translate(locale, 'spin.doublet');
    case 3:
      return translate(locale, 'spin.triplet');
    case 4:
      return translate(locale, 'spin.quartet');
    case 5:
      return translate(locale, 'spin.quintet');
    default:
      return translate(locale, 'spin.other', { m: multiplicity });
  }
}

export function localizeModeStatus(m: VibrationalMode, locale: Locale): string {
  if (m.freqCm1 < -50) return translate(locale, 'mode.severeImag');
  if (m.isImaginary) return translate(locale, 'mode.minorImag');
  if (m.isZeroMode) return translate(locale, 'mode.zero');
  return translate(locale, 'mode.normal');
}

export function localizePaletteName(paletteId: string, locale: Locale): string {
  const key = `palette.${paletteId}` as TranslationKey;
  if (key in en) return translate(locale, key);
  return paletteId;
}

export function localizeDemoName(id: string, locale: Locale): string {
  if (id === 'demo-formaldehyde') return translate(locale, 'demo.formaldehyde.name');
  if (id === 'demo-benzene') return translate(locale, 'demo.benzene.name');
  if (id === 'demo-water') return translate(locale, 'demo.water.name');
  return id;
}

export function localizeDemoSubtitle(id: string, locale: Locale): string {
  if (id === 'demo-formaldehyde') return translate(locale, 'demo.formaldehyde.sub');
  if (id === 'demo-benzene') return translate(locale, 'demo.benzene.sub');
  if (id === 'demo-water') return translate(locale, 'demo.water.sub');
  return '';
}

export interface I18nContextValue {
  languageSetting: LanguageSetting;
  exportLanguage: ExportLanguage;
  locale: Locale;
  exportLocale: Locale;
  detectedBrowserLocale: Locale;
  setLanguage: (lang: LanguageSetting) => void;
  setExportLanguage: (mode: ExportLanguage) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  tExport: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  languageSetting: LanguageSetting;
  exportLanguage: ExportLanguage;
  onChangeLanguage: (lang: LanguageSetting) => void;
  onChangeExportLanguage: (mode: ExportLanguage) => void;
  children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  languageSetting,
  exportLanguage,
  onChangeLanguage,
  onChangeExportLanguage,
  children,
}) => {
  const detectedBrowserLocale = useMemo(() => detectBrowserLocale(), []);
  const locale = resolveLocale(languageSetting);
  const exportLocale = resolveExportLocale(locale, exportLanguage);

  useEffect(() => {
    const meta = SUPPORTED_LOCALES.find((l) => l.code === locale);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = meta?.htmlLang ?? 'en';
      document.title = translate(locale, 'app.docTitle');
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      languageSetting,
      exportLanguage,
      locale,
      exportLocale,
      detectedBrowserLocale,
      setLanguage: onChangeLanguage,
      setExportLanguage: onChangeExportLanguage,
      t: (key, params) => translate(locale, key, params),
      tExport: (key, params) => translate(exportLocale, key, params),
    }),
    [
      languageSetting,
      exportLanguage,
      locale,
      exportLocale,
      detectedBrowserLocale,
      onChangeLanguage,
      onChangeExportLanguage,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
