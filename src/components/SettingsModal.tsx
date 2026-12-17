import React, { useRef, useState } from 'react';
import { BookOpen, Download, Globe, RotateCcw, Upload, X } from 'lucide-react';
import {
  AppSettings,
  CameraProjection,
  DecimalSeparator,
  DipoleConvention,
  ExportLanguage,
  GeometryQuality,
  GridResolution,
  LanguageSetting,
  MoleculeStyle,
  ORBITAL_PALETTES,
  OrbitalRenderMode,
  ScreenshotBackground,
  SecondaryEnergyUnit,
  StartupMode,
  UvVisBroadeningUnit,
  UvVisXAxis,
  UvVisYAxis,
} from '../types/quantum';
import { getFactorySettings } from '../utils/settings';
import {
  getLocaleNativeName,
  localizeDemoName,
  localizeDemoSubtitle,
  localizePaletteName,
  SUPPORTED_LOCALES,
  useI18n,
} from '../i18n';

interface SettingsModalProps {
  open: boolean;
  savedSettings: AppSettings;
  currentLiveSettings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings, applyImmediately: boolean) => void;
}

type SettingsTab = 'startup' | 'scene' | 'orbitals' | 'export';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  savedSettings,
  currentLiveSettings,
  onClose,
  onSave,
}) => {
  const { t, locale, detectedBrowserLocale } = useI18n();
  const [tab, setTab] = useState<SettingsTab>('startup');
  const [draft, setDraft] = useState<AppSettings>(savedSettings);
  const [applyNow, setApplyNow] = useState(true);
  const importRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) setDraft(savedSettings);
  }, [open, savedSettings]);

  if (!open) return null;

  const maxCores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? Math.max(4, Math.min(navigator.hardwareConcurrency, 16))
      : 16;

  const patch = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orcaview-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AppSettings>;
      setDraft({ ...getFactorySettings(), ...parsed, version: 1 });
    } catch {
      // ignore invalid json silently
    }
  };

  const resolvedDraftLocale =
    draft.language === 'auto' ? detectedBrowserLocale : draft.language;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('settings.title')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('settings.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label={t('common.close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 pb-2 border-b border-slate-100 bg-[#F8FAFC] overflow-x-auto">
          {(
            [
              { id: 'startup', label: t('settings.secStartup') },
              { id: 'scene', label: t('settings.secScene') },
              { id: 'orbitals', label: t('settings.secOrbitals') },
              { id: 'export', label: t('settings.secUnits') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm">
          {tab === 'startup' && (
            <div className="space-y-5">
              {/* Language & Publication Export */}
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Globe className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>{t('settings.secLanguage')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {t('settings.uiLanguage')}
                    </label>
                    <select
                      value={draft.language}
                      onChange={(e) => patch('language', e.target.value as LanguageSetting)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                    >
                      <option value="auto">
                        {t('lang.autoLabel')} ({getLocaleNativeName(detectedBrowserLocale)})
                      </option>
                      {SUPPORTED_LOCALES.map((loc) => (
                        <option key={loc.code} value={loc.code}>
                          {loc.nativeName} ({loc.shortLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-[11px] font-medium text-slate-600 mb-1">
                      <BookOpen className="h-3 w-3 text-[#1D4ED8]" />
                      <span className="truncate">{t('settings.exportLanguage')}</span>
                    </label>
                    <select
                      value={draft.exportLanguage}
                      onChange={(e) => patch('exportLanguage', e.target.value as ExportLanguage)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                    >
                      <option value="ui">
                        {t('lang.exportModeUi', {
                          lang: getLocaleNativeName(resolvedDraftLocale),
                        })}
                      </option>
                      <option value="en">{t('lang.exportModeEn')}</option>
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  {t('lang.exportModeEnDesc')}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  {t('settings.startupMode')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        id: 'empty',
                        title: t('settings.startupEmpty'),
                        desc: t('viewport.emptyTitle'),
                      },
                      {
                        id: 'demo-formaldehyde',
                        title: localizeDemoName('demo-formaldehyde', locale),
                        desc: localizeDemoSubtitle('demo-formaldehyde', locale),
                      },
                      {
                        id: 'demo-benzene',
                        title: localizeDemoName('demo-benzene', locale),
                        desc: localizeDemoSubtitle('demo-benzene', locale),
                      },
                      {
                        id: 'demo-water',
                        title: localizeDemoName('demo-water', locale),
                        desc: localizeDemoSubtitle('demo-water', locale),
                      },
                    ] as { id: StartupMode; title: string; desc: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch('startupMode', opt.id)}
                      className={`text-left rounded-md border p-3 transition-colors cursor-pointer ${
                        draft.startupMode === opt.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-100 cursor-pointer">
                <span className="text-xs font-semibold text-slate-800">
                  {t('settings.autoHomo')}
                </span>
                <input
                  type="checkbox"
                  checked={draft.autoRenderHomo}
                  onChange={(e) => patch('autoRenderHomo', e.target.checked)}
                  className="h-4 w-4 accent-[#1D4ED8] cursor-pointer"
                />
              </label>

              <label className="flex items-start justify-between gap-4 py-2 border-t border-slate-100 cursor-pointer">
                <span className="space-y-0.5">
                  <span className="block text-xs font-semibold text-slate-800">
                    {t('settings.disableTabs')}
                  </span>
                  <span className="block text-[11px] text-slate-500 leading-snug">
                    {t('settings.disableTabsDesc')}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={!draft.enableTabs}
                  onChange={(e) => patch('enableTabs', !e.target.checked)}
                  className="h-4 w-4 mt-0.5 accent-[#1D4ED8] cursor-pointer shrink-0"
                />
              </label>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...currentLiveSettings,
                      language: draft.language,
                      exportLanguage: draft.exportLanguage,
                      startupMode: draft.startupMode,
                      autoRenderHomo: draft.autoRenderHomo,
                      enableTabs: draft.enableTabs,
                    })
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {t('settings.loadLive')}
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON ↑
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  JSON ↓
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportJson(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          )}

          {tab === 'scene' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('settings.molStyle')}
                  </label>
                  <select
                    value={draft.moleculeStyle}
                    onChange={(e) => patch('moleculeStyle', e.target.value as MoleculeStyle)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="ball-and-stick">{t('dock.styleBallStick')} (Ball-and-Stick)</option>
                    <option value="stick">{t('dock.styleStick')} (Stick)</option>
                    <option value="cpk">{t('dock.styleCpk')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('settings.projection')}
                  </label>
                  <select
                    value={draft.cameraProjection}
                    onChange={(e) => patch('cameraProjection', e.target.value as CameraProjection)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="perspective">{t('dock.persp')}</option>
                    <option value="orthographic">{t('dock.ortho')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('settings.quality')}
                  </label>
                  <select
                    value={draft.geometryQuality}
                    onChange={(e) => patch('geometryQuality', e.target.value as GeometryQuality)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="standard">{t('settings.qualStd')} (22)</option>
                    <option value="high">{t('settings.qualHigh')} (36)</option>
                    <option value="ultra">{t('settings.qualUltra')} (56)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('inspector.dipoleConvention')}
                  </label>
                  <select
                    value={draft.dipoleConvention}
                    onChange={(e) => patch('dipoleConvention', e.target.value as DipoleConvention)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="chemistry">{t('inspector.dipoleChem')}</option>
                    <option value="physics">{t('inspector.dipolePhys')}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{t('inspector.dipoleScale')}</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {draft.dipoleScale.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.1}
                  value={draft.dipoleScale}
                  onChange={(e) => patch('dipoleScale', Number.parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">{t('inspector.dipoleShow')}</span>
                  <input
                    type="checkbox"
                    checked={draft.showDipole}
                    onChange={(e) => patch('showDipole', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">{t('settings.showAxes')}</span>
                  <input
                    type="checkbox"
                    checked={draft.showAxes}
                    onChange={(e) => patch('showAxes', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">{t('settings.showLabels')}</span>
                  <input
                    type="checkbox"
                    checked={draft.showAtomLabels}
                    onChange={(e) => patch('showAtomLabels', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">{t('inspector.labelFixed')}</span>
                  <input
                    type="checkbox"
                    checked={draft.labelFixedSize}
                    onChange={(e) => patch('labelFixedSize', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">{t('inspector.labelScale')}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {draft.labelScale.toFixed(1)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.1}
                    value={draft.labelScale}
                    onChange={(e) => patch('labelScale', Number.parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'orbitals' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('inspector.surfaceMode')}
                  </label>
                  <select
                    value={draft.orbitalMode}
                    onChange={(e) => patch('orbitalMode', e.target.value as OrbitalRenderMode)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="translucent">{t('inspector.modeTranslucent')}</option>
                    <option value="solid">{t('inspector.modeSolid')}</option>
                    <option value="wireframe">{t('inspector.modeWireframe')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('inspector.gridRes')}
                  </label>
                  <select
                    value={draft.gridResolution}
                    onChange={(e) =>
                      patch('gridResolution', Number.parseInt(e.target.value, 10) as GridResolution)
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-800"
                  >
                    <option value={40}>40³ (64 000)</option>
                    <option value={56}>56³ (175 616)</option>
                    <option value={72}>72³ (373 248)</option>
                    <option value={96}>96³ (884 736)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {t('inspector.palette')} (+ / −)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ORBITAL_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => patch('paletteId', pal.id)}
                      className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-xs cursor-pointer ${
                        draft.paletteId === pal.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-slate-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex h-4 w-7 overflow-hidden rounded border border-slate-300 shrink-0">
                        <span className="w-1/2 h-full" style={{ backgroundColor: pal.positive }} />
                        <span className="w-1/2 h-full" style={{ backgroundColor: pal.negative }} />
                      </span>
                      <span className="truncate">{localizePaletteName(pal.id, locale)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">{t('inspector.isovalue')}</span>
                    <span className="font-mono tabular-nums">
                      ±{draft.isovalue.toFixed(3)} {t('unit.au')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.005}
                    max={0.18}
                    step={0.002}
                    value={draft.isovalue}
                    onChange={(e) => patch('isovalue', Number.parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">{t('inspector.opacity')}</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(draft.orbitalOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={0.95}
                    step={0.05}
                    value={draft.orbitalOpacity}
                    onChange={(e) => patch('orbitalOpacity', Number.parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{t('settings.workers')}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">
                      {draft.workerThreads} / {maxCores}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={maxCores}
                    step={1}
                    value={Math.min(draft.workerThreads, maxCores)}
                    onChange={(e) => patch('workerThreads', Number.parseInt(e.target.value, 10))}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{t('settings.cacheLimit')}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {draft.gridCacheLimit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={32}
                    step={2}
                    value={draft.gridCacheLimit}
                    onChange={(e) => patch('gridCacheLimit', Number.parseInt(e.target.value, 10))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  {t('settings.secondaryUnit')}
                </label>
                <select
                  value={draft.secondaryEnergyUnit}
                  onChange={(e) =>
                    patch('secondaryEnergyUnit', e.target.value as SecondaryEnergyUnit)
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <option value="kjmol">
                    {t('unit.kjmol')} (1 Eh = 2625.50 {t('unit.kjmol')})
                  </option>
                  <option value="kcalmol">
                    {t('unit.kcalmol')} (1 Eh = 627.51 {t('unit.kcalmol')})
                  </option>
                  <option value="cm1">
                    {t('unit.cm1')} (1 Eh = 219 474.6 {t('unit.cm1')})
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('dock.shotBg')}
                  </label>
                  <select
                    value={draft.screenshotBg}
                    onChange={(e) =>
                      patch('screenshotBg', e.target.value as ScreenshotBackground)
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="white">{t('dock.bgWhite')} (#FFFFFF)</option>
                    <option value="slate">{t('dock.bgSlate')} (#F8FAFC)</option>
                    <option value="transparent">{t('dock.bgTransparent')} (PNG)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('dock.shotScale')}
                  </label>
                  <select
                    value={draft.screenshotScale}
                    onChange={(e) =>
                      patch(
                        'screenshotScale',
                        Number.parseInt(e.target.value, 10) as 1 | 2 | 3 | 4
                      )
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-800"
                  >
                    <option value={1}>1×</option>
                    <option value={2}>2× (HiDPI)</option>
                    <option value={3}>3× (4K)</option>
                    <option value={4}>4× (max 4096 px)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    {t('settings.decimalSep')}
                  </label>
                  <select
                    value={draft.decimalSeparator}
                    onChange={(e) => patch('decimalSeparator', e.target.value as DecimalSeparator)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value=",">1,23 — {t('freq.commaTitle')}</option>
                    <option value=".">1.23 — {t('freq.dotTitle')}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-800">
                    <span>{t('settings.irFwhm')}</span>
                    <span className="font-mono tabular-nums text-[#1D4ED8]">
                      {draft.irFwhm} {t('unit.cm1')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={150}
                    step={2}
                    value={draft.irFwhm}
                    onChange={(e) => patch('irFwhm', Number.parseInt(e.target.value, 10))}
                    className="w-full mt-2"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-800">
                  {t('settings.secSpectra')} (UV-Vis)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {t('settings.uvBroadUnit')}
                    </label>
                    <select
                      value={draft.uvVisBroadeningUnit}
                      onChange={(e) =>
                        patch('uvVisBroadeningUnit', e.target.value as UvVisBroadeningUnit)
                      }
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="ev">{t('unit.ev')}</option>
                      <option value="nm">{t('unit.nm')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {t('settings.uvXAxis')}
                    </label>
                    <select
                      value={draft.uvVisXAxis}
                      onChange={(e) => patch('uvVisXAxis', e.target.value as UvVisXAxis)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="nm">{t('uvModal.xAxisNm')}</option>
                      <option value="ev">{t('uvModal.xAxisEv')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {t('settings.uvYAxis')}
                    </label>
                    <select
                      value={draft.uvVisYAxis}
                      onChange={(e) => patch('uvVisYAxis', e.target.value as UvVisYAxis)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="eps">ε, {t('unit.lmolcm')}</option>
                      <option value="fosc">f_osc</option>
                      <option value="norm">{t('uvModal.scaleNorm')}</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>{t('settings.uvFwhmEv')}</span>
                      <span className="font-mono tabular-nums text-[#1D4ED8]">
                        {draft.uvVisFwhmEv.toFixed(2)} {t('unit.ev')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1.5}
                      step={0.01}
                      value={draft.uvVisFwhmEv}
                      onChange={(e) => patch('uvVisFwhmEv', Number.parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>{t('settings.uvFwhmNm')}</span>
                      <span className="font-mono tabular-nums text-[#1D4ED8]">
                        {draft.uvVisFwhmNm} {t('unit.nm')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={100}
                      step={1}
                      value={draft.uvVisFwhmNm}
                      onChange={(e) => patch('uvVisFwhmNm', Number.parseInt(e.target.value, 10))}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDraft(getFactorySettings())}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('settings.resetFactory')}
            </button>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={applyNow}
                onChange={(e) => setApplyNow(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#1D4ED8]"
              />
              {t('settings.applyNow')}
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft, applyNow);
                onClose();
              }}
              className="rounded-md bg-[#1D4ED8] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              {t('settings.saveBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
