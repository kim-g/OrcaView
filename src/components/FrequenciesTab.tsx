import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  FileText,
  LineChart,
} from 'lucide-react';
import { DecimalSeparator, MoleculeDataset } from '../types/quantum';
import {
  formatFrequenciesCsvBlob,
  formatFrequenciesTsv,
  generateFrequenciesXlsxBlob,
  sanitizeFileName,
  triggerDownload,
} from '../utils/exporters';
import { computeGaussianSpectrum } from './IrSpectrumModal';

interface FrequenciesTabProps {
  dataset: MoleculeDataset;
  decimalSeparator: DecimalSeparator;
  onDecimalSeparatorChange: (sep: DecimalSeparator) => void;
  irFwhm: number;
  onIrFwhmChange: (v: number) => void;
  onOpenSpectrumModal: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const FrequenciesTab: React.FC<FrequenciesTabProps> = ({
  dataset,
  decimalSeparator,
  onDecimalSeparatorChange,
  irFwhm,
  onIrFwhmChange,
  onOpenSpectrumModal,
  onNotify,
}) => {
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
          Частоты колебаний не найдены
        </p>
        <p className="text-xs text-slate-500 leading-relaxed">
          Загрузите файл ORCA <code>.out</code> с расчётом гессиана (<code>!Freq</code> или{' '}
          <code>!NumFreq</code>), содержащий секцию <code>VIBRATIONAL FREQUENCIES</code>.
        </p>
      </div>
    );
  }

  const handleCopyExcel = async () => {
    try {
      const tsv = formatFrequenciesTsv(visibleModes, decimalSeparator);
      await navigator.clipboard.writeText(tsv);
      onNotify(
        `Скопировано ${visibleModes.length} строк для Excel (разделитель «${decimalSeparator}»).`,
        'success'
      );
    } catch {
      onNotify('Не удалось скопировать таблицу в буфер обмена.', 'error');
    }
  };

  const handleDownloadCsv = () => {
    const blob = formatFrequenciesCsvBlob(visibleModes, decimalSeparator);
    triggerDownload(blob, `${sanitizeFileName(dataset.name)}_frequencies.csv`);
    onNotify('Таблица частот сохранена в .csv.', 'success');
  };

  const handleDownloadXlsx = async () => {
    setBusyXlsx(true);
    try {
      const blob = await generateFrequenciesXlsxBlob(
        visibleModes,
        dataset.name,
        dataset.method
      );
      triggerDownload(blob, `${sanitizeFileName(dataset.name)}_frequencies.xlsx`);
      onNotify('Таблица частот сохранена в Excel (.xlsx).', 'success');
    } catch {
      onNotify('Ошибка генерации .xlsx файла.', 'error');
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
              Внимание: отрицательные частоты (&lt; −50 см⁻¹): {severeImaginary.length} шт.
            </span>
          </div>
          <p className="ml-6 font-mono tabular-nums text-[11px] text-rose-800">
            {severeImaginary.map((m) => `${m.freqCm1.toFixed(1)} см⁻¹ (#${m.mode})`).join(', ')}
          </p>
          <p className="ml-6 text-[11px] text-rose-700 leading-snug">
            Структура не является истинным минимумом ППЭ (переходное состояние или седловая точка).
          </p>
        </div>
      ) : minorImaginary.length > 0 ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">
              Значимых мнимых частот (&lt; −50 см⁻¹) нет
            </div>
            <div className="text-[11px] text-amber-800 font-mono tabular-nums mt-0.5">
              Мелкий шум ({minorImaginary.length}):{' '}
              {minorImaginary.map((m) => `${m.freqCm1.toFixed(1)}`).join(', ')} см⁻¹
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          <span>
            Мнимых частот нет · {dataset.freqMethod === 'numfreq' ? 'NumFreq' : 'Freq'}
          </span>
        </div>
      )}

      {/* Compact Gaussian IR Spectrum preview card */}
      {previewPath && (
        <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">ИК-спектр (Гаусс)</span>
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
            aria-label="Превью ИК-спектра"
          >
            <path d={previewPath.d} fill="none" stroke="#1D4ED8" strokeWidth="1.4" />
            <text x="6" y="72" className="fill-slate-400 text-[8px] font-mono">
              {previewPath.maxX}
            </text>
            <text x="294" y="72" textAnchor="end" className="fill-slate-400 text-[8px] font-mono">
              {previewPath.minX} cm⁻¹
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
            <span className="font-mono tabular-nums text-slate-700 w-14 text-right">
              {irFwhm} см⁻¹
            </span>
          </div>
        </div>
      )}

      {/* Export toolbar with decimal separator switcher (. / ,) */}
      <div className="space-y-2 pt-1 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">Экспорт таблицы</span>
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

      {/* Frequencies Table */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">
            Частоты ({visibleModes.length})
          </span>
          {allModes.some((m) => m.isZeroMode) && (
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={hideZeroModes}
                onChange={(e) => setHideZeroModes(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              Скрыть T/R (0)
            </label>
          )}
        </div>

        <div className="max-h-72 overflow-y-auto rounded-md border border-slate-200">
          <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-1.5 px-2 text-left font-medium">#</th>
                <th className="py-1.5 px-1.5 text-right font-medium">ν, см⁻¹</th>
                <th className="py-1.5 px-1.5 text-right font-medium">Int</th>
                <th className="py-1.5 px-2 text-right font-medium">ε</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleModes.map((m) => {
                const isSevere = m.freqCm1 < -50;
                const isMinor = m.isImaginary && !isSevere;
                return (
                  <tr
                    key={m.mode}
                    className={
                      isSevere
                        ? 'bg-rose-50 text-rose-900 font-semibold'
                        : isMinor
                        ? 'bg-amber-50/70 text-amber-900'
                        : m.isZeroMode
                        ? 'text-slate-400'
                        : 'text-slate-700 hover:bg-slate-50'
                    }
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
          Int: км/моль · ε: л/(моль·см) · в XLSX/CSV также включён T²
        </div>
      </div>
    </div>
  );
};
