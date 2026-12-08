import React, { useState } from 'react';
import { Download, EyeOff, Info, Palette } from 'lucide-react';
import {
  AtomicPopulations,
  AtomOverlayMode,
  MoleculeDataset,
} from '../types/quantum';
import { useI18n } from '../i18n';
import { ExportLangChip } from './LanguageSwitcher';

interface PopulationsTabProps {
  kind: 'charges' | 'spins';
  dataset: MoleculeDataset;
  atomOverlayMode: AtomOverlayMode;
  onAtomOverlayModeChange: (mode: AtomOverlayMode) => void;
  atomOverlayColorMap: boolean;
  onToggleAtomOverlayColorMap: () => void;
  selectedAtoms: number[];
  onExportXlsx: () => Promise<void>;
}

function summarize(values?: number[]) {
  if (!values || values.length === 0) return null;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  return { min, max, sum };
}

const PopulationSection: React.FC<{
  kind: 'charges' | 'spins';
  dataset: MoleculeDataset;
  populations?: AtomicPopulations;
  atomOverlayMode: AtomOverlayMode;
  onAtomOverlayModeChange: (mode: AtomOverlayMode) => void;
  atomOverlayColorMap: boolean;
  onToggleAtomOverlayColorMap: () => void;
  selectedAtoms: number[];
  onExportXlsx: () => Promise<void>;
}> = ({
  kind,
  dataset,
  populations,
  atomOverlayMode,
  onAtomOverlayModeChange,
  atomOverlayColorMap,
  onToggleAtomOverlayColorMap,
  selectedAtoms,
  onExportXlsx,
}) => {
  const { t } = useI18n();
  const [exporting, setExporting] = useState(false);

  const hasMulliken =
    Array.isArray(populations?.mulliken) &&
    populations!.mulliken!.length === dataset.atoms.length;
  const hasLoewdin =
    Array.isArray(populations?.loewdin) &&
    populations!.loewdin!.length === dataset.atoms.length;
  const hasAny = hasMulliken || hasLoewdin;

  const mullikenMode: AtomOverlayMode =
    kind === 'charges' ? 'charge-mulliken' : 'spin-mulliken';
  const loewdinMode: AtomOverlayMode =
    kind === 'charges' ? 'charge-loewdin' : 'spin-loewdin';
  const isSectionActive =
    atomOverlayMode === mullikenMode || atomOverlayMode === loewdinMode;

  const sumM = summarize(populations?.mulliken);
  const sumL = summarize(populations?.loewdin);

  const handleExport = async () => {
    if (!hasAny || exporting) return;
    setExporting(true);
    try {
      await onExportXlsx();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-slate-900">
          {kind === 'charges' ? t('pop.chargesTitle') : t('pop.spinsTitle')}
        </div>
        {hasAny && (
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            title={
              kind === 'charges'
                ? t('pop.exportChargesHint')
                : t('pop.exportSpinsHint')
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? t('pop.exporting') : 'XLSX'}</span>
          </button>
        )}
      </div>

      {!hasAny ? (
        <div className="flex items-start gap-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-2 text-[11px] text-slate-500 leading-relaxed">
          <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-slate-400" />
          <span>
            {kind === 'charges' ? t('pop.noCharges') : t('pop.noSpins')}
          </span>
        </div>
      ) : (
        <>
          {/* 3D display mode selector */}
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => {
                if (isSectionActive) onAtomOverlayModeChange('none');
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                !isSectionActive
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <EyeOff className="h-3 w-3" />
              <span>{t('pop.off')}</span>
            </button>
            <button
              type="button"
              disabled={!hasMulliken}
              onClick={() => onAtomOverlayModeChange(mullikenMode)}
              className={`flex-1 rounded py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                atomOverlayMode === mullikenMode
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mulliken
            </button>
            <button
              type="button"
              disabled={!hasLoewdin}
              onClick={() => onAtomOverlayModeChange(loewdinMode)}
              className={`flex-1 rounded py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                atomOverlayMode === loewdinMode
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Loewdin
            </button>
          </div>

          {/* Atom heatmap coloring toggle */}
          <label className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-600 cursor-pointer select-none">
            <span className="inline-flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-slate-400" />
              <span>{t('pop.colorAtoms')}</span>
            </span>
            <input
              type="checkbox"
              checked={atomOverlayColorMap}
              onChange={onToggleAtomOverlayColorMap}
              disabled={!isSectionActive}
              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#1D4ED8] cursor-pointer disabled:opacity-40"
            />
          </label>

          {/* Compact scrollable preview table */}
          <div className="max-h-[360px] overflow-y-auto rounded border border-slate-200">
            <table className="w-full border-collapse text-[11px] font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                <tr>
                  <th className="py-1 px-1.5 text-right font-semibold w-8">
                    {t('pop.colIndex')}
                  </th>
                  <th className="py-1 px-1.5 text-center font-semibold w-10">
                    {t('pop.colAtom')}
                  </th>
                  {hasMulliken && (
                    <th className="py-1 px-1.5 text-right font-semibold">
                      Mulliken
                    </th>
                  )}
                  {hasLoewdin && (
                    <th className="py-1 px-1.5 text-right font-semibold">
                      Loewdin
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.atoms.map((a, i) => {
                  const isSel = selectedAtoms.includes(a.index);
                  const vm = hasMulliken ? populations!.mulliken![i] : undefined;
                  const vl = hasLoewdin ? populations!.loewdin![i] : undefined;
                  return (
                    <tr
                      key={a.index}
                      className={
                        isSel
                          ? 'bg-blue-50/80 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }
                    >
                      <td className="py-0.5 px-1.5 text-right text-slate-500">
                        {i + 1}
                      </td>
                      <td className="py-0.5 px-1.5 text-center font-sans font-medium text-slate-800">
                        {a.symbol}
                      </td>
                      {hasMulliken && (
                        <td
                          className={`py-0.5 px-1.5 text-right ${
                            vm !== undefined && vm > 0.005
                              ? kind === 'spins'
                                ? 'text-teal-700'
                                : 'text-blue-700'
                              : vm !== undefined && vm < -0.005
                              ? kind === 'spins'
                                ? 'text-amber-700'
                                : 'text-red-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {vm !== undefined ? vm.toFixed(6) : '—'}
                        </td>
                      )}
                      {hasLoewdin && (
                        <td
                          className={`py-0.5 px-1.5 text-right ${
                            vl !== undefined && vl > 0.005
                              ? kind === 'spins'
                                ? 'text-teal-700'
                                : 'text-blue-700'
                              : vl !== undefined && vl < -0.005
                              ? kind === 'spins'
                                ? 'text-amber-700'
                                : 'text-red-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {vl !== undefined ? vl.toFixed(6) : '—'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 bg-slate-50 border-t border-slate-200 font-semibold text-slate-800">
                <tr>
                  <td className="py-1 px-1.5 text-right">Σ</td>
                  <td className="py-1 px-1.5 text-center font-sans text-[10px] text-slate-500">
                    {t('pop.sum')}
                  </td>
                  {hasMulliken && (
                    <td className="py-1 px-1.5 text-right">
                      {sumM ? sumM.sum.toFixed(6) : '—'}
                    </td>
                  )}
                  {hasLoewdin && (
                    <td className="py-1 px-1.5 text-right">
                      {sumL ? sumL.sum.toFixed(6) : '—'}
                    </td>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export const PopulationsTab: React.FC<PopulationsTabProps> = ({
  kind,
  dataset,
  atomOverlayMode,
  onAtomOverlayModeChange,
  atomOverlayColorMap,
  onToggleAtomOverlayColorMap,
  selectedAtoms,
  onExportXlsx,
}) => {
  const { t } = useI18n();
  const populations =
    kind === 'charges' ? dataset.atomicCharges : dataset.atomicSpins;

  return (
    <div className="space-y-3">
      {/* Phase / solvent info + publication export language chip */}
      <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
        <div className="truncate text-slate-600">
          <span className="text-slate-400 mr-1">{t('pop.phase')}:</span>
          <span className="font-medium text-slate-800">
            {dataset.solvent || t('pop.gasPhase')}
          </span>
        </div>
        <ExportLangChip />
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed px-0.5">
        {t('pop.xlsxImageNote')}
      </p>

      <PopulationSection
        kind={kind}
        dataset={dataset}
        populations={populations}
        atomOverlayMode={atomOverlayMode}
        onAtomOverlayModeChange={onAtomOverlayModeChange}
        atomOverlayColorMap={atomOverlayColorMap}
        onToggleAtomOverlayColorMap={onToggleAtomOverlayColorMap}
        selectedAtoms={selectedAtoms}
        onExportXlsx={onExportXlsx}
      />
    </div>
  );
};
