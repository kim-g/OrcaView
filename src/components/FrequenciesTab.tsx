import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  FileText,
  LineChart,
  MoveUpRight,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import {
  DecimalSeparator,
  MoleculeDataset,
  VibrationalMode,
  VibrationAmplitudeMode,
} from '../types/quantum';
import {
  formatFrequenciesCsvBlob,
  formatFrequenciesTsv,
  generateFrequenciesXlsxBlob,
  sanitizeFileName,
  triggerDownload,
} from '../utils/exporters';
import { computeGaussianSpectrum } from './IrSpectrumModal';
import { useI18n } from '../i18n';
import { ExportLangChip } from './LanguageSwitcher';

interface FrequenciesTabProps {
  dataset: MoleculeDataset;
  decimalSeparator: DecimalSeparator;
  onDecimalSeparatorChange: (sep: DecimalSeparator) => void;
  irFwhm: number;
  onIrFwhmChange: (v: number) => void;
  onOpenSpectrumModal: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  selectedVibModeIndex: number | null;
  onSelectVibMode: (mode: VibrationalMode | null) => void;
  vibPlaying: boolean;
  onToggleVibPlaying: () => void;
  vibAmplitudeMode: VibrationAmplitudeMode;
  onVibAmplitudeModeChange: (m: VibrationAmplitudeMode) => void;
  vibScale: number;
  onVibScaleChange: (s: number) => void;
  vibStaticArrows: boolean;
  onToggleVibStaticArrows: () => void;
}

export const FrequenciesTab: React.FC<FrequenciesTabProps> = ({
  dataset,
  decimalSeparator,
  onDecimalSeparatorChange,
  irFwhm,
  onIrFwhmChange,
  onOpenSpectrumModal,
  onNotify,
  selectedVibModeIndex,
  onSelectVibMode,
  vibPlaying,
  onToggleVibPlaying,
  vibAmplitudeMode,
  onVibAmplitudeModeChange,
  vibScale,
  onVibScaleChange,
  vibStaticArrows,
  onToggleVibStaticArrows,
}) => {
  const { t, exportLocale } = useI18n();
  const [hideZeroModes, setHideZeroModes] = useState(true);
  const [busyXlsx, setBusyXlsx] = useState(false);

  const allModes = dataset.frequencies ?? [];
  const visibleModes = useMemo(
    () => (hideZeroModes ? allModes.filter((m) => !m.isZeroMode) : allModes),
    [allModes, hideZeroModes]
  );

  const severeImaginary = useMemo(
    () => allModes.filter((m) => m.freqCm1 < -50),
    [allModes]
  );
  const minorImaginary = useMemo(
    () => allModes.filter((m) => m.isImaginary && m.freqCm1 >= -50),
    [allModes]
  );

  // Compact IR spectrum spark-preview (4000 -> 400 cm^-1, downward peaks)
  const previewPath = useMemo(() => {
    const active = allModes.filter((m) => !m.isZeroMode);
    if (active.length === 0) return null;
    const minFreq = Math.min(...active.map((m) => m.freqCm1));
    const maxFreq = Math.max(...active.map((m) => m.freqCm1));
    const minX = minFreq < 0 ? Math.floor((minFreq - 80) / 100) * 100 : 400;
    const maxX = Math.max(4000, Math.ceil((maxFreq + 120) / 200) * 200);
    const sp = computeGaussianSpectrum(active, minX, maxX, irFwhm, 220);
    const w = 300;
    const h = 76;
    const padX = 6;
    const padY = 6;
    const d = sp.xs
      .map((x, i) => {
        const t = (x - minX) / Math.max(maxX - minX, 1);
        const px = padX + (1 - t) * (w - padX * 2);
        const py = padY + (sp.ys[i] / (sp.maxY * 1.1)) * (h - padY * 2);
        return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
    return { d, minX, maxX };
  }, [allModes, irFwhm]);

  if (allModes.length === 0) {
    return (
      <div className="py-8 text-center space-y-2">
        <p className="text-xs font-semibold text-slate-700">
          {t('freq.emptyTitle')}
        </p>
        <p className="text-xs text-slate-500 leading-relaxed">
          {t('freq.emptyDesc')}
        </p>
      </div>
    );
  }

  const handleCopyExcel = async () => {
    try {
      const tsv = formatFrequenciesTsv(visibleModes, decimalSeparator, exportLocale);
      await navigator.clipboard.writeText(tsv);
      onNotify(
        t('toast.freqCopied', { count: visibleModes.length, sep: decimalSeparator }),
        'success'
      );
    } catch {
      onNotify(t('toast.tableCopyFailed'), 'error');
    }
  };

  const handleDownloadCsv = () => {
    const blob = formatFrequenciesCsvBlob(visibleModes, decimalSeparator, exportLocale);
    triggerDownload(blob, `${sanitizeFileName(dataset.name)}_frequencies.csv`);
    onNotify(t('toast.freqCsvSaved'), 'success');
  };

  const handleDownloadXlsx = async () => {
    setBusyXlsx(true);
    try {
      const blob = await generateFrequenciesXlsxBlob(
        visibleModes,
        dataset.name,
        dataset.method,
        exportLocale
      );
      triggerDownload(blob, `${sanitizeFileName(dataset.name)}_frequencies.xlsx`);
      onNotify(t('toast.freqXlsxSaved'), 'success');
    } catch {
      onNotify(t('toast.xlsxError'), 'error');
    } finally {
      setBusyXlsx(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Imaginary frequency check banner (explicit warning for |ν| > 50 cm^-1) */}
      {severeImaginary.length > 0 ? (
        <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900 space-y-1">
          <div className="flex items-start gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <span>
              {t('freq.severeTitle', { count: severeImaginary.length })}
            </span>
          </div>
          <p className="ml-6 font-mono tabular-nums text-[11px] text-rose-800">
            {severeImaginary.map((m) => `${m.freqCm1.toFixed(1)} ${t('unit.cm1')} (#${m.mode})`).join(', ')}
          </p>
          <p className="ml-6 text-[11px] text-rose-700 leading-snug">
            {t('freq.severeDesc')}
          </p>
        </div>
      ) : minorImaginary.length > 0 ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">
              {t('freq.minorTitle')}
            </div>
            <div className="text-[11px] text-amber-800 font-mono tabular-nums mt-0.5">
              {t('freq.minorNoise', { count: minorImaginary.length })}{' '}
              {minorImaginary.map((m) => `${m.freqCm1.toFixed(1)}`).join(', ')} {t('unit.cm1')}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>
            {t('freq.noneImag')} · {dataset.freqMethod === 'numfreq' ? 'NumFreq' : 'Freq'}
          </span>
        </div>
      )}

      {/* Compact Gaussian IR Spectrum preview card */}
      {previewPath && (
        <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 truncate">{t('freq.previewTitle')}</span>
            <button
              type="button"
              onClick={onOpenSpectrumModal}
              className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap shrink-0"
            >
              <LineChart className="h-3 w-3" />
              {t('freq.openChart')}
            </button>
          </div>
          <svg
            viewBox="0 0 300 76"
            className="w-full h-auto block rounded border border-slate-200 bg-white cursor-pointer"
            onClick={onOpenSpectrumModal}
            role="img"
            aria-label={t('freq.previewAria')}
          >
            <path d={previewPath.d} fill="none" stroke="#1D4ED8" strokeWidth="1.4" />
            <text x="6" y="72" className="fill-slate-400 text-[8px] font-mono">
              {previewPath.maxX}
            </text>
            <text x="294" y="72" textAnchor="end" className="fill-slate-400 text-[8px] font-mono">
              {previewPath.minX} {t('unit.cm1')}
            </text>
          </svg>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-500 whitespace-nowrap">FWHM:</span>
            <input
              type="range"
              min={4}
              max={150}
              step={1}
              value={irFwhm}
              onChange={(e) => onIrFwhmChange(Number.parseInt(e.target.value, 10))}
              className="flex-1"
            />
            <span className="font-mono tabular-nums text-slate-700 w-16 text-right whitespace-nowrap">
              {irFwhm} {t('unit.cm1')}
            </span>
          </div>
        </div>
      )}

      {/* Export toolbar with decimal separator switcher (. / ,) & publication EN chip */}
      <div className="space-y-2 pt-1 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-800">{t('freq.exportTitle')}</span>
            <ExportLangChip />
          </div>
          <div className="inline-flex items-center gap-1">
            <span className="text-[11px] text-slate-500">{t('freq.decimals')}</span>
            <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => onDecimalSeparatorChange(',')}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  decimalSeparator === ','
                    ? 'bg-white text-slate-900 font-semibold shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title={t('freq.commaTitle')}
              >
                1,23
              </button>
              <button
                type="button"
                onClick={() => onDecimalSeparatorChange('.')}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  decimalSeparator === '.'
                    ? 'bg-white text-slate-900 font-semibold shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title={t('freq.dotTitle')}
              >
                1.23
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={handleCopyExcel}
            className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            title={t('freq.copyExcelTitle')}
          >
            <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            title={t('freq.csvTitle')}
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            CSV
          </button>
          <button
            type="button"
            disabled={busyXlsx}
            onClick={handleDownloadXlsx}
            className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            title={t('freq.xlsxTitle')}
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            XLSX
          </button>
        </div>
      </div>

      {/* 3D Normal-Mode Vibration Controls (directly above the frequency table) */}
      <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800">{t('vib.title')}</span>
          {selectedVibModeIndex !== null && (
            <button
              type="button"
              onClick={() => onSelectVibMode(null)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              title={t('vib.stopTitle')}
            >
              <Square className="h-3 w-3" />
              {t('common.reset')}
            </button>
          )}
        </div>

        {(() => {
          const activeMode =
            selectedVibModeIndex !== null
              ? allModes.find((m) => m.mode === selectedVibModeIndex) ?? null
              : null;
          const anyHasVecs = allModes.some((m) => m.displacements && m.displacements.length > 0);
          if (!activeMode) {
            return (
              <p className="text-[11px] text-slate-500 leading-snug">
                {anyHasVecs ? t('vib.pickHint') : t('vib.noVectorsHint')}
              </p>
            );
          }

          const hasVecs = Boolean(activeMode.displacements && activeMode.displacements.length > 0);
          const isImag = activeMode.freqCm1 < -0.01;
          if (!hasVecs) {
            return (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono tabular-nums font-semibold text-slate-900">
                  {t('vib.activeMode')} #{activeMode.mode}: {activeMode.freqCm1.toFixed(2)} {t('unit.cm1')}
                </div>
                <p className="text-[11px] text-amber-800 leading-snug">{t('vib.noVectorsHint')}</p>
              </div>
            );
          }

          return (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600">
                  {t('vib.activeMode')} #{activeMode.mode}
                  {isImag ? ` · ${t('vib.imaginaryShort')}` : ''}
                </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    isImag ? 'text-rose-700' : 'text-[#1D4ED8]'
                  }`}
                >
                  {activeMode.freqCm1.toFixed(2)} {t('unit.cm1')}
                </span>
              </div>

              {/* Play/Pause animation & Static Publication Arrows */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleVibPlaying}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md border py-1.5 px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                    vibPlaying && !vibStaticArrows
                      ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {vibPlaying && !vibStaticArrows ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      {t('inspector.pause')}
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      {t('vib.animate')}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleVibStaticArrows}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md border py-1.5 px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                    vibStaticArrows
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  title={t('vib.arrowsPubTitle')}
                >
                  <MoveUpRight className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t('vib.arrowsShort')}</span>
                </button>
              </div>

              {/* Normalized vs Physical ~1/sqrt(|ν|) amplitude */}
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => onVibAmplitudeModeChange('normalized')}
                  className={`py-1 px-1.5 text-[10.5px] font-medium rounded transition-colors cursor-pointer truncate ${
                    vibAmplitudeMode === 'normalized'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={t('vib.modeNormTitle')}
                >
                  {t('vib.modeNorm')}
                </button>
                <button
                  type="button"
                  onClick={() => onVibAmplitudeModeChange('absolute')}
                  className={`py-1 px-1.5 text-[10.5px] font-medium rounded transition-colors cursor-pointer truncate ${
                    vibAmplitudeMode === 'absolute'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={t('vib.modeAbsTitle')}
                >
                  {t('vib.modeAbs')}
                </button>
              </div>

              {/* Amplitude scale slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">{t('vib.scaleLabel')}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-800">
                    {vibScale.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  value={vibScale}
                  onChange={(e) => onVibScaleChange(Number.parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          );
        })()}
      </div>

      {/* Frequencies Table */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">
            {t('freq.tableTitle', { count: visibleModes.length })}
          </span>
          {allModes.some((m) => m.isZeroMode) && (
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={hideZeroModes}
                onChange={(e) => setHideZeroModes(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              {t('freq.hideZero')}
            </label>
          )}
        </div>

        <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200">
          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-1.5 px-2 text-left font-medium">#</th>
                <th className="py-1.5 px-1.5 text-right font-medium">{t('freq.colNu')}</th>
                <th className="py-1.5 px-1.5 text-right font-medium">{t('freq.colInt')}</th>
                <th className="py-1.5 px-2 text-right font-medium">ε</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleModes.map((m) => {
                const isSevere = m.freqCm1 < -50;
                const isMinor = m.isImaginary && !isSevere;
                const isSelected = selectedVibModeIndex === m.mode;
                const hasVecs = Boolean(m.displacements && m.displacements.length > 0);
                return (
                  <tr
                    key={m.mode}
                    onClick={() => onSelectVibMode(isSelected ? null : m)}
                    title={hasVecs ? t('vib.rowClickTitle') : t('vib.noVectorsHint')}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                        : isSevere
                        ? 'bg-rose-50 text-rose-900 font-semibold hover:bg-rose-100/70'
                        : isMinor
                        ? 'bg-amber-50/70 text-amber-900 hover:bg-amber-100/60'
                        : m.isZeroMode
                        ? 'text-slate-400 hover:bg-slate-50'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-1 px-2 text-slate-500">{m.mode}</td>
                    <td className="py-1 px-1.5 text-right">
                      {m.freqCm1.toFixed(2)}
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {m.intensityKmMol.toFixed(2)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-500">
                      {m.eps.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="text-[10px] text-slate-400 font-mono">
          {t('freq.footnote')}
        </div>
      </div>
    </div>
  );
};
