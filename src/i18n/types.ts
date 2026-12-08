import type { Locale } from '../types/quantum';

export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeName: string;
  htmlLang: string;
}

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'en', shortLabel: 'EN', nativeName: 'English', htmlLang: 'en' },
  { code: 'ru', shortLabel: 'RU', nativeName: 'Русский', htmlLang: 'ru' },
  { code: 'de', shortLabel: 'DE', nativeName: 'Deutsch', htmlLang: 'de' },
  { code: 'fr', shortLabel: 'FR', nativeName: 'Français', htmlLang: 'fr' },
  { code: 'zh', shortLabel: 'ZH', nativeName: '简体中文', htmlLang: 'zh-CN' },
];

export const CJK_SVG_FONT_FAMILY =
  'Inter, "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
