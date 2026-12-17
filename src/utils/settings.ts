import { AppSettings, GibbsReference, Locale } from '../types/quantum';

const STORAGE_KEY = 'orcaview.settings.v1';
const GIBBS_REF_KEY = 'orcaview.gibbsRef.v1';

export function detectBrowserLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
      ? [navigator.language]
      : [];
  for (const raw of candidates) {
    const code = String(raw).toLowerCase().split(/[-_]/)[0];
    if (code === 'ru' || code === 'en' || code === 'de' || code === 'fr' || code === 'zh') {
      return code;
    }
  }
  return 'en';
}

export function getDefaultWorkerCount(): number {
  if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) {
    // High-performance default: use all available logical CPU cores (capped at 16 for worker overhead safety)
    return Math.max(2, Math.min(navigator.hardwareConcurrency, 16));
  }
  return 4;
}

export function getFactorySettings(): AppSettings {
  const detected = detectBrowserLocale();
  const defaultSep = detected === 'ru' || detected === 'de' || detected === 'fr' ? ',' : '.';
  return {
    version: 1,
    language: 'auto',
    exportLanguage: 'ui',
    startupMode: 'demo-formaldehyde',
    autoRenderHomo: true,
    enableTabs: true,
    moleculeStyle: 'ball-and-stick',
    showAtomLabels: false,
    labelFixedSize: true,
    labelScale: 1.0,
    showAxes: true,
    cameraProjection: 'perspective',
    geometryQuality: 'high',
    showDipole: true,
    dipoleConvention: 'chemistry',
    dipoleScale: 1.0,
    orbitalMode: 'translucent',
    isovalue: 0.045,
    orbitalOpacity: 0.72,
    paletteId: 'cobalt-carmine',
    gridResolution: 56,
    workerThreads: getDefaultWorkerCount(),
    gridCacheLimit: 12,
    decimalSeparator: defaultSep,
    irFwhm: 24,
    uvVisBroadeningUnit: 'ev',
    uvVisFwhmEv: 0.3,
    uvVisFwhmNm: 18,
    uvVisXAxis: 'nm',
    uvVisYAxis: 'eps',
    secondaryEnergyUnit: 'kjmol',
    screenshotBg: 'white',
    screenshotScale: 2,
  };
}

export function loadSettings(): AppSettings {
  const factory = getFactorySettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return factory;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...factory,
      ...parsed,
      version: 1,
    };
  } catch {
    return factory;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, version: 1 }));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function resetSettings(): AppSettings {
  const factory = getFactorySettings();
  saveSettings(factory);
  return factory;
}

export function loadGibbsReference(): GibbsReference | null {
  try {
    const raw = localStorage.getItem(GIBBS_REF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GibbsReference>;
    if (typeof parsed.gibbsEnergyEh !== 'number' || !Number.isFinite(parsed.gibbsEnergyEh)) {
      return null;
    }
    return {
      name: String(parsed.name || 'Reference'),
      formula: String(parsed.formula || ''),
      sourceFile: String(parsed.sourceFile || ''),
      gibbsEnergyEh: parsed.gibbsEnergyEh,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveGibbsReference(ref: GibbsReference): void {
  try {
    localStorage.setItem(GIBBS_REF_KEY, JSON.stringify(ref));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function clearGibbsReference(): void {
  try {
    localStorage.removeItem(GIBBS_REF_KEY);
  } catch {
    // Ignore storage quota errors
  }
}
