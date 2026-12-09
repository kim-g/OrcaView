import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Box,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Pause,
  Play,
  Ruler,
  Save,
  Scale,
  SkipBack,
  SkipForward,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  AtomOverlayMode,
  DecimalSeparator,
  DipoleConvention,
  GibbsReference,
  GridResolution,
  HARTREE_TO_EV,
  MolecularOrbital,
  MoleculeDataset,
  ORBITAL_PALETTES,
  OrbitalRenderMode,
  SecondaryEnergyUnit,
  SpinType,
  UvVisBroadeningUnit,
  UvVisXAxis,
  UvVisYAxis,
  VibrationalMode,
  VibrationAmplitudeMode,
  VolumetricGrid,
} from '../types/quantum';
import {
  computeFrontierOrbitals,
  formatSecondaryGap,
  getOrbitalRoleLabel,
} from '../quantum/analysis';
import { computeGibbsDelta } from '../quantum/vibrations';
import { HomoLumoDiagram } from './HomoLumoDiagram';
import { OptConvergenceChart } from './OptConvergenceChart';
import { FrequenciesTab } from './FrequenciesTab';
import { UvVisTab } from './UvVisTab';
import { PopulationsTab } from './PopulationsTab';
import { localizeDemoName, localizePaletteName, useI18n } from '../i18n';
import { ExportLangChip } from './LanguageSwitcher';

export type InspectorTab =
  | 'overview'
  | 'orbitals'
  | 'charges'
  | 'spins'
  | 'frequencies'
  | 'uvvis'
  | 'tools';

export function hasAtomicPopulations(
  dataset: MoleculeDataset | null,
  kind: 'charges' | 'spins'
): boolean {
  if (!dataset || dataset.atoms.length === 0) return false;
  const n = dataset.atoms.length;
  const pop = kind === 'charges' ? dataset.atomicCharges : dataset.atomicSpins;
  return Boolean(
    (pop?.mulliken && pop.mulliken.length === n) ||
      (pop?.loewdin && pop.loewdin.length === n)
  );
}

/**
 * Returns visible inspector tabs in fixed order:
 * Overview first, Orbitals always visible, optional data-driven tabs
 * (Charges, Spins, IR, UV-Vis) only when present, Tools always last.
 */
export function getVisibleInspectorTabIds(dataset: MoleculeDataset | null): InspectorTab[] {
  const tabs: InspectorTab[] = ['overview', 'orbitals'];
  if (hasAtomicPopulations(dataset, 'charges')) tabs.push('charges');
  if (hasAtomicPopulations(dataset, 'spins')) tabs.push('spins');
  if (dataset?.frequencies && dataset.frequencies.length > 0) tabs.push('frequencies');
  if (dataset?.electronicTransitions && dataset.electronicTransitions.length > 0) {
    tabs.push('uvvis');
  }
  tabs.push('tools');
  return tabs;
}

/**
 * Splits tabs into balanced horizontal rows:
 * 1 row for 1..3 tabs, 2 balanced rows for 4..(maxPerRow*2),
 * and 3+ balanced rows automatically as future tabs are added.
 */
export function splitTabsIntoRows<T>(items: T[], maxPerRow = 4): T[][] {
  const n = items.length;
  if (n === 0) return [];
  const cap = Math.max(1, maxPerRow);
  const rowCount = n <= 3 ? 1 : Math.max(2, Math.ceil(n / cap));
  const rows: T[][] = [];
  let offset = 0;
  for (let r = 0; r < rowCount; r++) {
    const remaining = n - offset;
    const rowsLeft = rowCount - r;
    const size = Math.ceil(remaining / rowsLeft);
    rows.push(items.slice(offset, offset + size));
    offset += size;
  }
  return rows;
}

interface InspectorPanelProps {
  dataset: MoleculeDataset | null;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onCollapse: () => void;
  // Spin & orbital selection
  activeSpin: SpinType;
  onSpinChange: (s: SpinType) => void;
  selectedOrbitalKey: string | null;
  onSelectOrbital: (mo: MolecularOrbital) => void;
  showOrbital: boolean;
  onToggleShowOrbital: () => void;
  orbitalGrid: VolumetricGrid | null;
  isComputingOrbital: boolean;
  isoStats: { triangles: number; extractMs: number } | null;
  // Orbital styling
  orbitalMode: OrbitalRenderMode;
  onOrbitalModeChange: (m: OrbitalRenderMode) => void;
  isovalue: number;
  onIsovalueChange: (v: number) => void;
  orbitalOpacity: number;
  onOrbitalOpacityChange: (v: number) => void;
  paletteId: string;
  onPaletteChange: (id: string) => void;
  gridResolution: GridResolution;
  onGridResolutionChange: (res: GridResolution) => void;
  secondaryEnergyUnit: SecondaryEnergyUnit;
  // Optimization step & playback
  optStepIndex: number;
  onOptStepChange: (idx: number) => void;
  optPlaying: boolean;
  onToggleOptPlaying: () => void;
  optSpeed: 1 | 2 | 4;
  onOptSpeedChange: (sp: 1 | 2 | 4) => void;
  onDownloadStepXyz: () => void;
  onDownloadStepMol: () => void;
  onDownloadMultiXyz: () => void;
  // Dipole
  showDipole: boolean;
  onToggleDipole: () => void;
  dipoleConvention: DipoleConvention;
  onDipoleConventionChange: (c: DipoleConvention) => void;
  dipoleScale: number;
  onDipoleScaleChange: (s: number) => void;
  // Labels
  labelFixedSize: boolean;
  onToggleLabelFixedSize: () => void;
  labelScale: number;
  onLabelScaleChange: (s: number) => void;
  // Frequencies, Hessian vibration & IR spectrum
  decimalSeparator: DecimalSeparator;
  onDecimalSeparatorChange: (sep: DecimalSeparator) => void;
  irFwhm: number;
  onIrFwhmChange: (v: number) => void;
  onOpenSpectrumModal: () => void;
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
  // UV-Vis TD-DFT spectrum
  uvVisBroadeningUnit: UvVisBroadeningUnit;
  onUvVisBroadeningUnitChange: (u: UvVisBroadeningUnit) => void;
  uvVisFwhmEv: number;
  onUvVisFwhmEvChange: (v: number) => void;
  uvVisFwhmNm: number;
  onUvVisFwhmNmChange: (v: number) => void;
  uvVisXAxis: UvVisXAxis;
  uvVisYAxis: UvVisYAxis;
  onOpenUvVisModal: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  // Measurement & tools
  measureMode: boolean;
  onToggleMeasureMode: () => void;
  selectedAtoms: number[];
  onClearSelection: () => void;
  onOpenFilePicker: () => void;
  onOpenGbwHelper: () => void;
  onClearCanvas: () => void;
  onSaveAsDefaults: () => void;
  onCopyXyz: () => void;
  // Gibbs free energy reference (ΔG)
  gibbsRef: GibbsReference | null;
  onSetGibbsReference: () => void;
  onClearGibbsReference: () => void;
  // Atomic charges & spin populations
  atomOverlayMode: AtomOverlayMode;
  onAtomOverlayModeChange: (mode: AtomOverlayMode) => void;
  atomOverlayColorMap: boolean;
  onToggleAtomOverlayColorMap: () => void;
  onExportChargesXlsx: () => Promise<void>;
  onExportSpinsXlsx: () => Promise<void>;
}

const GRID_OPTIONS: GridResolution[] = [40, 56, 72, 96];

export const InspectorPanel: React.FC<InspectorPanelProps> = (props) => {
  const {
    dataset,
    activeTab,
    onTabChange,
    onCollapse,
    activeSpin,
    onSpinChange,
    selectedOrbitalKey,
    onSelectOrbital,
    showOrbital,
    onToggleShowOrbital,
    orbitalGrid,
    isComputingOrbital,
    isoStats,
    orbitalMode,
    onOrbitalModeChange,
    isovalue,
    onIsovalueChange,
    orbitalOpacity,
    onOrbitalOpacityChange,
    paletteId,
    onPaletteChange,
    gridResolution,
    onGridResolutionChange,
    secondaryEnergyUnit,
    optStepIndex,
    onOptStepChange,
    optPlaying,
    onToggleOptPlaying,
    optSpeed,
    onOptSpeedChange,
    onDownloadStepXyz,
    onDownloadStepMol,
    onDownloadMultiXyz,
    showDipole,
    onToggleDipole,
    dipoleConvention,
    onDipoleConventionChange,
    dipoleScale,
    onDipoleScaleChange,
    labelFixedSize,
    onToggleLabelFixedSize,
    labelScale,
    onLabelScaleChange,
    decimalSeparator,
    onDecimalSeparatorChange,
    irFwhm,
    onIrFwhmChange,
    onOpenSpectrumModal,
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
    uvVisBroadeningUnit,
    onUvVisBroadeningUnitChange,
    uvVisFwhmEv,
    onUvVisFwhmEvChange,
    uvVisFwhmNm,
    onUvVisFwhmNmChange,
    uvVisXAxis,
    uvVisYAxis,
    onOpenUvVisModal,
    onNotify,
    measureMode,
    onToggleMeasureMode,
    selectedAtoms,
    onClearSelection,
    onOpenFilePicker,
    onOpenGbwHelper,
    onClearCanvas,
    onSaveAsDefaults,
    onCopyXyz,
    gibbsRef,
    onSetGibbsReference,
    onClearGibbsReference,
    atomOverlayMode,
    onAtomOverlayModeChange,
    atomOverlayColorMap,
    onToggleAtomOverlayColorMap,
    onExportChargesXlsx,
    onExportSpinsXlsx,
  } = props;

  const { t, locale } = useI18n();
  const severeImagCount = (dataset?.frequencies ?? []).filter((m) => m.freqCm1 < -50).length;
  const displayName = dataset
    ? dataset.sourceFormat === 'demo'
      ? localizeDemoName(dataset.id, locale)
      : dataset.name
    : '';

  const canRenderOrbital = (mo: MolecularOrbital): boolean => {
    if (mo.cubeGrid) return true;
    return !!(dataset?.basisSet && mo.coefficients && mo.coefficients.length > 0);
  };

  const frontier = dataset
    ? computeFrontierOrbitals(dataset.orbitals, activeSpin)
    : null;

  const currentAtoms =
    dataset && dataset.optimizationSteps[optStepIndex]
      ? dataset.optimizationSteps[optStepIndex].atoms
      : dataset?.atoms ?? [];

  // Compute live measurement readout for selected atoms
  let distance12: number | null = null;
  let distance23: number | null = null;
  let angle123: number | null = null;
  if (selectedAtoms.length >= 2) {
    const a = currentAtoms[selectedAtoms[0]];
    const b = currentAtoms[selectedAtoms[1]];
    if (a && b) {
      distance12 = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    }
  }
  if (selectedAtoms.length === 3) {
    const a = currentAtoms[selectedAtoms[0]];
    const b = currentAtoms[selectedAtoms[1]];
    const c = currentAtoms[selectedAtoms[2]];
    if (a && b && c) {
      distance23 = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z);
      const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z;
      const vx = c.x - b.x, vy = c.y - b.y, vz = c.z - b.z;
      const lu = Math.hypot(ux, uy, uz);
      const lv = Math.hypot(vx, vy, vz);
      if (lu > 1e-6 && lv > 1e-6) {
        const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (lu * lv)));
        angle123 = (Math.acos(cos) * 180) / Math.PI;
      }
    }
  }

  const visibleTabIds = getVisibleInspectorTabIds(dataset);
  const tabMeta: Record<InspectorTab, { label: string; warn?: boolean }> = {
    overview: { label: t('tab.overview') },
    orbitals: { label: t('tab.orbitals') },
    charges: { label: t('tab.charges') },
    spins: { label: t('tab.spins') },
    frequencies: { label: t('tab.ir'), warn: severeImagCount > 0 },
    uvvis: { label: t('tab.uvvis') },
    tools: { label: t('tab.tools') },
  };
  const tabRows = splitTabsIntoRows(
    visibleTabIds.map((id) => ({ id, ...tabMeta[id] })),
    4
  );

  return (
    <aside className="w-[348px] shrink-0 h-full bg-white border-r border-slate-200 flex flex-col select-none">
      {/* Multi-row segmented tab bar (scales smoothly across 1, 2, 3+ rows) + collapse button */}
      <div className="flex items-start justify-between gap-2 px-3 py-2 border-b border-slate-200 bg-[#F8FAFC]">
        <div className="flex flex-1 flex-col gap-1 p-0.5 bg-slate-200/70 rounded-md min-w-0">
          {tabRows.map((row, rowIdx) => (
            <div key={rowIdx} className="flex items-center gap-0.5 min-w-0">
              {row.map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => onTabChange(tabItem.id)}
                  className={`flex-1 min-w-0 px-1.5 py-1 text-[11px] font-medium rounded-[5px] transition-colors truncate whitespace-nowrap cursor-pointer ${
                    activeTab === tabItem.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tabItem.label}
                  {tabItem.warn && (
                    <span
                      className="ml-0.5 text-rose-600 font-bold"
                      title={t('freq.severeTitle', { count: severeImagCount })}
                    >
                      !
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onCollapse}
          className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors shrink-0 cursor-pointer"
          title={t('inspector.collapse')}
          aria-label={t('inspector.collapse')}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable panel body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5">
        {!dataset ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">{t('inspector.emptyTitle')}</p>
            <p className="text-xs text-slate-500 leading-relaxed">
              {t('inspector.emptyDesc')}
            </p>
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={onOpenFilePicker}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5" />
                {t('inspector.openFile')}
              </button>
              <button
                type="button"
                onClick={onOpenGbwHelper}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5" />
                {t('inspector.gbwHelp')}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Compact unboxed dataset title header */}
            <div className="pb-3 border-b border-slate-100">
              <div className="text-sm font-semibold text-slate-900 truncate" title={displayName}>
                {displayName}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 font-mono tabular-nums">
                <span>{dataset.formula}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {dataset.atoms.length} {t('common.atomsShort')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  q={dataset.charge >= 0 ? `+${dataset.charge}` : dataset.charge} / M={dataset.multiplicity}
                </span>
                {dataset.orcaVersion && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>ORCA {dataset.orcaVersion}</span>
                  </>
                )}
              </div>
            </div>

            {/* Warnings if any (e.g. .out without !PrintBasis !PrintMOs) */}
            {dataset.warnings.length > 0 && activeTab === 'orbitals' && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <p className="leading-relaxed">{dataset.warnings[0]}</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenGbwHelper}
                  className="text-xs font-medium text-amber-800 underline underline-offset-2 hover:text-amber-950 cursor-pointer ml-6"
                >
                  {t('inspector.gbwHelp')} →
                </button>
              </div>
            )}

            {/* TAB 1: ORBITALS & HOMO-LUMO */}
            {activeTab === 'orbitals' && (
              <div className="space-y-4">
                {/* UHF/UKS Spin Channel Switcher */}
                {dataset.isUnrestricted && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600">{t('exp.uvColSpin')}</span>
                    <div className="inline-flex p-0.5 bg-slate-100 rounded-md border border-slate-200">
                      {(['alpha', 'beta'] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => onSpinChange(sp)}
                          className={`px-2.5 py-0.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${
                            activeSpin === sp
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {sp === 'alpha' ? t('inspector.spinAlpha') : t('inspector.spinBeta')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Frontier HOMO-LUMO Key Metrics (exact CODATA conversion from a.u. to eV) */}
                {frontier && (frontier.homo || frontier.lumo) && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => frontier.homo && onSelectOrbital(frontier.homo)}
                        className="text-left rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 hover:border-slate-300 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          HOMO {frontier.homo ? `(#${frontier.homo.index})` : ''}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900">
                          {frontier.homo ? frontier.homo.energyEv.toFixed(3) : '—'}
                          <span className="text-[11px] font-normal text-slate-400 ml-1">eV</span>
                        </div>
                        <div className="text-[10.5px] font-mono tabular-nums text-slate-500">
                          {frontier.homo ? `${frontier.homo.energyEh.toFixed(5)} a.u.` : ''}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => frontier.lumo && onSelectOrbital(frontier.lumo)}
                        className="text-left rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 hover:border-slate-300 transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-medium text-slate-500">
                          LUMO {frontier.lumo ? `(#${frontier.lumo.index})` : ''}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-base font-semibold text-slate-900">
                          {frontier.lumo ? frontier.lumo.energyEv.toFixed(3) : '—'}
                          <span className="text-[11px] font-normal text-slate-400 ml-1">eV</span>
                        </div>
                        <div className="text-[10.5px] font-mono tabular-nums text-slate-500">
                          {frontier.lumo ? `${frontier.lumo.energyEh.toFixed(5)} a.u.` : ''}
                        </div>
                      </button>
                    </div>

                    {frontier.gapEv !== null && frontier.gapEh !== null && (() => {
                      const sec = formatSecondaryGap(frontier.gapEh, secondaryEnergyUnit);
                      return (
                        <div className="rounded-md border border-slate-200 bg-white px-3 py-2.5 flex items-baseline justify-between">
                          <div>
                            <div className="text-[11px] font-medium text-slate-500">
                              {t('inspector.gap')} ΔE (HOMO–LUMO)
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {frontier.gapEh.toFixed(5)} a.u. · {sec.value} {sec.unitLabel}
                            </div>
                          </div>
                          <div className="font-mono tabular-nums text-xl font-semibold text-[#1D4ED8]">
                            {frontier.gapEv.toFixed(3)}
                            <span className="text-xs font-normal text-slate-400 ml-1">eV</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Interactive SVG Diagram */}
                {frontier && (
                  <HomoLumoDiagram
                    orbitals={dataset.orbitals}
                    frontier={frontier}
                    selectedOrbitalKey={selectedOrbitalKey}
                    canRenderOrbital={canRenderOrbital}
                    onSelectOrbital={onSelectOrbital}
                  />
                )}

                {/* Direct Any-MO Selector & Exact 3D Geometry Calculation */}
                {dataset.orbitals.length > 0 && (() => {
                  const spinOrbitals = dataset.orbitals.filter((o) => o.spin === activeSpin);
                  if (spinOrbitals.length === 0) return null;
                  const currentMo =
                    spinOrbitals.find((o) => `${o.spin}-${o.index}` === selectedOrbitalKey) ??
                    frontier?.homo ??
                    spinOrbitals[0];
                  const currentPos = Math.max(
                    0,
                    spinOrbitals.findIndex((o) => o.index === currentMo.index && o.spin === currentMo.spin)
                  );
                  const prevMo = currentPos > 0 ? spinOrbitals[currentPos - 1] : null;
                  const nextMo = currentPos < spinOrbitals.length - 1 ? spinOrbitals[currentPos + 1] : null;
                  const renderable = canRenderOrbital(currentMo);
                  const role = currentMo.cubeGrid
                    ? currentMo.label ?? 'Cube'
                    : frontier
                    ? getOrbitalRoleLabel(currentMo, frontier)
                    : `MO ${currentMo.index}`;

                  return (
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">
                          {t('orbitalCalc.title')}
                        </span>
                        <span className="text-[10.5px] font-mono tabular-nums text-slate-500">
                          #{currentMo.index} · {role}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!prevMo}
                          onClick={() => prevMo && onSelectOrbital(prevMo)}
                          title={t('orbitalCalc.prev')}
                          aria-label={t('orbitalCalc.prev')}
                          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>

                        <select
                          value={`${currentMo.spin}-${currentMo.index}`}
                          onChange={(e) => {
                            const target = spinOrbitals.find(
                              (o) => `${o.spin}-${o.index}` === e.target.value
                            );
                            if (target) onSelectOrbital(target);
                          }}
                          className="flex-1 min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-mono tabular-nums text-slate-800 cursor-pointer"
                        >
                          {spinOrbitals.map((o) => {
                            const r = o.cubeGrid
                              ? o.label ?? 'Cube'
                              : frontier
                              ? getOrbitalRoleLabel(o, frontier)
                              : `MO ${o.index}`;
                            return (
                              <option key={`${o.spin}-${o.index}`} value={`${o.spin}-${o.index}`}>
                                #{o.index} {r} (
                                {o.cubeGrid
                                  ? 'Cube'
                                  : `${o.energyEv.toFixed(2)} eV, occ=${o.occupancy.toFixed(0)}`}
                                )
                              </option>
                            );
                          })}
                        </select>

                        <button
                          type="button"
                          disabled={!nextMo}
                          onClick={() => nextMo && onSelectOrbital(nextMo)}
                          title={t('orbitalCalc.next')}
                          aria-label={t('orbitalCalc.next')}
                          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectOrbital(currentMo)}
                        disabled={!renderable || isComputingOrbital}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer"
                      >
                        <Box className="h-3.5 w-3.5" />
                        {isComputingOrbital ? t('orbitalCalc.computingBtn') : t('orbitalCalc.computeBtn')}
                      </button>

                      <div
                        className={`text-[10.5px] font-mono tabular-nums leading-snug ${
                          renderable ? 'text-slate-600' : 'text-amber-700'
                        }`}
                      >
                        {currentMo.cubeGrid
                          ? t('orbitalCalc.cubeStatus')
                          : renderable
                          ? t('orbitalCalc.readyStatus', {
                              index: currentMo.index,
                              role,
                              ev: currentMo.energyEv.toFixed(2),
                            })
                          : t('orbitalCalc.missingStatus')}
                      </div>
                    </div>
                  );
                })()}

                {/* 3D Isosurface Render Controls */}
                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      {t('inspector.surfaceMode')} 3D
                    </span>
                    <button
                      type="button"
                      onClick={onToggleShowOrbital}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showOrbital ? (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[#1D4ED8]" />
                          {t('common.show')}
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                          {t('common.hide')}
                        </>
                      )}
                    </button>
                  </div>

                  {/* Surface mode: Translucent / Solid / Wireframe */}
                  <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
                    {(
                      [
                        { id: 'translucent', label: t('inspector.modeTranslucent') },
                        { id: 'solid', label: t('inspector.modeSolid') },
                        { id: 'wireframe', label: t('inspector.modeWireframe') },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOrbitalModeChange(m.id)}
                        className={`py-1 text-xs font-medium rounded transition-colors truncate px-1 cursor-pointer ${
                          orbitalMode === m.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Isovalue slider */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">{t('inspector.isovalue')}</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        ±{isovalue.toFixed(3)} {t('unit.au')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.005}
                      max={0.18}
                      step={0.002}
                      value={isovalue}
                      onChange={(e) => onIsovalueChange(Number.parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>

                  {/* Opacity slider (translucent mode) */}
                  {orbitalMode === 'translucent' && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">{t('inspector.opacity')}</span>
                        <span className="font-mono tabular-nums font-medium text-slate-900">
                          {Math.round(orbitalOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={0.95}
                        step={0.05}
                        value={orbitalOpacity}
                        onChange={(e) => onOrbitalOpacityChange(Number.parseFloat(e.target.value))}
                        className="w-full"
                      />
                    </div>
                  )}

                  {/* Grid resolution (high performance up to 96³) */}
                  {dataset.basisSet && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">{t('inspector.gridRes')}</span>
                      <div className="inline-flex gap-1">
                        {GRID_OPTIONS.map((res) => (
                          <button
                            key={res}
                            type="button"
                            onClick={() => onGridResolutionChange(res)}
                            className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                              gridResolution === res
                                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-medium'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {res}³
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Phase color palettes */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-600">{t('inspector.palette')}</span>
                    <div className="flex items-center gap-1.5">
                      {ORBITAL_PALETTES.map((pal) => (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => onPaletteChange(pal.id)}
                          title={localizePaletteName(pal.id, locale)}
                          className={`flex h-5 w-8 overflow-hidden rounded border transition-transform cursor-pointer ${
                            paletteId === pal.id
                              ? 'border-slate-900 ring-1 ring-slate-900 scale-105'
                              : 'border-slate-300 hover:scale-105'
                          }`}
                        >
                          <span className="w-1/2 h-full" style={{ backgroundColor: pal.positive }} />
                          <span className="w-1/2 h-full" style={{ backgroundColor: pal.negative }} />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quiet single-line computation telemetry for performance transparency */}
                  {orbitalGrid && isoStats && (
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      {orbitalGrid.nx}×{orbitalGrid.ny}×{orbitalGrid.nz}
                      {orbitalGrid.threadsUsed ? ` · ${orbitalGrid.threadsUsed}T` : ''}
                      {orbitalGrid.computeMs !== undefined ? ` · ${orbitalGrid.computeMs} ms` : ''}
                      {` · ${Math.round(isoStats.triangles).toLocaleString(locale)} △`}
                    </div>
                  )}
                </div>

                {/* Full Orbitals Table */}
                {dataset.orbitals.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {t('inspector.moList')} ({dataset.orbitals.filter((o) => o.spin === activeSpin).length})
                      </span>
                      <span className="text-[10.5px] font-mono text-slate-400">
                        1 a.u. = {HARTREE_TO_EV.toFixed(4)} eV
                      </span>
                    </div>
                    <div className="max-h-56 overflow-y-auto rounded-md border border-slate-200">
                      <table className="w-full text-[11px] font-mono tabular-nums border-collapse">
                        <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                          <tr>
                            <th className="py-1.5 px-2 text-left font-medium">#</th>
                            <th className="py-1.5 px-1.5 text-left font-medium">MO</th>
                            <th className="py-1.5 px-1.5 text-right font-medium">Occ</th>
                            <th className="py-1.5 px-1.5 text-right font-medium">a.u.</th>
                            <th className="py-1.5 px-2 text-right font-medium">eV</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dataset.orbitals
                            .filter((o) => o.spin === activeSpin)
                            .slice()
                            .reverse()
                            .map((mo) => {
                              const key = `${mo.spin}-${mo.index}`;
                              const isSel = key === selectedOrbitalKey;
                              const isHomo = frontier?.homo?.index === mo.index && !mo.cubeGrid;
                              const isLumo = frontier?.lumo?.index === mo.index && !mo.cubeGrid;
                              const role = frontier ? getOrbitalRoleLabel(mo, frontier) : `MO ${mo.index}`;
                              const renderable = canRenderOrbital(mo);

                              return (
                                <tr
                                  key={key}
                                  onClick={() => onSelectOrbital(mo)}
                                  className={`transition-colors ${
                                    isSel
                                      ? 'bg-[#EFF6FF] text-[#1D4ED8] font-medium'
                                      : renderable
                                      ? 'hover:bg-slate-50 cursor-pointer text-slate-700'
                                      : 'text-slate-400 cursor-pointer hover:bg-slate-50/60'
                                  }`}
                                >
                                  <td className="py-1.5 px-2">{mo.index}</td>
                                  <td className="py-1.5 px-1.5 truncate max-w-[82px]">
                                    <span
                                      className={
                                        isHomo
                                          ? 'text-slate-900 font-semibold'
                                          : isLumo
                                          ? 'text-[#DC2626] font-semibold'
                                          : ''
                                      }
                                    >
                                      {mo.cubeGrid ? mo.label ?? 'Cube' : role}
                                    </span>
                                  </td>
                                  <td className="py-1.5 px-1.5 text-right">
                                    {mo.cubeGrid ? '—' : mo.occupancy.toFixed(1)}
                                  </td>
                                  <td className="py-1.5 px-1.5 text-right">
                                    {mo.cubeGrid ? '—' : mo.energyEh.toFixed(4)}
                                  </td>
                                  <td className="py-1.5 px-2 text-right">
                                    {mo.cubeGrid ? '—' : mo.energyEv.toFixed(2)}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: OVERVIEW & DIPOLE MOMENT */}
            {activeTab === 'overview' && (
              <div className="space-y-5">
                {/* Summary Properties */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-800">{t('inspector.summary')}</h3>
                  <dl className="divide-y divide-slate-100 text-xs border-y border-slate-100">
                    <div className="py-1.5 flex justify-between gap-2">
                      <dt className="text-slate-500">{t('inspector.sourceFile')}</dt>
                      <dd className="font-mono text-slate-800 truncate max-w-[190px]" title={dataset.sourceFile}>
                        {dataset.sourceFile}
                      </dd>
                    </div>
                    {dataset.method && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">{t('common.method')}</dt>
                        <dd className="font-mono text-slate-800 text-right">{dataset.method}</dd>
                      </div>
                    )}
                    {dataset.basisName && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">{t('inspector.methodBasis')}</dt>
                        <dd className="font-mono text-slate-800">{dataset.basisName}</dd>
                      </div>
                    )}
                    {dataset.basisSet && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">GTO</dt>
                        <dd className="font-mono tabular-nums text-slate-800">
                          {dataset.basisSet.totalFunctions} ({dataset.basisSet.shells.length})
                        </dd>
                      </div>
                    )}
                    <div className="py-1.5 flex justify-between gap-2">
                      <dt className="text-slate-500">{t('inspector.solvent')}</dt>
                      <dd className="font-mono text-slate-800 text-right">
                        {dataset.solventName || dataset.solvent || t('pop.gasPhase')}
                      </dd>
                    </div>
                    {dataset.solvationModel && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">{t('inspector.solvationModel')}</dt>
                        <dd className="font-mono text-slate-800 text-right">
                          {dataset.solvationModel}
                        </dd>
                      </div>
                    )}
                    {dataset.totalEnergyEh !== undefined && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">{t('inspector.totalEnergy')}</dt>
                        <dd className="font-mono tabular-nums text-slate-900 font-medium">
                          {dataset.totalEnergyEh.toFixed(6)} Eh
                        </dd>
                      </div>
                    )}
                    {dataset.gibbsEnergyEh !== undefined && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">{t('inspector.gibbsEnergy')}</dt>
                        <dd className="font-mono tabular-nums text-slate-800">
                          {dataset.gibbsEnergyEh.toFixed(6)} Eh
                        </dd>
                      </div>
                    )}
                    {dataset.isOptimized !== undefined && (
                      <div className="py-1.5 flex justify-between gap-2">
                        <dt className="text-slate-500">{t('inspector.status')}</dt>
                        <dd className={dataset.isOptimized ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                          {dataset.isOptimized ? t('inspector.statusConverged') : t('inspector.statusSinglePoint')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Imaginary frequency alert shortcut in Overview */}
                {severeImagCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onTabChange('frequencies')}
                    className="w-full text-left rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 flex items-center gap-2 hover:bg-rose-100/70 transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>
                      {t('freq.severeTitle', { count: severeImagCount })} →
                    </span>
                  </button>
                )}

                {/* Optimization Trajectory Playback, Energy Chart & Per-Step Export */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 truncate">
                      {dataset.optimizationSteps.length > 1
                        ? t('inspector.optTrajectory')
                        : t('inspector.toolsExport')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {dataset.optimizationSteps.length > 1 && (
                        <span className="font-mono tabular-nums text-slate-600">
                          {t('inspector.stepLabel', {
                            cur: optStepIndex + 1,
                            total: dataset.optimizationSteps.length,
                          })}
                        </span>
                      )}
                      <ExportLangChip />
                    </div>
                  </div>

                  {dataset.optimizationSteps.length > 1 && (() => {
                    const lastIdx = dataset.optimizationSteps.length - 1;
                    const curStep = dataset.optimizationSteps[optStepIndex];
                    const firstE = dataset.optimizationSteps[0]?.energyEh ?? null;
                    const curE = curStep?.energyEh ?? null;
                    const dFromFirst =
                      curE !== null && firstE !== null ? (curE - firstE) * HARTREE_TO_EV : null;

                    return (
                      <>
                        {/* Transport controls: First, Prev, Play/Pause, Next, Last, Speed */}
                        <div className="flex items-center justify-between gap-1">
                          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-md border border-slate-200 bg-[#F8FAFC]">
                            <button
                              type="button"
                              onClick={() => onOptStepChange(0)}
                              disabled={optStepIndex === 0}
                              className="p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                              title="1"
                              aria-label="First step"
                            >
                              <SkipBack className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOptStepChange(Math.max(0, optStepIndex - 1))}
                              disabled={optStepIndex === 0}
                              className="p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                              title="−1"
                              aria-label="Previous step"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={onToggleOptPlaying}
                              className={`p-1.5 rounded cursor-pointer ${
                                optPlaying
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-white text-slate-800 hover:text-[#1D4ED8]'
                              }`}
                              title={optPlaying ? t('inspector.pause') : t('inspector.play')}
                              aria-label={optPlaying ? t('inspector.pause') : t('inspector.play')}
                            >
                              {optPlaying ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOptStepChange(Math.min(lastIdx, optStepIndex + 1))}
                              disabled={optStepIndex === lastIdx}
                              className="p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                              title="+1"
                              aria-label="Next step"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOptStepChange(lastIdx)}
                              disabled={optStepIndex === lastIdx}
                              className="p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                              title={String(lastIdx + 1)}
                              aria-label="Last step"
                            >
                              <SkipForward className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onOptSpeedChange(optSpeed === 1 ? 2 : optSpeed === 2 ? 4 : 1)
                            }
                            className="px-2 py-1 rounded-md border border-slate-200 bg-white font-mono text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer"
                            title={t('inspector.speed')}
                          >
                            {optSpeed}×
                          </button>
                        </div>

                        <input
                          type="range"
                          min={0}
                          max={lastIdx}
                          step={1}
                          value={optStepIndex}
                          onChange={(e) => onOptStepChange(Number.parseInt(e.target.value, 10))}
                          className="w-full"
                        />

                        {curE !== null && (
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-700">
                            <span>E = {curE.toFixed(6)} Eh</span>
                            {dFromFirst !== null && (
                              <span className="text-slate-500">
                                Δ₁ = {dFromFirst >= 0 ? '+' : ''}
                                {dFromFirst.toFixed(3)} eV
                              </span>
                            )}
                          </div>
                        )}

                        <OptConvergenceChart
                          steps={dataset.optimizationSteps}
                          currentIndex={optStepIndex}
                          secondaryUnit={secondaryEnergyUnit}
                          onSelectStep={onOptStepChange}
                        />
                      </>
                    );
                  })()}

                  {/* Per-step structure download buttons (.xyz, .mol, multi-.xyz) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={onDownloadStepXyz}
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      title={t('inspector.exportStepXyz')}
                    >
                      <Download className="h-3 w-3 text-slate-500" />
                      .xyz
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadStepMol}
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      title={t('inspector.exportStepMol')}
                    >
                      <Download className="h-3 w-3 text-[#1D4ED8]" />
                      .mol
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadMultiXyz}
                      disabled={dataset.optimizationSteps.length < 2}
                      className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white py-1.5 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 truncate cursor-pointer"
                      title={t('inspector.exportAllXyz')}
                    >
                      <Download className="h-3 w-3 text-slate-500 shrink-0" />
                      <span className="truncate">{t('common.all')} .xyz</span>
                    </button>
                  </div>
                </div>

                {/* Dipole Moment Section */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-800">{t('inspector.dipoleTitle')}</h3>
                    {dataset.dipole && (
                      <button
                        type="button"
                        onClick={onToggleDipole}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {showDipole ? (
                          <>
                            <Eye className="h-3.5 w-3.5 text-[#D97706]" />
                            {t('common.show')}
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                            {t('common.hide')}
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {dataset.dipole ? (
                    <>
                      <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 flex items-baseline justify-between">
                        <div>
                          <div className="text-[11px] text-slate-500">{t('inspector.dipoleMagnitude')}</div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {dataset.dipole.magnitudeAu.toFixed(5)} {t('unit.au')}
                          </div>
                        </div>
                        <div className="font-mono tabular-nums text-xl font-semibold text-[#B45309]">
                          {dataset.dipole.magnitudeDebye.toFixed(4)}
                          <span className="text-xs font-normal text-slate-400 ml-1">{t('unit.debye')}</span>
                        </div>
                      </div>

                      <div className="rounded-md border border-slate-200 overflow-hidden">
                        <table className="w-full text-[11px] font-mono tabular-nums">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                            <tr>
                              <th className="py-1 px-2.5 text-left font-medium">XYZ</th>
                              <th className="py-1 px-2.5 text-right font-medium">{t('unit.au')}</th>
                              <th className="py-1 px-2.5 text-right font-medium">Debye</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-800">
                            {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                              <tr key={axis}>
                                <td className="py-1 px-2.5 font-medium text-slate-500">μ{axis.toLowerCase()}</td>
                                <td className="py-1 px-2.5 text-right">{dataset.dipole!.au[idx].toFixed(5)}</td>
                                <td className="py-1 px-2.5 text-right">{dataset.dipole!.debye[idx].toFixed(4)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Convention toggle */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-600 truncate">{t('inspector.dipoleConvention')}</span>
                        <div className="inline-flex p-0.5 bg-slate-100 rounded-md border border-slate-200 shrink-0">
                          <button
                            type="button"
                            onClick={() => onDipoleConventionChange('chemistry')}
                            className={`px-2 py-0.5 text-[10.5px] font-medium rounded cursor-pointer whitespace-nowrap ${
                              dipoleConvention === 'chemistry'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            + → −
                          </button>
                          <button
                            type="button"
                            onClick={() => onDipoleConventionChange('physics')}
                            className={`px-2 py-0.5 text-[10.5px] font-medium rounded cursor-pointer whitespace-nowrap ${
                              dipoleConvention === 'physics'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            − → +
                          </button>
                        </div>
                      </div>

                      {/* Scale slider */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">{t('inspector.dipoleScale')}</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {dipoleScale.toFixed(1)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={2.4}
                          step={0.1}
                          value={dipoleScale}
                          onChange={(e) => onDipoleScaleChange(Number.parseFloat(e.target.value))}
                          className="w-full"
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {t('inspector.dipoleNone')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: FREQUENCIES & IR SPECTRUM */}
            {activeTab === 'charges' && (
              <PopulationsTab
                kind="charges"
                dataset={dataset}
                atomOverlayMode={atomOverlayMode}
                onAtomOverlayModeChange={onAtomOverlayModeChange}
                atomOverlayColorMap={atomOverlayColorMap}
                onToggleAtomOverlayColorMap={onToggleAtomOverlayColorMap}
                selectedAtoms={selectedAtoms}
                onExportXlsx={onExportChargesXlsx}
              />
            )}

            {activeTab === 'spins' && (
              <PopulationsTab
                kind="spins"
                dataset={dataset}
                atomOverlayMode={atomOverlayMode}
                onAtomOverlayModeChange={onAtomOverlayModeChange}
                atomOverlayColorMap={atomOverlayColorMap}
                onToggleAtomOverlayColorMap={onToggleAtomOverlayColorMap}
                selectedAtoms={selectedAtoms}
                onExportXlsx={onExportSpinsXlsx}
              />
            )}

            {activeTab === 'frequencies' && (
              <FrequenciesTab
                dataset={dataset}
                decimalSeparator={decimalSeparator}
                onDecimalSeparatorChange={onDecimalSeparatorChange}
                irFwhm={irFwhm}
                onIrFwhmChange={onIrFwhmChange}
                onOpenSpectrumModal={onOpenSpectrumModal}
                onNotify={onNotify}
                selectedVibModeIndex={selectedVibModeIndex}
                onSelectVibMode={onSelectVibMode}
                vibPlaying={vibPlaying}
                onToggleVibPlaying={onToggleVibPlaying}
                vibAmplitudeMode={vibAmplitudeMode}
                onVibAmplitudeModeChange={onVibAmplitudeModeChange}
                vibScale={vibScale}
                onVibScaleChange={onVibScaleChange}
                vibStaticArrows={vibStaticArrows}
                onToggleVibStaticArrows={onToggleVibStaticArrows}
              />
            )}

            {/* TAB 4: UV-VIS (TD-DFT) */}
            {activeTab === 'uvvis' && (
              <UvVisTab
                dataset={dataset}
                decimalSeparator={decimalSeparator}
                onDecimalSeparatorChange={onDecimalSeparatorChange}
                broadeningUnit={uvVisBroadeningUnit}
                onBroadeningUnitChange={onUvVisBroadeningUnitChange}
                fwhmEv={uvVisFwhmEv}
                onFwhmEvChange={onUvVisFwhmEvChange}
                fwhmNm={uvVisFwhmNm}
                onFwhmNmChange={onUvVisFwhmNmChange}
                xAxis={uvVisXAxis}
                yAxis={uvVisYAxis}
                onOpenSpectrumModal={onOpenUvVisModal}
                onNotify={onNotify}
              />
            )}

            {/* TAB 5: TOOLS & COORDINATES */}
            {activeTab === 'tools' && (
              <div className="space-y-5">
                {/* Gibbs Free Energy Difference (ΔG) Calculator */}
                {(() => {
                  const delta = computeGibbsDelta(dataset.gibbsEnergyEh, gibbsRef);
                  const formatSigned = (val: number, decimals: number) => {
                    if (Math.abs(val) < 10 ** -(decimals + 1)) return (0).toFixed(decimals);
                    return `${val > 0 ? '+' : ''}${val.toFixed(decimals)}`;
                  };
                  return (
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                          <Scale className="h-3.5 w-3.5 text-[#1D4ED8]" />
                          {t('gibbs.title')}
                        </h3>
                      </div>

                      <div className="space-y-1 text-[11px]">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-slate-500">{t('gibbs.currentMol')}:</span>
                          <span className="font-mono tabular-nums font-medium text-slate-900">
                            {dataset.gibbsEnergyEh !== undefined
                              ? `${dataset.gibbsEnergyEh.toFixed(6)} Eh`
                              : '—'}
                          </span>
                        </div>
                        {dataset.gibbsEnergyEh === undefined && (
                          <p className="text-[11px] text-amber-800 leading-snug">
                            {t('gibbs.noEnergy')}
                          </p>
                        )}

                        <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/70">
                          <span className="text-slate-500 shrink-0">{t('gibbs.refLabel')}:</span>
                          {gibbsRef ? (
                            <span
                              className="font-mono tabular-nums text-slate-700 truncate text-right"
                              title={`${gibbsRef.name} (${gibbsRef.sourceFile})`}
                            >
                              {gibbsRef.name} · {gibbsRef.gibbsEnergyEh.toFixed(6)} Eh
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                        {!gibbsRef && (
                          <p className="text-[11px] text-slate-500 leading-snug">
                            {t('gibbs.noRef')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={dataset.gibbsEnergyEh === undefined}
                          onClick={onSetGibbsReference}
                          className="flex-1 rounded-md bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer"
                        >
                          {t('gibbs.setZero')}
                        </button>
                        {gibbsRef && (
                          <button
                            type="button"
                            onClick={onClearGibbsReference}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            {t('gibbs.clearRef')}
                          </button>
                        )}
                      </div>

                      {delta && (
                        <div className="rounded-md border border-slate-200 bg-white px-2.5 py-2 space-y-1">
                          <div className="flex items-center justify-between text-[10.5px]">
                            <span className="font-medium text-slate-500">{t('gibbs.deltaLabel')}</span>
                            {Math.abs(delta.deltaEh) < 1e-7 && (
                              <span className="text-emerald-700 font-medium">
                                {t('gibbs.sameAsRef')}
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline justify-between font-mono tabular-nums">
                            <span className="text-sm font-semibold text-[#1D4ED8]">
                              {formatSigned(delta.deltaEh, 6)} Eh
                            </span>
                            <span className="text-xs font-semibold text-slate-800">
                              {formatSigned(delta.deltaEv, 4)} eV
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 3D Labels Zoom-Invariant Sizing */}
                <div className="space-y-2.5 pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-800">{t('inspector.toolsLabels')}</h3>
                  <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
                    <span>{t('inspector.labelFixed')}</span>
                    <input
                      type="checkbox"
                      checked={labelFixedSize}
                      onChange={onToggleLabelFixedSize}
                      className="h-3.5 w-3.5 accent-[#1D4ED8] cursor-pointer"
                    />
                  </label>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">{t('inspector.labelScale')}</span>
                      <span className="font-mono tabular-nums text-slate-800">
                        {labelScale.toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.8}
                      step={0.1}
                      value={labelScale}
                      onChange={(e) => onLabelScaleChange(Number.parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Interactive Geometry Measurement */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-800 truncate">
                      {t('inspector.toolsMeasure')}
                    </h3>
                    <button
                      type="button"
                      onClick={onToggleMeasureMode}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                        measureMode
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      {measureMode ? t('inspector.measureToggleOn') : t('inspector.measureToggleOff')}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {t('inspector.measureHint')}
                  </p>

                  {selectedAtoms.length > 0 && (
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2.5 space-y-1.5 text-xs font-mono tabular-nums">
                      <div className="flex items-center justify-between text-slate-600">
                        <span>
                          {t('inspector.measureSelected')}:{' '}
                          {selectedAtoms
                            .map((idx) => `${currentAtoms[idx]?.symbol ?? '?'}${idx + 1}`)
                            .join(' – ')}
                        </span>
                        <button
                          type="button"
                          onClick={onClearSelection}
                          className="text-[11px] font-sans text-slate-500 hover:text-slate-900 underline cursor-pointer"
                        >
                          {t('common.reset')}
                        </button>
                      </div>
                      {distance12 !== null && (
                        <div className="text-slate-900">
                          r(1–2) = <strong>{distance12.toFixed(4)} Å</strong>
                        </div>
                      )}
                      {distance23 !== null && (
                        <div className="text-slate-900">
                          r(2–3) = <strong>{distance23.toFixed(4)} Å</strong>
                        </div>
                      )}
                      {angle123 !== null && (
                        <div className="text-[#1D4ED8]">
                          ∠(1–2–3) = <strong>{angle123.toFixed(2)}°</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Quick Session Actions */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-800">{t('inspector.toolsWorkspace')}</h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={onSaveAsDefaults}
                      className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
                    >
                      <Save className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      {t('inspector.saveDefaults')}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenGbwHelper}
                      className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
                    >
                      <Wrench className="h-3.5 w-3.5 text-slate-500" />
                      {t('inspector.gbwHelp')} (.gbw → JSON / Molden / Cube)
                    </button>
                    <button
                      type="button"
                      onClick={onClearCanvas}
                      className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer text-left"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('inspector.clearCanvas')}
                    </button>
                  </div>
                </div>

                {/* Cartesian Coordinates Table & Structure Export */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-800 truncate">
                      {t('inspector.toolsExport')} ({t('common.step')} {optStepIndex + 1}, Å)
                    </h3>
                    <ExportLangChip />
                  </div>
                  <div className="flex items-center justify-end gap-3 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={onDownloadStepMol}
                      className="text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                      title={t('inspector.exportStepMol')}
                    >
                      .mol
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadStepXyz}
                      className="text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                      title={t('inspector.exportStepXyz')}
                    >
                      .xyz
                    </button>
                    <button
                      type="button"
                      onClick={onCopyXyz}
                      className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      {t('inspector.copyXyz')}
                    </button>
                  </div>
                  <div className="max-h-52 overflow-y-auto rounded-md border border-slate-200">
                    <table className="w-full text-[10.5px] font-mono tabular-nums">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-1 px-1.5 text-left font-medium">#</th>
                          <th className="py-1 px-1 text-left font-medium">El</th>
                          <th className="py-1 px-1.5 text-right font-medium">X</th>
                          <th className="py-1 px-1.5 text-right font-medium">Y</th>
                          <th className="py-1 px-1.5 text-right font-medium">Z</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {currentAtoms.map((a) => (
                          <tr key={a.index} className="hover:bg-slate-50">
                            <td className="py-1 px-1.5 text-slate-400">{a.index + 1}</td>
                            <td className="py-1 px-1 font-semibold text-slate-900">{a.symbol}</td>
                            <td className="py-1 px-1.5 text-right">{a.x.toFixed(4)}</td>
                            <td className="py-1 px-1.5 text-right">{a.y.toFixed(4)}</td>
                            <td className="py-1 px-1.5 text-right">{a.z.toFixed(4)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
