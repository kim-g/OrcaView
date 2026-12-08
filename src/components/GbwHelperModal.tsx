import React, { useState } from 'react';
import { Check, Copy, Download, Terminal, X } from 'lucide-react';
import { GbwInspectionInfo } from '../types/quantum';

interface GbwHelperModalProps {
  open: boolean;
  info: GbwInspectionInfo | null;
  onClose: () => void;
}

export const GbwHelperModal: React.FC<GbwHelperModalProps> = ({ open, info, onClose }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const base = info?.baseName || 'molecule';
  const commands = [
    {
      id: 'json',
      title: '1. Рекомендуется (ORCA 6.0+): экспорт в JSON через orca_2json',
      desc: 'Официальная утилита ORCA 6 — сохраняет координаты, полный базис GTO и матрицу коэффициентов всех МО.',
      cmd: `orca_2json ${base}.gbw -json`,
    },
    {
      id: 'molden',
      title: '2. Альтернатива: экспорт в Molden через orca_2mkl',
      desc: 'Создаёт текстовый файл .molden.input, который поддерживается OrcaView напрямую.',
      cmd: `orca_2mkl ${base} -molden`,
    },
    {
      id: 'cube',
      title: '3. Готовая 3D-сетка орбитали: Gaussian .cube через orca_plot',
      desc: 'Позволяет сохранить отдельную орбиталь с заданной сеткой и сразу открыть её в OrcaView.',
      cmd: `orca_plot ${base}.gbw -i`,
    },
    {
      id: 'out',
      title: '4. Печать орбиталей прямо в .out при запуске расчёта ORCA',
      desc: 'Добавьте ключевые слова в строку ввода (.inp) — тогда .out откроется с 3D-орбиталями без конвертации.',
      cmd: `! B3LYP def2-TZVP Opt PrintBasis PrintMOs`,
    },
  ];

  const copyCmd = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const downloadBatScript = () => {
    const bat = [
      '@echo off',
      'chcp 65001 >nul',
      'if "%~1"=="" (',
      '  echo Перетащите файл .gbw из ORCA 6 на этот скрипт.',
      '  pause',
      '  exit /b 1',
      ')',
      'set "INPUT=%~1"',
      'set "BASE=%~dpn1"',
      'echo [OrcaView] Конвертация "%INPUT%" с помощью orca_2json...',
      'orca_2json "%INPUT%" -json',
      'if errorlevel 1 (',
      '  echo orca_2json не найден или вернул ошибку, пробуем orca_2mkl...',
      '  orca_2mkl "%BASE%" -molden',
      ') else (',
      '  echo Готово! Откройте "%BASE%.json" в OrcaView.',
      ')',
      'pause',
      '',
    ].join('\r\n');
    const blob = new Blob([bat], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orca6_gbw_to_orcaview.bat';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-xl flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-5 w-5 text-[#1D4ED8] shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Работа с бинарными файлами .gbw (ORCA 6.0.0+)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Официальная спецификация бинарного .gbw закрыта разработчиками ORCA.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {info && (
            <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 text-xs space-y-1 font-mono">
              <div className="font-sans font-semibold text-slate-800">
                Инспекция файла: {info.fileName}
              </div>
              <div className="text-slate-600 tabular-nums">
                Размер: {(info.fileSizeBytes / 1024).toFixed(1)} КБ · Заголовок: {info.headerMagicHex.slice(0, 23)}…
              </div>
              {info.detectedHints.length > 0 && (
                <div className="text-slate-600">
                  Найденные метки: {info.detectedHints.join(' · ')}
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-slate-600 leading-relaxed">
            Чтобы гарантировать точный рендер орбиталей без ошибок смещения между версиями ORCA 6.0.x,
            конвертируйте <code>.gbw</code> штатной утилитой из папки ORCA и перетащите полученный файл
            в окно OrcaView (при открытом <code>.out</code> данные автоматически объединятся).
          </p>

          <div className="space-y-3">
            {commands.map((c) => (
              <div key={c.id} className="rounded-md border border-slate-200 p-3 space-y-1.5">
                <div className="text-xs font-semibold text-slate-800">{c.title}</div>
                <div className="text-[11px] text-slate-500">{c.desc}</div>
                <div className="flex items-center justify-between gap-2 rounded bg-slate-900 px-3 py-2 text-xs font-mono text-slate-100">
                  <code className="truncate">{c.cmd}</code>
                  <button
                    type="button"
                    onClick={() => copyCmd(c.id, c.cmd)}
                    className="inline-flex items-center gap-1 text-[11px] font-sans text-slate-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {copiedKey === c.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Скопировано
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Копировать
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC]">
          <button
            type="button"
            onClick={downloadBatScript}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#1D4ED8]" />
            Скачать Windows .bat (Drag &amp; Drop)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
