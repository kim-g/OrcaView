import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Compass,
  MoveUpRight,
  RotateCcw,
  Ruler,
  Tag,
} from 'lucide-react';
import {
  CameraProjection,
  MoleculeStyle,
  ScreenshotBackground,
} from '../types/quantum';
import type { CameraPreset } from './MoleculeViewport';
import { useI18n } from '../i18n';

interface BottomDockProps {
  visible: boolean;
  onToggleVisible: () => void;
  moleculeStyle: MoleculeStyle;
  onMoleculeStyleChange: (s: MoleculeStyle) => void;
  showAtomLabels: boolean;
  onToggleLabels: () => void;
  showAxes: boolean;
  onToggleAxes: () => void;
  showDipole: boolean;
  onToggleDipole: () => void;
  hasDipole: boolean;
  measureMode: boolean;
  onToggleMeasure: () => void;
  cameraProjection: CameraProjection;
  onProjectionChange: (p: CameraProjection) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  screenshotBg: ScreenshotBackground;
  onScreenshotBgChange: (bg: ScreenshotBackground) => void;
  screenshotScale: 1 | 2 | 3 | 4;
  onScreenshotScaleChange: (s: 1 | 2 | 3 | 4) => void;
  onCopyScreenshot: () => void;
  onSaveScreenshot: () => void;
  isExporting: boolean;
}

export const BottomDock: React.FC<BottomDockProps> = (props) => {
  const {
    visible,
    onToggleVisible,
    moleculeStyle,
    onMoleculeStyleChange,
    showAtomLabels,
    onToggleLabels,
    showAxes,
    onToggleAxes,
    showDipole,
    onToggleDipole,
    hasDipole,
    measureMode,
    onToggleMeasure,
    cameraProjection,
    onProjectionChange,
    onCameraPreset,
    screenshotBg,
    onScreenshotBgChange,
    screenshotScale,
    onScreenshotScaleChange,
    onCopyScreenshot,
    onSaveScreenshot,
    isExporting,
  } = props;

  const { t } = useI18n();
  const [showShotOpts, setShowShotOpts] = useState(false);

  return (
    <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96%]">
      {/* Screenshot resolution / background popover (solid surface, zero backdrop-blur) */}
      {visible && showShotOpts && (
        <div className="pointer-events-auto mb-2 self-end rounded-md border border-slate-200 bg-white p-3 shadow-lg text-xs space-y-2.5 w-64">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">{t('dock.shotSettings')}</span>
            <button
              type="button"
              onClick={() => setShowShotOpts(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] text-slate-500">{t('dock.shotBg')}</div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'white', label: t('dock.bgWhite') },
                  { id: 'slate', label: t('dock.bgSlate') },
                  { id: 'transparent', label: t('dock.bgTransparent') },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onScreenshotBgChange(b.id)}
                  className={`py-1 rounded border text-[11px] font-medium cursor-pointer ${
                    screenshotBg === b.id
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] text-slate-500">{t('dock.shotScale')}</div>
            <div className="grid grid-cols-4 gap-1 font-mono tabular-nums">
              {([1, 2, 3, 4] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => onScreenshotScaleChange(sc)}
                  className={`py-1 rounded border text-[11px] font-medium cursor-pointer ${
                    screenshotScale === sc
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {sc}×
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Collapse / expand handle */}
      <button
        type="button"
        onClick={onToggleVisible}
        className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
        title={t('dock.toggleTitle')}
      >
        {visible ? (
          <>
            <ChevronDown className="h-3 w-3" />
            <span>{t('dock.hide')}</span>
          </>
        ) : (
          <>
            <ChevronUp className="h-3 w-3" />
            <span>{t('dock.panel')}</span>
          </>
        )}
      </button>

      {/* Main horizontal dock */}
      {visible && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
          {/* Molecule style segmented control */}
          <div className="inline-flex p-0.5 bg-slate-100 rounded-md">
            {(
              [
                { id: 'ball-and-stick', label: t('dock.styleBallStick') },
                { id: 'stick', label: t('dock.styleStick') },
                { id: 'cpk', label: t('dock.styleCpk') },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onMoleculeStyleChange(s.id)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  moleculeStyle === s.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* Quick visibility / tool toggles */}
          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleLabels}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                showAtomLabels
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={t('dock.labels')}
              aria-label={t('dock.labels')}
            >
              <Tag className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleAxes}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                showAxes
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={t('dock.axes')}
              aria-label={t('dock.axes')}
            >
              <Compass className="h-3.5 w-3.5" />
            </button>
            {hasDipole && (
              <button
                type="button"
                onClick={onToggleDipole}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  showDipole
                    ? 'bg-amber-50 text-[#D97706]'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
                title={t('dock.dipole')}
                aria-label={t('dock.dipole')}
              >
                <MoveUpRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMeasure}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                measureMode
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={t('dock.measure')}
              aria-label={t('dock.measureAria')}
            >
              <Ruler className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* Camera axis presets & projection */}
          <div className="inline-flex items-center gap-0.5 font-mono text-xs">
            {(['x', 'y', 'z'] as const).map((axis) => (
              <button
                key={axis}
                type="button"
                onClick={() => onCameraPreset(axis)}
                className="px-2 py-1 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 uppercase font-medium cursor-pointer"
                title={t('dock.axisView', { axis: axis.toUpperCase() })}
              >
                {axis}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onCameraPreset('reset')}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              title={t('dock.resetCamera')}
              aria-label={t('dock.resetCamera')}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onProjectionChange(
                  cameraProjection === 'perspective' ? 'orthographic' : 'perspective'
                )
              }
              className="ml-0.5 px-2 py-1 rounded-md border border-slate-200 font-sans text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap cursor-pointer"
              title={t('dock.toggleProjection')}
            >
              {cameraProjection === 'perspective' ? t('dock.persp') : t('dock.ortho')}
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 mx-0.5" aria-hidden="true" />

          {/* Screenshot actions: Clipboard + Save PNG + Options */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={isExporting}
              onClick={onCopyScreenshot}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              title={t('dock.copyShotTitle')}
            >
              <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" />
              <span>{t('dock.copyClipboard')}</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={onSaveScreenshot}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              title={t('dock.savePngTitle')}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>PNG {screenshotScale}×</span>
            </button>
            <button
              type="button"
              onClick={() => setShowShotOpts((v) => !v)}
              className={`px-1.5 py-1 rounded-md border text-[11px] font-mono cursor-pointer ${
                showShotOpts
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-slate-200 text-slate-500 hover:bg-slate-50'
              }`}
              title={t('dock.shotOptsTitle')}
            >
              ▾
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
