import React, { useState } from 'react';
import { Code2, Download, X } from 'lucide-react';
import { generateCSharpProjectZip } from '../utils/csharpExport';
import { useI18n } from '../i18n';

interface CSharpExportModalProps {
  open: boolean;
  onClose: () => void;
  onDownloaded: () => void;
}

export const CSharpExportModal: React.FC<CSharpExportModalProps> = ({
  open,
  onClose,
  onDownloaded,
}) => {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await generateCSharpProjectZip();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'OrcaView-NET8-WPF.zip';
      a.click();
      URL.revokeObjectURL(url);
      onDownloaded();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Code2 className="h-5 w-5 text-[#1D4ED8] shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t('cs.title')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('cs.subtitle')}
              </p>
            </div>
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

        <div className="px-6 py-4 space-y-3 text-xs text-slate-600 leading-relaxed">
          <p>{t('cs.intro')}</p>
          <ul className="space-y-1.5 font-mono text-[11px] bg-[#F8FAFC] border border-slate-200 rounded-md p-3 text-slate-700">
            <li>• OrcaView.sln + OrcaView.csproj (x64, Release optimized)</li>
            <li>• Models/QuantumModels.cs (CODATA Eh → eV, dipole, GTO)</li>
            <li>• Models/AppSettings.cs (JSON settings profile, empty start)</li>
            <li>• Services/OrcaParser.cs (.out &amp; orca_2json .json parser)</li>
            <li>• Services/GtoEvaluator.cs (multi-threaded Parallel.For)</li>
            <li>• Services/ViewportExporter.cs (clipboard + HiDPI PNG)</li>
            <li>• MainWindow.xaml / .cs (3D viewport, Drag &amp; Drop, HOMO–LUMO)</li>
          </ul>
          <p className="text-[11px] text-slate-500">
            {t('cs.buildHint')}{' '}
            <code className="font-mono text-slate-800">dotnet run --project OrcaView -c Release</code>
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {t('common.close')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {busy ? t('cs.packing') : t('cs.download')}
          </button>
        </div>
      </div>
    </div>
  );
};
