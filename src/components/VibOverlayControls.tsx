import React from 'react';
import { MoveUpRight, Pause, Play, X } from 'lucide-react';
import { VibrationalMode, VibrationAmplitudeMode } from '../types/quantum';
import { useI18n } from '../i18n';

interface VibOverlayControlsProps {
  visible: boolean;
  mode: VibrationalMode | null;
  playing: boolean;
  onTogglePlaying: () => void;
  amplitudeMode: VibrationAmplitudeMode;
  onAmplitudeModeChange: (m: VibrationAmplitudeMode) => void;
  scale: number;
  onScaleChange: (s: number) => void;
  staticArrows: boolean;
  onToggleStaticArrows: () => void;
  onClose: () => void;
}

export const VibOverlayControls: React.FC<VibOverlayControlsProps> = ({
  visible,
  mode,
  playing,
  onTogglePlaying,
  amplitudeMode,
  onAmplitudeModeChange,
  scale,
  onScaleChange,
  staticArrows,
  onToggleStaticArrows,
  onClose,
}) => {
  const { t } = useI18n();
  if (!visible || !mode) return null;

  const hasVectors = Boolean(mode.displacements && mode.displacements.length > 0);
  const isImag = mode.freqCm1 < -0.01;

  return (
    <div className="absolute top-4 right-4 z-20 w-[264px] rounded-md border border-slate-200 bg-white/95 p-2.5 shadow-sm select-none space-y-2">
      {/* Header: Mode # + frequency + close */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10.5px] font-medium text-slate-500 truncate">
            {t('vib.activeMode')} #{mode.mode}
            {isImag ? ` · ${t('vib.imaginaryShort')}` : ''}
          </div>
          <div
            className={`font-mono tabular-nums text-xs font-semibold ${
              isImag ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {mode.freqCm1.toFixed(2)} {t('unit.cm1')}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          title={t('vib.stopTitle')}
          aria-label={t('vib.stopTitle')}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {!hasVectors ? (
        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1.5 leading-snug">
          {t('vib.noVectorsHint')}
        </div>
      ) : (
        <>
          {/* Play/Pause + Static Publication Arrows */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onTogglePlaying}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border py-1 px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                playing && !staticArrows
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {playing && !staticArrows ? (
                <>
                  <Pause className="h-3 w-3" />
                  {t('inspector.pause')}
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  {t('vib.animate')}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleStaticArrows}
              className={`inline-flex items-center justify-center gap-1 rounded-md border py-1 px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                staticArrows
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
              title={t('vib.arrowsPubTitle')}
            >
              <MoveUpRight className="h-3 w-3 shrink-0" />
              <span className="truncate">{t('vib.arrowsShort')}</span>
            </button>
          </div>

          {/* Normalized vs Absolute (~1/sqrt(|ν|)) toggle */}
          <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded border border-slate-200">
            <button
              type="button"
              onClick={() => onAmplitudeModeChange('normalized')}
              className={`py-0.5 px-1.5 text-[10.5px] font-medium rounded transition-colors cursor-pointer truncate ${
                amplitudeMode === 'normalized'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={t('vib.modeNormTitle')}
            >
              {t('vib.modeNorm')}
            </button>
            <button
              type="button"
              onClick={() => onAmplitudeModeChange('absolute')}
              className={`py-0.5 px-1.5 text-[10.5px] font-medium rounded transition-colors cursor-pointer truncate ${
                amplitudeMode === 'absolute'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={t('vib.modeAbsTitle')}
            >
              {t('vib.modeAbs')}
            </button>
          </div>

          {/* Scale slider */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="text-slate-500">{t('vib.scaleLabel')}</span>
              <span className="font-mono tabular-nums font-medium text-slate-800">
                {scale.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.3}
              max={2.5}
              step={0.1}
              value={scale}
              onChange={(e) => onScaleChange(Number.parseFloat(e.target.value))}
              className="w-full"
            />
          </div>
        </>
      )}
    </div>
  );
};
