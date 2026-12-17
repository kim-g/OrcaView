import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  AppSettings,
  AtomOverlayMode,
  CameraProjection,
  DecimalSeparator,
  DipoleConvention,
  GbwInspectionInfo,
  GeometryQuality,
  GibbsReference,
  GridResolution,
  MolecularOrbital,
  MoleculeDataset,
  MoleculeStyle,
  MoleculeTabSession,
  OrbitalRenderMode,
  ScreenshotBackground,
  SecondaryEnergyUnit,
  SpinType,
  UvVisBroadeningUnit,
  UvVisXAxis,
  UvVisYAxis,
  VibrationalMode,
  VibrationAmplitudeMode,
  VolumetricGrid,
} from './types/quantum';
import {
  clearGibbsReference,
  loadGibbsReference,
  loadSettings,
  saveGibbsReference,
  saveSettings,
} from './utils/settings';
import {
  formatMolV2000,
  formatMultiXyz,
  formatXyzStep,
  sanitizeFileName,
  triggerDownload,
} from './utils/exporters';
import { buildPopulationXlsxBlob } from './utils/populationXlsx';
import { DEMO_CATALOG, getDemoDataset } from './quantum/demos';
import {
  inspectGbwBinary,
  mergeDatasetsIfCompatible,
  parseCube,
  parseMolden,
  parseOrcaHess,
  parseOrcaJson,
  parseOrcaOut,
  parseXyz,
} from './quantum/parsers';
import { computeFrontierOrbitals, getOrbitalRoleLabel } from './quantum/analysis';
import { inferBonds } from './quantum/elements';
import { orbitalEngine } from './quantum/workerPool';
import {
  CameraPreset,
  MoleculeViewport,
  ViewportHandle,
} from './components/MoleculeViewport';
import {
  getVisibleInspectorTabIds,
  InspectorPanel,
  InspectorTab,
} from './components/InspectorPanel';
import { MoleculeNavPad } from './components/MoleculeNavPad';
import { VibOverlayControls } from './components/VibOverlayControls';
import { BottomDock } from './components/BottomDock';
import { MoleculeTabBar } from './components/MoleculeTabBar';
import { SettingsModal } from './components/SettingsModal';
import { GbwHelperModal } from './components/GbwHelperModal';
import { GuideAboutModal } from './components/GuideAboutModal';
import { IrSpectrumModal } from './components/IrSpectrumModal';
import { UvVisSpectrumModal } from './components/UvVisSpectrumModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import {
  I18nProvider,
  localizeDemoName,
  localizeDemoSubtitle,
  resolveExportLocale,
  resolveLocale,
  translate,
} from './i18n';
import type { ExportLanguage, LanguageSetting } from './types/quantum';

interface ToastState {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

function getDefaultOrbitalKey(ds: MoleculeDataset, autoRenderHomo: boolean): string | null {
  const cubeMo = ds.orbitals.find((o) => !!o.cubeGrid);
  if (cubeMo && autoRenderHomo) {
    return `${cubeMo.spin}-${cubeMo.index}`;
  }
  const frontier = computeFrontierOrbitals(ds.orbitals, 'alpha');
  if (autoRenderHomo && frontier.homo && ds.basisSet && frontier.homo.coefficients) {
    return `${frontier.homo.spin}-${frontier.homo.index}`;
  }
  if (ds.orbitals.length > 0) {
    return frontier.homo ? `${frontier.homo.spin}-${frontier.homo.index}` : null;
  }
  return null;
}

function createTabSession(ds: MoleculeDataset, autoRenderHomo: boolean): MoleculeTabSession {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    dataset: ds,
    optStepIndex: Math.max(0, ds.optimizationSteps.length - 1),
    activeSpin: 'alpha',
    selectedOrbitalKey: getDefaultOrbitalKey(ds, autoRenderHomo),
    showOrbital: true,
    selectedVibModeIndex: null,
    vibPlaying: false,
    vibAmplitudeMode: 'normalized',
    vibScale: 1.0,
    vibStaticArrows: false,
  };
}

export default function App() {
  // Persisted default settings
  const [savedSettings, setSavedSettings] = useState<AppSettings>(() => loadSettings());

  // Active live language & publication export language (persisted immediately on switch)
  const [languageSetting, setLanguageSetting] = useState<LanguageSetting>(savedSettings.language);
  const [exportLanguage, setExportLanguage] = useState<ExportLanguage>(savedSettings.exportLanguage);
  const activeLocale = useMemo(() => resolveLocale(languageSetting), [languageSetting]);
  const activeExportLocale = useMemo(
    () => resolveExportLocale(activeLocale, exportLanguage),
    [activeLocale, exportLanguage]
  );
  const t = useCallback(
    (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
      translate(activeLocale, key, params),
    [activeLocale]
  );

  const handleChangeLanguage = useCallback((nextLang: LanguageSetting) => {
    setLanguageSetting(nextLang);
    setSavedSettings((prev) => {
      const updated = { ...prev, language: nextLang };
      saveSettings(updated);
      return updated;
    });
  }, []);

  const handleChangeExportLanguage = useCallback((nextMode: ExportLanguage) => {
    setExportLanguage(nextMode);
    setSavedSettings((prev) => {
      const updated = { ...prev, exportLanguage: nextMode };
      saveSettings(updated);
      return updated;
    });
  }, []);

  // Active live visualization states (initialized from persisted defaults)
  const [moleculeStyle, setMoleculeStyle] = useState<MoleculeStyle>(savedSettings.moleculeStyle);
  const [showAtomLabels, setShowAtomLabels] = useState<boolean>(savedSettings.showAtomLabels);
  const [labelFixedSize, setLabelFixedSize] = useState<boolean>(savedSettings.labelFixedSize);
  const [labelScale, setLabelScale] = useState<number>(savedSettings.labelScale);
  const [showAxes, setShowAxes] = useState<boolean>(savedSettings.showAxes);
  const [cameraProjection, setCameraProjection] = useState<CameraProjection>(
    savedSettings.cameraProjection
  );
  const [geometryQuality, setGeometryQuality] = useState<GeometryQuality>(
    savedSettings.geometryQuality
  );
  const [showDipole, setShowDipole] = useState<boolean>(savedSettings.showDipole);
  const [dipoleConvention, setDipoleConvention] = useState<DipoleConvention>(
    savedSettings.dipoleConvention
  );
  const [dipoleScale, setDipoleScale] = useState<number>(savedSettings.dipoleScale);
  const [orbitalMode, setOrbitalMode] = useState<OrbitalRenderMode>(savedSettings.orbitalMode);
  const [isovalue, setIsovalue] = useState<number>(savedSettings.isovalue);
  const [orbitalOpacity, setOrbitalOpacity] = useState<number>(savedSettings.orbitalOpacity);
  const [paletteId, setPaletteId] = useState<string>(savedSettings.paletteId);
  const [gridResolution, setGridResolution] = useState<GridResolution>(
    savedSettings.gridResolution
  );
  const [workerThreads, setWorkerThreads] = useState<number>(savedSettings.workerThreads);
  const [gridCacheLimit, setGridCacheLimit] = useState<number>(savedSettings.gridCacheLimit);
  const [decimalSeparator, setDecimalSeparator] = useState<DecimalSeparator>(
    savedSettings.decimalSeparator
  );
  const [irFwhm, setIrFwhm] = useState<number>(savedSettings.irFwhm);
  const [uvVisBroadeningUnit, setUvVisBroadeningUnit] = useState<UvVisBroadeningUnit>(
    savedSettings.uvVisBroadeningUnit
  );
  const [uvVisFwhmEv, setUvVisFwhmEv] = useState<number>(savedSettings.uvVisFwhmEv);
  const [uvVisFwhmNm, setUvVisFwhmNm] = useState<number>(savedSettings.uvVisFwhmNm);
  const [uvVisXAxis, setUvVisXAxis] = useState<UvVisXAxis>(savedSettings.uvVisXAxis);
  const [uvVisYAxis, setUvVisYAxis] = useState<UvVisYAxis>(savedSettings.uvVisYAxis);
  const [secondaryEnergyUnit, setSecondaryEnergyUnit] = useState<SecondaryEnergyUnit>(
    savedSettings.secondaryEnergyUnit
  );
  const [screenshotBg, setScreenshotBg] = useState<ScreenshotBackground>(
    savedSettings.screenshotBg
  );
  const [screenshotScale, setScreenshotScale] = useState<1 | 2 | 3 | 4>(
    savedSettings.screenshotScale
  );

  // Multi-tab molecule workspace (or single-tab when enableTabs === false for weak systems)
  const [initialWorkspace] = useState<{
    tabs: MoleculeTabSession[];
    activeTabId: string | null;
  }>(() => {
    if (savedSettings.startupMode === 'empty') {
      return { tabs: [], activeTabId: null };
    }
    const d = getDemoDataset(savedSettings.startupMode);
    const first = createTabSession(d, savedSettings.autoRenderHomo);
    return { tabs: [first], activeTabId: first.id };
  });
  const [tabs, setTabs] = useState<MoleculeTabSession[]>(initialWorkspace.tabs);
  const [activeTabId, setActiveTabId] = useState<string | null>(initialWorkspace.activeTabId);

  const tabsRef = useRef<MoleculeTabSession[]>(tabs);
  const activeTabIdRef = useRef<string | null>(activeTabId);
  const enableTabsRef = useRef<boolean>(savedSettings.enableTabs);
  const autoRenderHomoRef = useRef<boolean>(savedSettings.autoRenderHomo);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);
  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);
  useEffect(() => {
    enableTabsRef.current = savedSettings.enableTabs;
    autoRenderHomoRef.current = savedSettings.autoRenderHomo;
  }, [savedSettings.enableTabs, savedSettings.autoRenderHomo]);

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.id === activeTabId) ?? null,
    [tabs, activeTabId]
  );

  const dataset = activeTab?.dataset ?? null;
  const optStepIndex = activeTab?.optStepIndex ?? 0;
  const activeSpin = activeTab?.activeSpin ?? 'alpha';
  const selectedOrbitalKey = activeTab?.selectedOrbitalKey ?? null;
  const showOrbital = activeTab?.showOrbital ?? true;
  const selectedVibModeIndex = activeTab?.selectedVibModeIndex ?? null;
  const vibPlaying = activeTab?.vibPlaying ?? false;
  const vibAmplitudeMode = activeTab?.vibAmplitudeMode ?? 'normalized';
  const vibScale = activeTab?.vibScale ?? 1.0;
  const vibStaticArrows = activeTab?.vibStaticArrows ?? false;

  const updateActiveTab = useCallback(
    (updater: (tab: MoleculeTabSession) => MoleculeTabSession) => {
      const targetId = activeTabIdRef.current;
      if (!targetId) return;
      setTabs((prev) => prev.map((tab) => (tab.id === targetId ? updater(tab) : tab)));
    },
    []
  );

  const [orbitalGrid, setOrbitalGrid] = useState<VolumetricGrid | null>(null);
  const [isComputingOrbital, setIsComputingOrbital] = useState<boolean>(false);
  const [isoStats, setIsoStats] = useState<{ triangles: number; extractMs: number } | null>(null);

  // UI chrome state
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');
  const [demoMenuOpen, setDemoMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [gbwModalOpen, setGbwModalOpen] = useState<boolean>(false);
  const [gbwInfo, setGbwInfo] = useState<GbwInspectionInfo | null>(null);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [spectrumModalOpen, setSpectrumModalOpen] = useState<boolean>(false);
  const [uvVisModalOpen, setUvVisModalOpen] = useState<boolean>(false);
  const [optPlaying, setOptPlaying] = useState<boolean>(false);
  const [optSpeed, setOptSpeed] = useState<1 | 2 | 4>(1);
  const [measureMode, setMeasureMode] = useState<boolean>(false);
  const [selectedAtoms, setSelectedAtoms] = useState<number[]>([]);
  const [atomOverlayMode, setAtomOverlayMode] = useState<AtomOverlayMode>('none');
  const [atomOverlayColorMap, setAtomOverlayColorMap] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Persisted Gibbs free energy reference (G₀)
  const [gibbsRef, setGibbsRef] = useState<GibbsReference | null>(() => loadGibbsReference());

  const viewportRef = useRef<ViewportHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const demoMenuRef = useRef<HTMLDivElement | null>(null);

  const pushToast = useCallback((text: string, tone: ToastState['tone'] = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  // Sync LRU cache limit with worker pool
  useEffect(() => {
    orbitalEngine.setCacheLimit(gridCacheLimit);
  }, [gridCacheLimit]);

  // Dispose workers on unmount
  useEffect(() => {
    return () => orbitalEngine.dispose();
  }, []);

  // Close demo dropdown when clicking outside
  useEffect(() => {
    if (!demoMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (demoMenuRef.current && !demoMenuRef.current.contains(e.target as Node)) {
        setDemoMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [demoMenuOpen]);

  // Keyboard shortcut: H toggles clean screenshot mode (inspector + bottom dock)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') {
        setDockVisible((prev) => {
          const next = !prev;
          setInspectorOpen(next);
          return next;
        });
      } else if (e.key === 'Escape') {
        setDemoMenuOpen(false);
        setSettingsOpen(false);
        setGbwModalOpen(false);
        setGuideOpen(false);
        setSpectrumModalOpen(false);
        setUvVisModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Optimization trajectory playback timer
  useEffect(() => {
    if (!optPlaying || !dataset || dataset.optimizationSteps.length < 2) return;
    const total = dataset.optimizationSteps.length;
    const intervalMs = Math.round(700 / optSpeed);
    const id = window.setInterval(() => {
      updateActiveTab((tab) => ({
        ...tab,
        optStepIndex: (tab.optStepIndex + 1) % total,
      }));
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [optPlaying, optSpeed, dataset, updateActiveTab]);

  // Active atoms/bonds (respecting optimization trajectory step)
  const activeAtoms = useMemo(() => {
    if (!dataset) return [];
    const step = dataset.optimizationSteps[optStepIndex];
    return step ? step.atoms : dataset.atoms;
  }, [dataset, optStepIndex]);

  const activeBonds = useMemo(() => {
    if (!dataset) return [];
    if (optStepIndex === dataset.optimizationSteps.length - 1) {
      return dataset.bonds;
    }
    return inferBonds(activeAtoms);
  }, [dataset, optStepIndex, activeAtoms]);

  // Currently selected orbital object
  const selectedOrbital = useMemo<MolecularOrbital | null>(() => {
    if (!dataset || !selectedOrbitalKey) return null;
    return (
      dataset.orbitals.find((o) => `${o.spin}-${o.index}` === selectedOrbitalKey) ?? null
    );
  }, [dataset, selectedOrbitalKey]);

  // Multi-threaded GTO wavefunction computation (via Web Worker pool + LRU cache)
  useEffect(() => {
    let cancelled = false;
    if (!dataset || !selectedOrbital) {
      setOrbitalGrid(null);
      setIsComputingOrbital(false);
      return;
    }

    // Direct .cube volumetric grid
    if (selectedOrbital.cubeGrid) {
      setOrbitalGrid(selectedOrbital.cubeGrid);
      setIsComputingOrbital(false);
      return;
    }

    // Check if GTO basis & MO coefficients are available
    if (!dataset.basisSet || !selectedOrbital.coefficients) {
      setOrbitalGrid(null);
      setIsComputingOrbital(false);
      return;
    }

    const cacheKey = `${dataset.id}:${selectedOrbital.spin}:${selectedOrbital.index}:res${gridResolution}`;
    setIsComputingOrbital(true);

    orbitalEngine
      .computeOrbitalGrid({
        cacheKey,
        atoms: dataset.atoms,
        basis: dataset.basisSet,
        moCoeffs: selectedOrbital.coefficients,
        resolution: gridResolution,
        workerThreads,
      })
      .then((grid) => {
        if (!cancelled && grid) {
          setOrbitalGrid(grid);
        }
      })
      .catch(() => {
        if (!cancelled) {
          pushToast(t('toast.orbitalError'), 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setIsComputingOrbital(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dataset, selectedOrbital, gridResolution, workerThreads, pushToast]);

  // Apply defaults from settings object to active live scene
  const applySettingsToLive = useCallback((s: AppSettings) => {
    setLanguageSetting(s.language);
    setExportLanguage(s.exportLanguage);
    setMoleculeStyle(s.moleculeStyle);
    setShowAtomLabels(s.showAtomLabels);
    setLabelFixedSize(s.labelFixedSize);
    setLabelScale(s.labelScale);
    setShowAxes(s.showAxes);
    setCameraProjection(s.cameraProjection);
    setGeometryQuality(s.geometryQuality);
    setShowDipole(s.showDipole);
    setDipoleConvention(s.dipoleConvention);
    setDipoleScale(s.dipoleScale);
    setOrbitalMode(s.orbitalMode);
    setIsovalue(s.isovalue);
    setOrbitalOpacity(s.orbitalOpacity);
    setPaletteId(s.paletteId);
    setGridResolution(s.gridResolution);
    setWorkerThreads(s.workerThreads);
    setGridCacheLimit(s.gridCacheLimit);
    setDecimalSeparator(s.decimalSeparator);
    setIrFwhm(s.irFwhm);
    setUvVisBroadeningUnit(s.uvVisBroadeningUnit);
    setUvVisFwhmEv(s.uvVisFwhmEv);
    setUvVisFwhmNm(s.uvVisFwhmNm);
    setUvVisXAxis(s.uvVisXAxis);
    setUvVisYAxis(s.uvVisYAxis);
    setSecondaryEnergyUnit(s.secondaryEnergyUnit);
    setScreenshotBg(s.screenshotBg);
    setScreenshotScale(s.screenshotScale);
  }, []);

  const currentLiveSettings = useMemo<AppSettings>(
    () => ({
      version: 1,
      language: languageSetting,
      exportLanguage,
      startupMode: savedSettings.startupMode,
      autoRenderHomo: savedSettings.autoRenderHomo,
      enableTabs: savedSettings.enableTabs,
      moleculeStyle,
      showAtomLabels,
      labelFixedSize,
      labelScale,
      showAxes,
      cameraProjection,
      geometryQuality,
      showDipole,
      dipoleConvention,
      dipoleScale,
      orbitalMode,
      isovalue,
      orbitalOpacity,
      paletteId,
      gridResolution,
      workerThreads,
      gridCacheLimit,
      decimalSeparator,
      irFwhm,
      uvVisBroadeningUnit,
      uvVisFwhmEv,
      uvVisFwhmNm,
      uvVisXAxis,
      uvVisYAxis,
      secondaryEnergyUnit,
      screenshotBg,
      screenshotScale,
    }),
    [
      languageSetting,
      exportLanguage,
      savedSettings.startupMode,
      savedSettings.autoRenderHomo,
      savedSettings.enableTabs,
      moleculeStyle,
      showAtomLabels,
      labelFixedSize,
      labelScale,
      showAxes,
      cameraProjection,
      geometryQuality,
      showDipole,
      dipoleConvention,
      dipoleScale,
      orbitalMode,
      isovalue,
      orbitalOpacity,
      paletteId,
      gridResolution,
      workerThreads,
      gridCacheLimit,
      decimalSeparator,
      irFwhm,
      uvVisBroadeningUnit,
      uvVisFwhmEv,
      uvVisFwhmNm,
      uvVisXAxis,
      uvVisYAxis,
      secondaryEnergyUnit,
      screenshotBg,
      screenshotScale,
    ]
  );

  const handleSaveSettings = (next: AppSettings, applyImmediately: boolean) => {
    saveSettings(next);
    setSavedSettings(next);
    setLanguageSetting(next.language);
    setExportLanguage(next.exportLanguage);
    if (applyImmediately) applySettingsToLive(next);

    const nextLoc = resolveLocale(next.language);
    let collapsedCount = 0;

    if (!next.enableTabs) {
      const currentTabs = tabsRef.current;
      const keepId = activeTabIdRef.current;
      const kept = currentTabs.find((tab) => tab.id === keepId) ?? currentTabs[0] ?? null;
      collapsedCount = Math.max(0, currentTabs.length - (kept ? 1 : 0));

      for (const tab of currentTabs) {
        if (!kept || (tab.id !== kept.id && tab.dataset.id !== kept.dataset.id)) {
          orbitalEngine.evictCacheByPrefix(`${tab.dataset.id}:`);
        }
      }

      const nextTabs = kept ? [kept] : [];
      const nextActiveId = kept ? kept.id : null;
      tabsRef.current = nextTabs;
      activeTabIdRef.current = nextActiveId;
      setTabs(nextTabs);
      setActiveTabId(nextActiveId);
    }

    pushToast(
      collapsedCount > 0
        ? translate(nextLoc, 'toast.tabsCollapsed')
        : translate(nextLoc, 'toast.settingsSaved'),
      collapsedCount > 0 ? 'info' : 'success'
    );
  };

  const handleSaveCurrentAsDefaults = () => {
    saveSettings(currentLiveSettings);
    setSavedSettings(currentLiveSettings);
    pushToast(t('toast.defaultsSaved'), 'success');
  };

  // File loading & parsing (.out, .gbw, .json, .molden, .cube, .xyz, .hess)
  const handleFiles = useCallback(
    async (files: FileList) => {
      let workingTabs = [...tabsRef.current];
      let workingActiveId = activeTabIdRef.current;
      const useTabs = enableTabsRef.current;
      const autoHomo = autoRenderHomoRef.current;

      for (const file of Array.from(files)) {
        const lower = file.name.toLowerCase();
        try {
          if (lower.endsWith('.gbw')) {
            const buf = await file.arrayBuffer();
            const info = inspectGbwBinary(buf, file.name);
            setGbwInfo(info);
            setGbwModalOpen(true);
            continue;
          }

          const text = await file.text();
          let parsed: MoleculeDataset;
          if (lower.endsWith('.json')) {
            parsed = parseOrcaJson(text, file.name);
          } else if (
            lower.endsWith('.molden') ||
            lower.endsWith('.molden.input') ||
            lower.endsWith('.mkl')
          ) {
            parsed = parseMolden(text, file.name);
          } else if (lower.endsWith('.cube') || lower.endsWith('.cub')) {
            parsed = parseCube(text, file.name);
          } else if (lower.endsWith('.hess')) {
            parsed = parseOrcaHess(text, file.name);
          } else if (lower.endsWith('.xyz')) {
            parsed = parseXyz(text, file.name);
          } else {
            parsed = parseOrcaOut(text, file.name);
          }

          const activeIdx = workingTabs.findIndex((tab) => tab.id === workingActiveId);
          const activeSession = activeIdx >= 0 ? workingTabs[activeIdx] : null;
          const { dataset: finalDs, merged } = mergeDatasetsIfCompatible(
            activeSession?.dataset ?? null,
            parsed
          );

          if (merged && activeSession) {
            const nextOrbKey =
              parsed.sourceFormat === 'cube' && finalDs.orbitals.length > 0
                ? `${finalDs.orbitals[finalDs.orbitals.length - 1].spin}-${
                    finalDs.orbitals[finalDs.orbitals.length - 1].index
                  }`
                : activeSession.selectedOrbitalKey ?? getDefaultOrbitalKey(finalDs, autoHomo);
            const updatedSession: MoleculeTabSession = {
              ...activeSession,
              dataset: finalDs,
              selectedOrbitalKey: nextOrbKey,
              showOrbital: parsed.sourceFormat === 'cube' ? true : activeSession.showOrbital,
            };
            workingTabs = workingTabs.map((tab, idx) =>
              idx === activeIdx ? updatedSession : tab
            );
          } else {
            const newSession = createTabSession(finalDs, autoHomo);
            if (useTabs) {
              workingTabs = [...workingTabs, newSession];
            } else {
              for (const oldTab of workingTabs) {
                if (oldTab.dataset.id !== finalDs.id) {
                  orbitalEngine.evictCacheByPrefix(`${oldTab.dataset.id}:`);
                }
              }
              workingTabs = [newSession];
            }
            workingActiveId = newSession.id;
            setOptPlaying(false);
            setSelectedAtoms([]);
            setInspectorTab('overview');
          }

          tabsRef.current = workingTabs;
          activeTabIdRef.current = workingActiveId;
          setTabs(workingTabs);
          setActiveTabId(workingActiveId);

          const severeImag = (finalDs.frequencies ?? []).filter((m) => m.freqCm1 < -50);
          if (severeImag.length > 0) {
            pushToast(
              t('toast.severeImag', {
                count: severeImag.length,
                list: severeImag.map((m) => m.freqCm1.toFixed(0)).join(', '),
              }),
              'error'
            );
          } else if (merged) {
            pushToast(t('toast.merged', { file: file.name }), 'success');
          } else {
            pushToast(
              t('toast.opened', { file: file.name, atoms: finalDs.atoms.length }),
              'success'
            );
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : t('toast.readFailed');
          pushToast(`${file.name}: ${msg}`, 'error');
        }
      }
    },
    [pushToast, t]
  );

  const handleLoadDemo = useCallback(
    (demoId: string) => {
      const demo = getDemoDataset(demoId);
      const useTabs = enableTabsRef.current;
      const autoHomo = autoRenderHomoRef.current;
      const currentTabs = tabsRef.current;

      if (useTabs) {
        const existing = currentTabs.find((tab) => tab.dataset.id === demo.id);
        if (existing) {
          activeTabIdRef.current = existing.id;
          setActiveTabId(existing.id);
        } else {
          const newTab = createTabSession(demo, autoHomo);
          const nextTabs = [...currentTabs, newTab];
          tabsRef.current = nextTabs;
          activeTabIdRef.current = newTab.id;
          setTabs(nextTabs);
          setActiveTabId(newTab.id);
        }
      } else {
        for (const oldTab of currentTabs) {
          if (oldTab.dataset.id !== demo.id) {
            orbitalEngine.evictCacheByPrefix(`${oldTab.dataset.id}:`);
          }
        }
        const singleTab = createTabSession(demo, autoHomo);
        tabsRef.current = [singleTab];
        activeTabIdRef.current = singleTab.id;
        setTabs([singleTab]);
        setActiveTabId(singleTab.id);
      }

      setOptPlaying(false);
      setSelectedAtoms([]);
      setInspectorTab('overview');
      setDemoMenuOpen(false);
      pushToast(t('toast.demoLoaded', { name: localizeDemoName(demoId, activeLocale) }), 'info');
    },
    [activeLocale, pushToast, t]
  );

  const handleSelectTab = useCallback((tabId: string) => {
    if (tabId === activeTabIdRef.current) return;
    setOptPlaying(false);
    setSelectedAtoms([]);
    activeTabIdRef.current = tabId;
    setActiveTabId(tabId);
  }, []);

  const handleCloseTab = useCallback((tabId: string) => {
    const currentTabs = tabsRef.current;
    const idx = currentTabs.findIndex((tab) => tab.id === tabId);
    if (idx < 0) return;

    const closing = currentTabs[idx];
    const nextTabs = currentTabs.filter((tab) => tab.id !== tabId);
    if (!nextTabs.some((tab) => tab.dataset.id === closing.dataset.id)) {
      orbitalEngine.evictCacheByPrefix(`${closing.dataset.id}:`);
    }

    tabsRef.current = nextTabs;
    setTabs(nextTabs);

    if (tabId === activeTabIdRef.current) {
      setOptPlaying(false);
      setSelectedAtoms([]);
      if (nextTabs.length === 0) {
        activeTabIdRef.current = null;
        setActiveTabId(null);
        setOrbitalGrid(null);
        setIsoStats(null);
        setInspectorTab('overview');
      } else {
        const neighbor = nextTabs[Math.min(idx, nextTabs.length - 1)];
        activeTabIdRef.current = neighbor.id;
        setActiveTabId(neighbor.id);
      }
    }
  }, []);

  // Auto-fallback to Overview if the active tab is not available for the current dataset
  useEffect(() => {
    const visible = getVisibleInspectorTabIds(dataset);
    if (!visible.includes(inspectorTab)) {
      setInspectorTab('overview');
    }
  }, [dataset, inspectorTab]);

  // Auto-reset charge/spin overlay if the newly loaded dataset lacks the selected scheme
  useEffect(() => {
    if (!dataset) {
      setAtomOverlayMode('none');
      return;
    }
    const n = dataset.atoms.length;
    const valid =
      atomOverlayMode === 'none' ||
      (atomOverlayMode === 'charge-mulliken' && dataset.atomicCharges?.mulliken?.length === n) ||
      (atomOverlayMode === 'charge-loewdin' && dataset.atomicCharges?.loewdin?.length === n) ||
      (atomOverlayMode === 'spin-mulliken' && dataset.atomicSpins?.mulliken?.length === n) ||
      (atomOverlayMode === 'spin-loewdin' && dataset.atomicSpins?.loewdin?.length === n);
    if (!valid) {
      setAtomOverlayMode('none');
    }
  }, [dataset, atomOverlayMode]);

  const handleExportPopulationXlsx = useCallback(
    async (kind: 'charges' | 'spins') => {
      if (!dataset || !viewportRef.current) return;
      const populations = kind === 'charges' ? dataset.atomicCharges : dataset.atomicSpins;
      if (!populations?.mulliken && !populations?.loewdin) return;
      try {
        const snapshot = await viewportRef.current.captureNumberedSnapshot();
        const blob = await buildPopulationXlsxBlob({
          kind,
          atoms: dataset.atoms,
          populations,
          moleculeName: dataset.name,
          solvent: dataset.solvent,
          locale: activeExportLocale,
          imagePngBase64: snapshot.base64,
          imageWidth: snapshot.width,
          imageHeight: snapshot.height,
        });
        const suffix = kind === 'charges' ? 'charges' : 'spins';
        triggerDownload(blob, `${sanitizeFileName(dataset.name)}_${suffix}.xlsx`);
        pushToast(
          t(kind === 'charges' ? 'toast.chargesXlsxSaved' : 'toast.spinsXlsxSaved'),
          'success'
        );
      } catch (err) {
        console.error(err);
        pushToast(t('toast.xlsxError'), 'error');
      }
    },
    [dataset, activeExportLocale, pushToast, t]
  );

  const handleClearCanvas = () => {
    orbitalEngine.clearCache();
    tabsRef.current = [];
    activeTabIdRef.current = null;
    setTabs([]);
    setActiveTabId(null);
    setOrbitalGrid(null);
    setIsoStats(null);
    setOptPlaying(false);
    setSelectedAtoms([]);
    setAtomOverlayMode('none');
    setInspectorTab('overview');
    pushToast(t('toast.canvasCleared'), 'info');
  };

  const activeVibMode = useMemo<VibrationalMode | null>(() => {
    if (!dataset?.frequencies || selectedVibModeIndex === null) return null;
    return dataset.frequencies.find((m) => m.mode === selectedVibModeIndex) ?? null;
  }, [dataset, selectedVibModeIndex]);

  const handleSelectVibMode = useCallback(
    (mode: VibrationalMode | null) => {
      if (!mode) {
        updateActiveTab((tab) => ({
          ...tab,
          selectedVibModeIndex: null,
          vibPlaying: false,
          vibStaticArrows: false,
        }));
        return;
      }
      // Vibrations are defined around the equilibrium geometry (last opt step)
      setOptPlaying(false);
      updateActiveTab((tab) => ({
        ...tab,
        optStepIndex:
          tab.dataset.optimizationSteps.length > 0
            ? tab.dataset.optimizationSteps.length - 1
            : tab.optStepIndex,
        selectedVibModeIndex: mode.mode,
        vibPlaying:
          mode.displacements && mode.displacements.length > 0 ? !tab.vibStaticArrows : false,
      }));
    },
    [updateActiveTab]
  );

  const handleToggleVibPlaying = useCallback(() => {
    updateActiveTab((tab) => {
      if (tab.vibStaticArrows) {
        return { ...tab, vibStaticArrows: false, vibPlaying: true };
      }
      return { ...tab, vibPlaying: !tab.vibPlaying };
    });
  }, [updateActiveTab]);

  const handleToggleVibStaticArrows = useCallback(() => {
    updateActiveTab((tab) => {
      const next = !tab.vibStaticArrows;
      return {
        ...tab,
        vibStaticArrows: next,
        vibPlaying: next ? false : tab.vibPlaying,
      };
    });
  }, [updateActiveTab]);

  const handleSetGibbsReference = useCallback(() => {
    if (!dataset || dataset.gibbsEnergyEh === undefined) return;
    const ref: GibbsReference = {
      name: dataset.sourceFormat === 'demo' ? localizeDemoName(dataset.id, activeLocale) : dataset.name,
      formula: dataset.formula,
      sourceFile: dataset.sourceFile,
      gibbsEnergyEh: dataset.gibbsEnergyEh,
      savedAt: Date.now(),
    };
    saveGibbsReference(ref);
    setGibbsRef(ref);
    pushToast(
      t('toast.gibbsRefSet', {
        g: ref.gibbsEnergyEh.toFixed(6),
        name: ref.name,
      }),
      'success'
    );
  }, [dataset, activeLocale, pushToast, t]);

  const handleClearGibbsReference = useCallback(() => {
    clearGibbsReference();
    setGibbsRef(null);
    pushToast(t('toast.gibbsRefCleared'), 'info');
  }, [pushToast, t]);

  const handleSelectOrbital = useCallback(
    (mo: MolecularOrbital) => {
      updateActiveTab((tab) => ({
        ...tab,
        selectedOrbitalKey: `${mo.spin}-${mo.index}`,
        showOrbital: true,
      }));
      if (!mo.cubeGrid && (!dataset?.basisSet || !mo.coefficients)) {
        pushToast(t('toast.noMoCoeffs'), 'info');
      }
    },
    [dataset, pushToast, t, updateActiveTab]
  );

  const handleToggleAtomSelect = useCallback((atomIdx: number) => {
    setSelectedAtoms((prev) => {
      if (prev.includes(atomIdx)) return prev.filter((i) => i !== atomIdx);
      if (prev.length >= 3) return [atomIdx];
      return [...prev, atomIdx];
    });
  }, []);

  const handleCameraPreset = (preset: CameraPreset) => {
    viewportRef.current?.setCameraPreset(preset);
  };

  // Screenshot -> Clipboard (image/png)
  const handleCopyScreenshot = async () => {
    if (!viewportRef.current) return;
    setIsExporting(true);
    try {
      const blob = await viewportRef.current.captureScreenshot({
        bg: screenshotBg,
        scale: screenshotScale,
      });
      if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        pushToast(t('toast.shotCopied', { scale: screenshotScale }), 'success');
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      pushToast(t('toast.shotClipboardBlocked'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  // Screenshot -> Download PNG file
  const handleSaveScreenshot = async () => {
    if (!viewportRef.current) return;
    setIsExporting(true);
    try {
      const blob = await viewportRef.current.captureScreenshot({
        bg: screenshotBg,
        scale: screenshotScale,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const exportName =
        dataset?.sourceFormat === 'demo'
          ? localizeDemoName(dataset.id, activeExportLocale)
          : dataset?.name || 'orcaview';
      const safeName = sanitizeFileName(exportName);
      const orbPart = selectedOrbital && showOrbital ? `_MO${selectedOrbital.index}` : '';
      a.href = url;
      a.download = `${safeName}${orbPart}_${screenshotScale}x.png`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast(t('toast.shotSaved', { scale: screenshotScale }), 'success');
    } catch {
      pushToast(t('toast.shotFailed'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const exportMoleculeTitle = useMemo(() => {
    if (!dataset) return 'molecule';
    if (dataset.sourceFormat === 'demo') {
      return localizeDemoName(dataset.id, activeExportLocale);
    }
    return dataset.name;
  }, [dataset, activeExportLocale]);

  const handleCopyXyz = async () => {
    if (activeAtoms.length === 0) return;
    const step = dataset?.optimizationSteps[optStepIndex];
    const text = formatXyzStep(
      activeAtoms,
      exportMoleculeTitle,
      step?.step ?? optStepIndex + 1,
      step?.energyEh ?? dataset?.totalEnergyEh ?? null,
      activeExportLocale
    );
    try {
      await navigator.clipboard.writeText(text);
      pushToast(t('toast.xyzCopied', { step: optStepIndex + 1 }), 'success');
    } catch {
      pushToast(t('toast.xyzCopyFailed'), 'error');
    }
  };

  const handleDownloadStepXyz = () => {
    if (!dataset || activeAtoms.length === 0) return;
    const step = dataset.optimizationSteps[optStepIndex];
    const stepNum = step?.step ?? optStepIndex + 1;
    const text = formatXyzStep(
      activeAtoms,
      exportMoleculeTitle,
      stepNum,
      step?.energyEh ?? dataset.totalEnergyEh ?? null,
      activeExportLocale
    );
    const suffix = dataset.optimizationSteps.length > 1 ? `_step${stepNum}` : '';
    triggerDownload(
      new Blob([text], { type: 'chemical/x-xyz;charset=utf-8' }),
      `${sanitizeFileName(exportMoleculeTitle)}${suffix}.xyz`
    );
    pushToast(t('toast.xyzSaved', { step: stepNum }), 'success');
  };

  const handleDownloadStepMol = () => {
    if (!dataset || activeAtoms.length === 0) return;
    const step = dataset.optimizationSteps[optStepIndex];
    const stepNum = step?.step ?? optStepIndex + 1;
    const text = formatMolV2000(
      activeAtoms,
      activeBonds,
      exportMoleculeTitle,
      stepNum,
      step?.energyEh ?? dataset.totalEnergyEh ?? null,
      dataset.charge,
      activeExportLocale
    );
    const suffix = dataset.optimizationSteps.length > 1 ? `_step${stepNum}` : '';
    triggerDownload(
      new Blob([text], { type: 'chemical/x-mdl-molfile;charset=utf-8' }),
      `${sanitizeFileName(exportMoleculeTitle)}${suffix}.mol`
    );
    pushToast(t('toast.molSaved', { step: stepNum }), 'success');
  };

  const handleDownloadMultiXyz = () => {
    if (!dataset || dataset.optimizationSteps.length < 2) return;
    const text = formatMultiXyz(dataset.optimizationSteps, exportMoleculeTitle, activeExportLocale);
    triggerDownload(
      new Blob([text], { type: 'chemical/x-xyz;charset=utf-8' }),
      `${sanitizeFileName(exportMoleculeTitle)}_trj_${dataset.optimizationSteps.length}steps.xyz`
    );
    pushToast(
      t('toast.multiXyzSaved', { count: dataset.optimizationSteps.length }),
      'success'
    );
  };

  // Subtle single-line caption inside 3D canvas corner
  const viewportCaption = useMemo(() => {
    if (!dataset) return undefined;
    const parts: string[] = [dataset.formula];
    if (dataset.optimizationSteps.length > 1 && (optStepIndex < dataset.optimizationSteps.length - 1 || optPlaying)) {
      const st = dataset.optimizationSteps[optStepIndex];
      parts.push(`${t('common.step')} ${optStepIndex + 1}/${dataset.optimizationSteps.length}`);
      if (st?.energyEh !== null && st?.energyEh !== undefined) {
        parts.push(`E ${st.energyEh.toFixed(5)} Eh`);
      }
    }
    if (selectedOrbital && showOrbital) {
      const fr = computeFrontierOrbitals(dataset.orbitals, selectedOrbital.spin);
      const role = getOrbitalRoleLabel(selectedOrbital, fr);
      if (selectedOrbital.cubeGrid) {
        parts.push(selectedOrbital.label ?? 'Cube');
      } else {
        parts.push(`${role} (${selectedOrbital.energyEv.toFixed(2)} eV)`);
      }
      parts.push(`iso ±${isovalue.toFixed(3)}`);
    }
    if (dataset.dipole && showDipole && dataset.dipole.magnitudeDebye > 0.001) {
      parts.push(`|μ| ${dataset.dipole.magnitudeDebye.toFixed(2)} D`);
    }
    return parts.join(' · ');
  }, [dataset, optStepIndex, optPlaying, selectedOrbital, showOrbital, isovalue, showDipole, t]);

  return (
    <I18nProvider
      languageSetting={languageSetting}
      exportLanguage={exportLanguage}
      onChangeLanguage={handleChangeLanguage}
      onChangeExportLanguage={handleChangeExportLanguage}
    >
      <div className="h-full w-full flex flex-col bg-[#F8FAFC] text-[#0F172A] overflow-hidden">
      {/* Hidden universal file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".out,.log,.txt,.gbw,.json,.molden,.input,.mkl,.cube,.cub,.xyz,.hess"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Strict 3-zone single-row academic top bar */}
      <header className="h-12 shrink-0 flex items-center justify-between gap-4 px-5 bg-white border-b border-slate-200 z-30">
        {/* Zone 1: Single wordmark */}
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          OrcaView
        </span>

        {/* Zone 2: Clean single-line text navigation actions */}
        <nav className="flex items-center gap-5 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('nav.openFile')}
          </button>

          <div ref={demoMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDemoMenuOpen((v) => !v)}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('nav.demos')} ▾
            </button>
            {demoMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-64 rounded-md border border-slate-200 bg-white py-1 shadow-lg z-40">
                {DEMO_CATALOG.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleLoadDemo(d.id)}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-medium text-slate-900">
                      {localizeDemoName(d.id, activeLocale)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {localizeDemoSubtitle(d.id, activeLocale)}
                    </div>
                  </button>
                ))}
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setDemoMenuOpen(false);
                    handleClearCanvas();
                  }}
                  className="w-full px-3.5 py-1.5 text-left text-xs text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                >
                  {t('nav.emptyCanvas')}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('nav.settings')}
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('nav.guide')}
          </button>
        </nav>

        {/* Zone 3: Language & Publication Export switcher + PWA install */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher
            decimalSeparator={decimalSeparator}
            onDecimalSeparatorChange={setDecimalSeparator}
            onNotify={pushToast}
          />
          <PWAInstallButton />
        </div>
      </header>

      {/* Dedicated molecule tab strip immediately below top bar (hidden on weak systems or empty canvas) */}
      {savedSettings.enableTabs && tabs.length > 0 && (
        <MoleculeTabBar
          tabs={tabs}
          activeTabId={activeTabId}
          onSelectTab={handleSelectTab}
          onCloseTab={handleCloseTab}
          onOpenFile={() => fileInputRef.current?.click()}
        />
      )}

      {/* Main split workspace: collapsible academic inspector + full-bleed 3D stage */}
      <main className="relative flex-1 flex min-h-0 overflow-hidden">
        {inspectorOpen ? (
          <InspectorPanel
            dataset={dataset}
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            onCollapse={() => setInspectorOpen(false)}
            activeSpin={activeSpin}
            onSpinChange={(spin) => updateActiveTab((tab) => ({ ...tab, activeSpin: spin }))}
            selectedOrbitalKey={selectedOrbitalKey}
            onSelectOrbital={handleSelectOrbital}
            showOrbital={showOrbital}
            onToggleShowOrbital={() =>
              updateActiveTab((tab) => ({ ...tab, showOrbital: !tab.showOrbital }))
            }
            orbitalGrid={orbitalGrid}
            isComputingOrbital={isComputingOrbital}
            isoStats={isoStats}
            orbitalMode={orbitalMode}
            onOrbitalModeChange={setOrbitalMode}
            isovalue={isovalue}
            onIsovalueChange={setIsovalue}
            orbitalOpacity={orbitalOpacity}
            onOrbitalOpacityChange={setOrbitalOpacity}
            paletteId={paletteId}
            onPaletteChange={setPaletteId}
            gridResolution={gridResolution}
            onGridResolutionChange={setGridResolution}
            secondaryEnergyUnit={secondaryEnergyUnit}
            optStepIndex={optStepIndex}
            onOptStepChange={(idx) => {
              setOptPlaying(false);
              updateActiveTab((tab) => ({
                ...tab,
                optStepIndex: idx,
                selectedVibModeIndex: null,
                vibPlaying: false,
                vibStaticArrows: false,
              }));
            }}
            optPlaying={optPlaying}
            onToggleOptPlaying={() => {
              setOptPlaying((v) => {
                const next = !v;
                if (next) {
                  updateActiveTab((tab) => ({
                    ...tab,
                    selectedVibModeIndex: null,
                    vibPlaying: false,
                    vibStaticArrows: false,
                  }));
                }
                return next;
              });
            }}
            optSpeed={optSpeed}
            onOptSpeedChange={setOptSpeed}
            onDownloadStepXyz={handleDownloadStepXyz}
            onDownloadStepMol={handleDownloadStepMol}
            onDownloadMultiXyz={handleDownloadMultiXyz}
            showDipole={showDipole}
            onToggleDipole={() => setShowDipole((v) => !v)}
            dipoleConvention={dipoleConvention}
            onDipoleConventionChange={setDipoleConvention}
            dipoleScale={dipoleScale}
            onDipoleScaleChange={setDipoleScale}
            labelFixedSize={labelFixedSize}
            onToggleLabelFixedSize={() => setLabelFixedSize((v) => !v)}
            labelScale={labelScale}
            onLabelScaleChange={setLabelScale}
            decimalSeparator={decimalSeparator}
            onDecimalSeparatorChange={setDecimalSeparator}
            irFwhm={irFwhm}
            onIrFwhmChange={setIrFwhm}
            onOpenSpectrumModal={() => setSpectrumModalOpen(true)}
            selectedVibModeIndex={selectedVibModeIndex}
            onSelectVibMode={handleSelectVibMode}
            vibPlaying={vibPlaying}
            onToggleVibPlaying={handleToggleVibPlaying}
            vibAmplitudeMode={vibAmplitudeMode}
            onVibAmplitudeModeChange={(mode) =>
              updateActiveTab((tab) => ({ ...tab, vibAmplitudeMode: mode }))
            }
            vibScale={vibScale}
            onVibScaleChange={(scale) => updateActiveTab((tab) => ({ ...tab, vibScale: scale }))}
            vibStaticArrows={vibStaticArrows}
            onToggleVibStaticArrows={handleToggleVibStaticArrows}
            uvVisBroadeningUnit={uvVisBroadeningUnit}
            onUvVisBroadeningUnitChange={setUvVisBroadeningUnit}
            uvVisFwhmEv={uvVisFwhmEv}
            onUvVisFwhmEvChange={setUvVisFwhmEv}
            uvVisFwhmNm={uvVisFwhmNm}
            onUvVisFwhmNmChange={setUvVisFwhmNm}
            uvVisXAxis={uvVisXAxis}
            uvVisYAxis={uvVisYAxis}
            onOpenUvVisModal={() => setUvVisModalOpen(true)}
            onNotify={pushToast}
            measureMode={measureMode}
            onToggleMeasureMode={() => {
              setMeasureMode((v) => !v);
              setSelectedAtoms([]);
            }}
            selectedAtoms={selectedAtoms}
            onClearSelection={() => setSelectedAtoms([])}
            onOpenFilePicker={() => fileInputRef.current?.click()}
            onOpenGbwHelper={() => {
              setGbwInfo(null);
              setGbwModalOpen(true);
            }}
            onClearCanvas={handleClearCanvas}
            onSaveAsDefaults={handleSaveCurrentAsDefaults}
            onCopyXyz={handleCopyXyz}
            gibbsRef={gibbsRef}
            onSetGibbsReference={handleSetGibbsReference}
            onClearGibbsReference={handleClearGibbsReference}
            atomOverlayMode={atomOverlayMode}
            onAtomOverlayModeChange={setAtomOverlayMode}
            atomOverlayColorMap={atomOverlayColorMap}
            onToggleAtomOverlayColorMap={() => setAtomOverlayColorMap((v) => !v)}
            onExportChargesXlsx={() => handleExportPopulationXlsx('charges')}
            onExportSpinsXlsx={() => handleExportPopulationXlsx('spins')}
          />
        ) : (
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            className="absolute top-1/2 left-0 -translate-y-1/2 z-20 flex items-center justify-center h-14 w-6 rounded-r-md border border-l-0 border-slate-200 bg-white text-slate-500 hover:text-slate-900 shadow-xs cursor-pointer"
            title={t('nav.showInspector')}
            aria-label={t('nav.showInspectorAria')}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        {/* 3D Canvas Stage */}
        <div className="relative flex-1 h-full min-w-0">
          <MoleculeViewport
            ref={viewportRef}
            atoms={activeAtoms}
            bonds={activeBonds}
            dipole={dataset?.dipole}
            atomicCharges={dataset?.atomicCharges}
            atomicSpins={dataset?.atomicSpins}
            atomOverlayMode={atomOverlayMode}
            atomOverlayColorMap={atomOverlayColorMap}
            orbitalGrid={orbitalGrid}
            showOrbital={showOrbital}
            isComputingOrbital={isComputingOrbital}
            moleculeStyle={moleculeStyle}
            showAtomLabels={showAtomLabels}
            labelFixedSize={labelFixedSize}
            labelScale={labelScale}
            showAxes={showAxes}
            cameraProjection={cameraProjection}
            geometryQuality={geometryQuality}
            showDipole={showDipole}
            dipoleConvention={dipoleConvention}
            dipoleScale={dipoleScale}
            orbitalMode={orbitalMode}
            isovalue={isovalue}
            orbitalOpacity={orbitalOpacity}
            paletteId={paletteId}
            measureMode={measureMode}
            selectedAtoms={selectedAtoms}
            onToggleAtomSelect={handleToggleAtomSelect}
            onIsosurfaceStats={setIsoStats}
            onDropFiles={handleFiles}
            onOpenFilePicker={() => fileInputRef.current?.click()}
            onLoadDemo={handleLoadDemo}
            hasDataset={!!dataset}
            viewportCaption={dockVisible ? viewportCaption : undefined}
            vibMode={activeVibMode}
            vibPlaying={vibPlaying}
            vibAmplitudeMode={vibAmplitudeMode}
            vibScale={vibScale}
            vibStaticArrows={vibStaticArrows}
          />

          {/* Compact floating 3D Hessian vibration mini-panel */}
          <VibOverlayControls
            visible={dockVisible && !!activeVibMode}
            mode={activeVibMode}
            playing={vibPlaying}
            onTogglePlaying={handleToggleVibPlaying}
            amplitudeMode={vibAmplitudeMode}
            onAmplitudeModeChange={(mode) =>
              updateActiveTab((tab) => ({ ...tab, vibAmplitudeMode: mode }))
            }
            scale={vibScale}
            onScaleChange={(scale) => updateActiveTab((tab) => ({ ...tab, vibScale: scale }))}
            staticArrows={vibStaticArrows}
            onToggleStaticArrows={handleToggleVibStaticArrows}
            onClose={() => handleSelectVibMode(null)}
          />

          {/* Right-side collapsible molecule movement & rotation panel (collapsed by default) */}
          <MoleculeNavPad
            visible={!!dataset}
            onPan={(dx, dy) => viewportRef.current?.panMolecule(dx, dy)}
            onCenter={() => viewportRef.current?.centerMolecule()}
            onRotate={(yaw, pitch) => viewportRef.current?.rotateMolecule(yaw, pitch)}
            onRoll={(deg) => viewportRef.current?.rollMolecule(deg)}
            onResetView={() => viewportRef.current?.setCameraPreset('reset')}
          />

          {/* Collapsible bottom dock (shown when a molecule is loaded) */}
          {dataset && (
            <BottomDock
              visible={dockVisible}
              onToggleVisible={() => setDockVisible((v) => !v)}
              moleculeStyle={moleculeStyle}
              onMoleculeStyleChange={setMoleculeStyle}
              showAtomLabels={showAtomLabels}
              onToggleLabels={() => setShowAtomLabels((v) => !v)}
              showAxes={showAxes}
              onToggleAxes={() => setShowAxes((v) => !v)}
              showDipole={showDipole}
              onToggleDipole={() => setShowDipole((v) => !v)}
              hasDipole={!!dataset.dipole && dataset.dipole.magnitudeDebye > 0.001}
              measureMode={measureMode}
              onToggleMeasure={() => {
                setMeasureMode((v) => {
                  const next = !v;
                  if (next) setInspectorTab('tools');
                  else setSelectedAtoms([]);
                  return next;
                });
              }}
              cameraProjection={cameraProjection}
              onProjectionChange={setCameraProjection}
              onCameraPreset={handleCameraPreset}
              screenshotBg={screenshotBg}
              onScreenshotBgChange={setScreenshotBg}
              screenshotScale={screenshotScale}
              onScreenshotScaleChange={setScreenshotScale}
              onCopyScreenshot={handleCopyScreenshot}
              onSaveScreenshot={handleSaveScreenshot}
              isExporting={isExporting}
            />
          )}
        </div>
      </main>

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        savedSettings={savedSettings}
        currentLiveSettings={currentLiveSettings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <GbwHelperModal
        open={gbwModalOpen}
        info={gbwInfo}
        onClose={() => setGbwModalOpen(false)}
      />

      <GuideAboutModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
      />

      {dataset && dataset.frequencies && dataset.frequencies.length > 0 && (
        <IrSpectrumModal
          open={spectrumModalOpen}
          moleculeName={dataset.name}
          formula={dataset.formula}
          modes={dataset.frequencies}
          fwhm={irFwhm}
          onFwhmChange={setIrFwhm}
          onClose={() => setSpectrumModalOpen(false)}
          onNotify={pushToast}
        />
      )}

      {dataset && dataset.electronicTransitions && dataset.electronicTransitions.length > 0 && (
        <UvVisSpectrumModal
          open={uvVisModalOpen}
          moleculeName={dataset.name}
          formula={dataset.formula}
          methodLabel={dataset.tdDftMethod ?? dataset.method}
          transitions={dataset.electronicTransitions}
          broadeningUnit={uvVisBroadeningUnit}
          onBroadeningUnitChange={setUvVisBroadeningUnit}
          fwhmEv={uvVisFwhmEv}
          onFwhmEvChange={setUvVisFwhmEv}
          fwhmNm={uvVisFwhmNm}
          onFwhmNmChange={setUvVisFwhmNm}
          xAxis={uvVisXAxis}
          onXAxisChange={setUvVisXAxis}
          yAxis={uvVisYAxis}
          onYAxisChange={setUvVisYAxis}
          onClose={() => setUvVisModalOpen(false)}
          onNotify={pushToast}
        />
      )}

      {/* Offline PWA connectivity notice */}
      <OfflineIndicator />

      {/* Quiet academic toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed top-16 right-5 z-50 max-w-sm rounded-md border px-3.5 py-2 text-xs font-medium shadow-md ${
            toast.tone === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : toast.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          {toast.text}
        </div>
      )}
      </div>
    </I18nProvider>
  );
}
