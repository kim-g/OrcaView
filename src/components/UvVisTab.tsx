import React, { useMemo, useState } from 'react';
import {
  ClipboardCopy,
  FileSpreadsheet,
  FileText,
  LineChart,
} from 'lucide-react';
import {
  DecimalSeparator,
  MoleculeDataset,
  UvVisBroadeningUnit,
  UvVisXAxis,
  UvVisYAxis,
} from '../types/quantum';
import {
  formatContributionsSummary,
  formatTransitionsCsvBlob,
  formatTransitionsTsv,
  generateTransitionsXlsxBlob,
  sanitizeFileName,
  triggerDownload,
} from '../utils/exporters';
import {
  computeAutoUvVisRange,
  computeUvVisSpectrum,
} from './UvVisSpectrumModal';

interface UvVisTabProps {
  dataset: MoleculeDataset;
  decimalSeparator: DecimalSeparator;
  onDecimalSeparatorChange: (sep: DecimalSeparator) => void;
  broadeningUnit: UvVisBroadeningUnit;
  onBroadeningUnitChange: (u: UvVisBroadeningUnit) => void;
  fwhmEv: number;
  onFwhmEvChange: (v: number) => void;
  fwhmNm: number;
  onFwhmNmChange: (v: number) => void;
  xAxis: UvVisXAxis;
  yAxis: UvVisYAxis;
  onOpenSpectrumModal: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const UvVisTab: React.FC<UvVisTabProps> = ({
  dataset,
  decimalSeparator,
  onDecimalSeparatorChange,
  broadeningUnit,
  onBroadeningUnitChange,
  fwhmEv,
  onFwhmEvChange,
  fwhmNm,
  onFwhmNmChange,
  xAxis,
  yAxis,
  onOpenSpectrumModal,
  onNotify,
}) => {
  const [hideDark, setHideDark] = useState(false);
  const [spinFilter, setSpinFilter] = useState<'all' | 'singlet' | 'triplet'>('all');
  const [busyXlsx, setBusyXlsx] = useState(false);

  const allTransitions = dataset.electronicTransitions ?? [];
  const hasTriplets = useMemo(
    () => allTransitions.some((t) => t.multiplicity === 3),
    [allTransitions]
  );

  const visibleTransitions = useMemo(
    () =>
      allTransitions.filter((t) => {
        if (hideDark && t.fOsc < 0.001) return false;
        if (spinFilter === 'singlet' && t.multiplicity !== 1) return false;
        if (spinFilter === 'triplet' && t.multiplicity !== 3) return false;
        return true;
      }),
    [allTransitions, hideDark, spinFilter]
  );

  const summary = useMemo(() => {
    if (allTransitions.length === 0) return null;
    const brightest = allTransitions.reduce(
      (best, cur) => (cur.fOsc > best.fOsc ? cur : best),
      allTransitions[0]
    );
    const s1 =
      allTransitions.find((t) => t.multiplicity === 1 && t.stateNumber === 1) ??
      allTransitions[0];
    const singlets = allTransitions.filter((t) => t.multiplicity === 1).length;
    const triplets = allTransitions.filter((t) => t.multiplicity === 3).length;
    return { brightest, s1, singlets, triplets };
  }, [allTransitions]);

  const preview = useMemo(() => {
    const active = allTransitions.filter((t) => t.fOsc > 0);
    if (active.length === 0) return null;
    const { minX, maxX } = computeAutoUvVisRange(
      active,
      xAxis,
      broadeningUnit,
      fwhmEv,
      fwhmNm
    );
    const sp = computeUvVisSpectrum(
      active,
      minX,
      maxX,
      xAxis,
      yAxis,
      broadeningUnit,
      fwhmEv,
      fwhmNm,
      220
    );
    const w = 300;
    const h = 76;
    const padX = 6;
    const padT = 8;
    const padB = 14;
    const d = sp.xs
      .map((x, i) => {
        const t = (x - minX) / Math.max(maxX - minX, 1e-6);
        const px = padX + t * (w - padX * 2);
        const py = padT + (1 - sp.ys[i] / (sp.maxY * 1.1)) * (h - padT - padB);
        return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
    const sticks = active
      .filter((tr) => {
        const xv = xAxis === 'nm' ? tr.wavelengthNm : tr.energyEv;
        return xv >= minX && xv <= maxX;
      })
      .map((tr) => {
        const xv = xAxis === 'nm' ? tr.wavelengthNm : tr.energyEv;
        const px = padX + ((xv - minX) / Math.max(maxX - minX, 1e-6)) * (w - padX * 2);
        const py = padT + (1 - tr.fOsc / (sp.maxFOsc * 1.15)) * (h - padT - padB);
        return { key: tr.index, px, py, base: h - padB };
      });
    return { d, sticks, minX, maxX };
  }, [allTransitions, xAxis, yAxis, broadeningUnit, fwhmEv, fwhmNm]);

  if (allTransitions.length === 0) {
    return (
      <div className="py-8 text-center space-y-2">
        <p className="text-xs font-semibold text-slate-700">
          Переходы TD-DFT не найдены
        </p>
        <p className="text-xs text-slate-500 leading-relaxed">
          Загрузите файл ORCA <code>.out</code> с расчётом <code>%tddft</code> (TD-DFT / TDA / CIS),
          содержащий таблицу{' '}
          <code>ABSORPTION SPECTRUM VIA TRANSITION ELECTRIC DIPOLE MOMENTS</code>.
        </p>
      </div>
    );
  }

  const handleCopyExcel = async () => {
    try {
      const tsv = formatTransitionsTsv(visibleTransitions, decimalSeparator);
      await navigator.clipboard.writeText(tsv);
      onNotify(
        `Скопировано ${visibleTransitions.length} переходов для Excel (разделитель «${decimalSeparator}»).`,
        'success'
      );
    } catch {
      onNotify('Не удалось скопировать таблицу в буфер обмена.', 'error');
    }
  };

  const handleDownloadCsv = () => {
    const blob = formatTransitionsCsvBlob(visibleTransitions, decimalSeparator);
    triggerDownload(blob, `${sanitizeFileName(dataset.name)}_uvvis.csv`);
    onNotify('Таблица переходов сохранена в .csv.', 'success');
  };

  const handleDownloadXlsx = async () => {
    setBusyXlsx(true);
    try {
      const blob = await generateTransitionsXlsxBlob(
        visibleTransitions,
        dataset.name,
        dataset.tdDftMethod ?? dataset.method
      );
      triggerDownload(blob, `${sanitizeFileName(dataset.name)}_uvvis.xlsx`);
      onNotify('Таблица переходов сохранена в Excel (.xlsx).', 'success');
    } catch {
      onNotify('Ошибка генерации .xlsx файла.', 'error');
    } finally {
      setBusyXlsx(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact TD-DFT summary */}
      {summary && (
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              λ_max ({summary.brightest.label})
            </div>
            <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-0.5">
              {summary.brightest.wavelengthNm.toFixed(1)} нм
            </div>
            <div className="font-mono tabular-nums text-[10px] text-slate-500">
              {summary.brightest.energyEv.toFixed(2)} эВ · f = {summary.brightest.fOsc.toFixed(4)}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Нижний ({summary.s1.label})
            </div>
            <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 mt-0.5">
              {summary.s1.wavelengthNm.toFixed(1)} нм
            </div>
            <div className="font-mono tabular-nums text-[10px] text-slate-500">
              {summary.s1.energyEv.toFixed(2)} эВ · f = {summary.s1.fOsc.toFixed(4)}
            </div>
          </div>
        </div>
      )}

      {/* Compact UV-Vis Spectrum spark preview */}
      {preview && (
        <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              UV-Vis спектр (Гаусс)
            </span>
            <button
              type="button"
              onClick={onOpenSpectrumModal}
              className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              <LineChart className="h-3 w-3" />
              Открыть график
            </button>
          </div>
          <svg
            viewBox="0 0 300 76"
            className="w-full h-auto block rounded border border-slate-200 bg-white cursor-pointer"
            onClick={onOpenSpectrumModal}
            role="img"
            aria-label="Превью UV-Vis спектра"
          >
            {preview.sticks.map((s) => (
              <line
                key={s.key}
                x1={s.px.toFixed(1)}
                y1={s.base}
                x2={s.px.toFixed(1)}
                y2={s.py.toFixed(1)}
                stroke="#64748B"
                strokeWidth="0.9"
                strokeOpacity="0.55"
              />
            ))}
            <path d={preview.d} fill="none" stroke="#1D4ED8" strokeWidth="1.5" />
            <text x="6" y="72" className="fill-slate-400 text-[8px] font-mono">
              {preview.minX}
            </text>
            <text x="294" y="72" textAnchor="end" className="fill-slate-400 text-[8px] font-mono">
              {preview.maxX} {xAxis === 'nm' ? 'нм' : 'эВ'}
            </text>
          </svg>
          <div className="flex items-center gap-1.5 text-[11px]">
            <div className="inline-flex p-0.5 bg-slate-200/70 rounded text-[10px] font-mono shrink-0">
              <button
                type="button"
                onClick={() => onBroadeningUnitChange('ev')}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  broadeningUnit === 'ev'
                    ? 'bg-white text-slate-900 font-semibold shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                эВ
              </button>
              <button
                type="button"
                onClick={() => onBroadeningUnitChange('nm')}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  broadeningUnit === 'nm'
                    ? 'bg-white text-slate-900 font-semibold shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                нм
              </button>
            </div>
            {broadeningUnit === 'ev' ? (
              <>
                <input
                  type="range"
                  min={0.05}
                  max={1.5}
                  step={0.01}
                  value={fwhmEv}
                  onChange={(e) => onFwhmEvChange(Number.parseFloat(e.target.value))}
                  className="flex-1 accent-[#1D4ED8]"
                />
                <span className="font-mono tabular-nums text-slate-700 w-14 text-right">
                  {fwhmEv.toFixed(2)} эВ
                </span>
              </>
            ) : (
              <>
                <input
                  type="range"
                  min={2}
                  max={100}
                  step={1}
                  value={fwhmNm}
                  onChange={(e) => onFwhmNmChange(Number.parseInt(e.target.value, 10))}
                  className="flex-1 accent-[#1D4ED8]"
                />
                <span className="font-mono tabular-nums text-slate-700 w-14 text-right">
                  {fwhmNm.toFixed(0)} нм
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Table export toolbar with shared decimal separator (. / ,) */}
      <div className="space-y-2 pt-1 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">Экспорт переходов</span>
          <div className="inline-flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500">Дроби:</span>
            <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => onDecimalSeparatorChange(',')}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  decimalSeparator === ','
                    ? 'bg-white text-slate-900 font-semibold shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Запятая (русский Excel, разделитель CSV: ;)"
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
                title="Точка (международный формат, разделитель CSV: ,)"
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
            title="Скопировать в буфер обмена (TSV) для вставки в Excel"
          >
            <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            title="Сохранить в CSV (UTF-8 BOM)"
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            CSV
          </button>
          <button
            type="button"
            disabled={busyXlsx}
            onClick={handleDownloadXlsx}
            className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            title="Сохранить в книгу Microsoft Excel (.xlsx)"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            XLSX
          </button>
        </div>
      </div>

      {/* Transitions table */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <span className="font-semibold text-slate-800">
            Переходы ({visibleTransitions.length})
          </span>
          <div className="flex items-center gap-2">
            {hasTriplets && (
              <select
                value={spinFilter}
                onChange={(e) =>
                  setSpinFilter(e.target.value as 'all' | 'singlet' | 'triplet')
                }
                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-700"
              >
                <option value="all">Все спины</option>
                <option value="singlet">Синглеты</option>
                <option value="triplet">Триплеты</option>
              </select>
            )}
            <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={hideDark}
                onChange={(e) => setHideDark(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              f ≥ 0.001
            </label>
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200">
          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-1.5 px-1.5 text-left font-medium">Перех.</th>
                <th className="py-1.5 px-1 text-right font-medium">λ, нм</th>
                <th className="py-1.5 px-1 text-right font-medium">E, эВ</th>
                <th className="py-1.5 px-1 text-right font-medium">f_osc</th>
                <th className="py-1.5 px-1.5 text-left font-medium">МО</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTransitions.map((t) => {
                const topMo = t.contributions[0];
                const fullMo = formatContributionsSummary(t, {
                  maxItems: 4,
                  includeRaw: true,
                });
                const isBright = t.fOsc >= 0.05;
                const isTriplet = t.multiplicity === 3;
                return (
                  <tr
                    key={t.index}
                    title={`${t.rawTransition} | D² = ${t.dSquared.toFixed(4)} a.u.² | ${fullMo}`}
                    className={
                      isTriplet
                        ? 'text-amber-900 bg-amber-50/40 hover:bg-amber-50'
                        : isBright
                        ? 'bg-blue-50/50 text-slate-900 font-medium hover:bg-blue-50'
                        : t.fOsc < 0.001
                        ? 'text-slate-400 hover:bg-slate-50'
                        : 'text-slate-700 hover:bg-slate-50'
                    }
                  >
                    <td className="py-1 px-1.5 whitespace-nowrap">{t.label}</td>
                    <td className="py-1 px-1 text-right">{t.wavelengthNm.toFixed(1)}</td>
                    <td className="py-1 px-1 text-right">{t.energyEv.toFixed(2)}</td>
                    <td className="py-1 px-1 text-right">{t.fOsc.toFixed(4)}</td>
                    <td className="py-1 px-1.5 text-[10px] text-slate-600 truncate max-w-[82px]">
                      {topMo ? `${topMo.shortLabel} ${Math.round(topMo.weight * 100)}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="text-[10px] text-slate-400 font-mono">
          {dataset.tdDftMethod ?? 'TD-DFT'} · диполь:{' '}
          {dataset.tdDftDipoleType === 'velocity' ? 'velocity' : 'electric'} · наведите на строку для всех МО
        </div>
      </div>
    </div>
  );
};
