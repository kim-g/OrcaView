import React, { useMemo, useRef, useState } from 'react';
import { ClipboardCopy, Download, FileCode2, X } from 'lucide-react';
import {
  ElectronicTransition,
  EV_NM_PRODUCT,
  EV_TO_CM1,
  UvVisBroadeningUnit,
  UvVisXAxis,
  UvVisYAxis,
} from '../types/quantum';
import { sanitizeFileName, triggerDownload } from '../utils/exporters';
import { CJK_SVG_FONT_FAMILY, useI18n } from '../i18n';
import { ExportLangChip } from './LanguageSwitcher';

/**
 * Standard prefactor for Gaussian-broadened molar absorptivity ε (L/(mol·cm)):
 * f = 4.319e-9 * ∫ ε(ν̃) dν̃  =>  ε_max = (1 / (4.319e-9 * sqrt(π))) * f / σ_cm-1 = 1.3062974e8 * f / σ_cm-1
 * where Gaussian is exp(-((x - x0)/σ)^2) and FWHM = 2 * sqrt(ln(2)) * σ ≈ 1.6651092223 * σ.
 */
const EPS_PREFACTOR = 1.3062974e8;
const FWHM_TO_SIGMA = 1 / (2 * Math.sqrt(Math.LN2)); // ≈ 0.6005612

export interface UvVisSpectrumResult {
  xs: number[];
  ys: number[];
  maxY: number;
  maxFOsc: number;
}

export function computeAutoUvVisRange(
  transitions: ElectronicTransition[],
  xAxis: UvVisXAxis,
  broadeningUnit: UvVisBroadeningUnit,
  fwhmEv: number,
  fwhmNm: number
): { minX: number; maxX: number } {
  const valid = transitions.filter((t) => t.wavelengthNm > 0 && t.energyEv > 0);
  if (valid.length === 0) {
    return xAxis === 'nm' ? { minX: 150, maxX: 600 } : { minX: 1.5, maxX: 8.5 };
  }
  const bright = valid.filter((t) => t.fOsc > 1e-4);
  const pool = bright.length > 0 ? bright : valid;

  if (xAxis === 'nm') {
    const minL = Math.min(...pool.map((t) => t.wavelengthNm));
    const maxL = Math.max(...pool.map((t) => t.wavelengthNm));
    const padLow = broadeningUnit === 'nm' ? Math.max(25, fwhmNm * 2.5) : Math.max(25, minL * 0.18);
    const padHigh = broadeningUnit === 'nm' ? Math.max(35, fwhmNm * 3.0) : Math.max(40, maxL * 0.25);
    const minX = Math.max(50, Math.floor((minL - padLow) / 10) * 10);
    const maxX = Math.max(minX + 60, Math.ceil((maxL + padHigh) / 10) * 10);
    return { minX, maxX };
  }

  const minE = Math.min(...pool.map((t) => t.energyEv));
  const maxE = Math.max(...pool.map((t) => t.energyEv));
  const pad = broadeningUnit === 'ev' ? Math.max(0.5, fwhmEv * 2.8) : 0.8;
  const minX = Math.max(0.2, Math.floor((minE - pad) * 2) / 2);
  const maxX = Math.max(minX + 1.5, Math.ceil((maxE + pad) * 2) / 2);
  return { minX, maxX };
}

export function computeUvVisSpectrum(
  transitions: ElectronicTransition[],
  minX: number,
  maxX: number,
  xAxis: UvVisXAxis,
  yAxis: UvVisYAxis,
  broadeningUnit: UvVisBroadeningUnit,
  fwhmEv: number,
  fwhmNm: number,
  numPoints = 720
): UvVisSpectrumResult {
  const active = transitions.filter((t) => t.fOsc > 0 && t.wavelengthNm > 0 && t.energyEv > 0);
  const sigmaEv = Math.max(0.01, fwhmEv * FWHM_TO_SIGMA);
  const sigmaCm1Const = sigmaEv * EV_TO_CM1;
  const sigmaNm = Math.max(0.5, fwhmNm * FWHM_TO_SIGMA);

  const xs = new Array<number>(numPoints);
  const ys = new Array<number>(numPoints);
  let maxY = 0;
  const maxFOsc = active.reduce((m, t) => (t.fOsc > m ? t.fOsc : m), 0);

  for (let i = 0; i < numPoints; i++) {
    const x = minX + (i / (numPoints - 1)) * (maxX - minX);
    const eEv = xAxis === 'ev' ? x : EV_NM_PRODUCT / Math.max(x, 1);
    const nm = xAxis === 'nm' ? x : EV_NM_PRODUCT / Math.max(x, 0.01);

    let y = 0;
    for (let k = 0; k < active.length; k++) {
      const t = active[k];
      if (broadeningUnit === 'ev') {
        const d = (eEv - t.energyEv) / sigmaEv;
        if (Math.abs(d) > 4.8) continue;
        const g = Math.exp(-d * d);
        if (yAxis === 'fosc') {
          y += t.fOsc * g;
        } else {
          y += ((EPS_PREFACTOR * t.fOsc) / sigmaCm1Const) * g;
        }
      } else {
        const d = (nm - t.wavelengthNm) / sigmaNm;
        if (Math.abs(d) > 4.8) continue;
        const g = Math.exp(-d * d);
        if (yAxis === 'fosc') {
          y += t.fOsc * g;
        } else {
          // Local wavenumber width corresponding to sigmaNm at lambda_i
          const localSigmaCm1 = Math.max(
            50,
            (1e7 * sigmaNm) / Math.max(t.wavelengthNm * t.wavelengthNm, 100)
          );
          y += ((EPS_PREFACTOR * t.fOsc) / localSigmaCm1) * g;
        }
      }
    }

    xs[i] = x;
    ys[i] = y;
    if (y > maxY) maxY = y;
  }

  if (yAxis === 'norm' && maxY > 0) {
    for (let i = 0; i < numPoints; i++) {
      ys[i] /= maxY;
    }
    maxY = 1.0;
  }

  return {
    xs,
    ys,
    maxY: Math.max(maxY, 1e-6),
    maxFOsc: Math.max(maxFOsc, 1e-4),
  };
}

function formatEpsTick(v: number): string {
  if (v === 0) return '0';
  if (v >= 10000) return `${(v / 1000).toFixed(0)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return v.toFixed(0);
}

interface UvVisSpectrumModalProps {
  open: boolean;
  moleculeName: string;
  formula: string;
  methodLabel?: string;
  transitions: ElectronicTransition[];
  broadeningUnit: UvVisBroadeningUnit;
  onBroadeningUnitChange: (u: UvVisBroadeningUnit) => void;
  fwhmEv: number;
  onFwhmEvChange: (v: number) => void;
  fwhmNm: number;
  onFwhmNmChange: (v: number) => void;
  xAxis: UvVisXAxis;
  onXAxisChange: (x: UvVisXAxis) => void;
  yAxis: UvVisYAxis;
  onYAxisChange: (y: UvVisYAxis) => void;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

interface CurveMaximum {
  x: number;
  y: number;
}

interface PlacedCurveMax {
  peak: CurveMaximum;
  px: number;
  anchorY: number;
  boxY: number;
  text: string;
  width: number;
  height: number;
}

interface PlacedLabel {
  tr: ElectronicTransition;
  px: number;
  anchorY: number;
  boxY: number;
  lines: string[];
  width: number;
  height: number;
}

/**
 * Finds local maxima of the summed Gaussian envelope curve with 3-point parabolic
 * sub-grid interpolation so overlapping transitions report accurate composite λ_max / E_max.
 */
function findCurveLocalMaxima(
  xs: number[],
  ys: number[],
  maxY: number,
  minRelHeight = 0.02
): CurveMaximum[] {
  const n = ys.length;
  if (n < 3 || maxY <= 0) return [];
  const threshold = maxY * minRelHeight;
  const raw: CurveMaximum[] = [];

  let i = 1;
  while (i < n - 1) {
    if (ys[i] >= threshold && ys[i] > ys[i - 1]) {
      let j = i;
      while (j < n - 1 && ys[j + 1] === ys[i]) j++;
      if (j < n - 1 && ys[j] > ys[j + 1]) {
        const mid = Math.floor((i + j) / 2);
        let xPeak = xs[mid];
        let yPeak = ys[mid];
        // 3-point parabolic interpolation for sharp single-point peak
        if (i === j && mid > 0 && mid < n - 1) {
          const y0 = ys[mid - 1];
          const y1 = ys[mid];
          const y2 = ys[mid + 1];
          const denom = y0 - 2 * y1 + y2;
          if (Math.abs(denom) > 1e-18) {
            const delta = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom));
            const dx = xs[mid + 1] - xs[mid];
            xPeak = xs[mid] + delta * dx;
            yPeak = Math.max(y1, y1 - 0.25 * (y0 - y2) * delta);
          }
        }
        raw.push({ x: xPeak, y: yPeak });
      }
      i = j + 1;
    } else {
      i++;
    }
  }

  // Merge/suppress maxima closer than 1.5% of the visible span (keep taller peak)
  const minSep = (xs[n - 1] - xs[0]) * 0.015;
  const sortedByHeight = [...raw].sort((a, b) => b.y - a.y);
  const kept: CurveMaximum[] = [];
  for (const p of sortedByHeight) {
    if (!kept.some((k) => Math.abs(k.x - p.x) < minSep)) {
      kept.push(p);
    }
  }
  return kept.sort((a, b) => a.x - b.x);
}

export const UvVisSpectrumModal: React.FC<UvVisSpectrumModalProps> = ({
  open,
  moleculeName,
  formula,
  methodLabel,
  transitions,
  broadeningUnit,
  onBroadeningUnitChange,
  fwhmEv,
  onFwhmEvChange,
  fwhmNm,
  onFwhmNmChange,
  xAxis,
  onXAxisChange,
  yAxis,
  onYAxisChange,
  onClose,
  onNotify,
}) => {
  const { t, tExport, locale } = useI18n();
  const [showSticks, setShowSticks] = useState(true);
  const [showCurveMaxima, setShowCurveMaxima] = useState(true);
  const [showLabelWavelength, setShowLabelWavelength] = useState(true);
  const [showLabelTransition, setShowLabelTransition] = useState(true);
  const [showLabelOrbital, setShowLabelOrbital] = useState(false);
  const [showVisibleStrip, setShowVisibleStrip] = useState(true);
  const [includeTriplets, setIncludeTriplets] = useState(false);
  const [autoRange, setAutoRange] = useState(true);
  const [manualMinX, setManualMinX] = useState<string>('150');
  const [manualMaxX, setManualMaxX] = useState<string>('500');
  const [minLabelFoscPct, setMinLabelFoscPct] = useState<number>(5); // % of max f_osc
  const [maxLabels, setMaxLabels] = useState<number>(8);
  const [exportScale, setExportScale] = useState<2 | 3>(2);
  const [hoverInfo, setHoverInfo] = useState<{
    px: number;
    py: number;
    xVal: number;
    yVal: number;
    nearest: ElectronicTransition | null;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const hasTriplets = useMemo(
    () => transitions.some((t) => t.multiplicity === 3),
    [transitions]
  );

  const activeTransitions = useMemo(
    () => (includeTriplets ? transitions : transitions.filter((t) => t.multiplicity !== 3 || t.fOsc > 0)),
    [transitions, includeTriplets]
  );

  const autoBounds = useMemo(
    () => computeAutoUvVisRange(activeTransitions, xAxis, broadeningUnit, fwhmEv, fwhmNm),
    [activeTransitions, xAxis, broadeningUnit, fwhmEv, fwhmNm]
  );

  const { minX, maxX } = useMemo(() => {
    if (autoRange) return autoBounds;
    const pMin = Number.parseFloat(manualMinX.replace(',', '.'));
    const pMax = Number.parseFloat(manualMaxX.replace(',', '.'));
    if (Number.isFinite(pMin) && Number.isFinite(pMax) && pMax > pMin) {
      return { minX: Math.max(0.05, pMin), maxX: pMax };
    }
    return autoBounds;
  }, [autoRange, autoBounds, manualMinX, manualMaxX]);

  const spectrum = useMemo(
    () =>
      computeUvVisSpectrum(
        activeTransitions,
        minX,
        maxX,
        xAxis,
        yAxis,
        broadeningUnit,
        fwhmEv,
        fwhmNm,
        760
      ),
    [activeTransitions, minX, maxX, xAxis, yAxis, broadeningUnit, fwhmEv, fwhmNm]
  );

  const curveMaxima = useMemo(
    () => findCurveLocalMaxima(spectrum.xs, spectrum.ys, spectrum.maxY, 0.025),
    [spectrum]
  );

  const handleToggleAutoRange = (nextAuto: boolean) => {
    if (!nextAuto) {
      setManualMinX(String(autoBounds.minX));
      setManualMaxX(String(autoBounds.maxX));
    }
    setAutoRange(nextAuto);
  };

  const handleSwitchXAxis = (nextAxis: UvVisXAxis) => {
    onXAxisChange(nextAxis);
    if (!autoRange) {
      const b = computeAutoUvVisRange(activeTransitions, nextAxis, broadeningUnit, fwhmEv, fwhmNm);
      setManualMinX(String(b.minX));
      setManualMaxX(String(b.maxX));
    }
  };

  if (!open) return null;

  const hasStickLabel = showLabelWavelength || showLabelTransition || showLabelOrbital;
  const hasAnyLabel = hasStickLabel || showCurveMaxima;
  const W = 940;
  const H = 470;
  const padL = 78;
  const padR = showSticks && yAxis !== 'fosc' ? 68 : 34;
  const padT = hasStickLabel && showCurveMaxima ? 94 : hasAnyLabel ? 80 : 48;
  const padB = 62;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const baselineY = padT + plotH;

  const mapX = (val: number) => {
    const t = (val - minX) / Math.max(maxX - minX, 1e-6);
    return padL + t * plotW;
  };
  const mapY = (val: number) => {
    const norm = val / (spectrum.maxY * 1.14);
    return padT + (1 - norm) * plotH;
  };
  const mapStickY = (fOsc: number) => {
    if (yAxis === 'fosc') {
      return mapY(fOsc);
    }
    const norm = fOsc / (spectrum.maxFOsc * 1.18);
    return padT + (1 - norm) * plotH;
  };

  const curvePath = spectrum.xs
    .map((x, i) => `${i === 0 ? 'M' : 'L'} ${mapX(x).toFixed(2)} ${mapY(spectrum.ys[i]).toFixed(2)}`)
    .join(' ');

  const fillPath =
    curvePath +
    ` L ${mapX(spectrum.xs[spectrum.xs.length - 1]).toFixed(2)} ${baselineY.toFixed(2)}` +
    ` L ${mapX(spectrum.xs[0]).toFixed(2)} ${baselineY.toFixed(2)} Z`;

  // Nice X-axis ticks
  const spanX = maxX - minX;
  const rawStep = spanX / 8;
  const niceSteps =
    xAxis === 'nm'
      ? [10, 20, 25, 50, 100, 150, 200, 250]
      : [0.2, 0.25, 0.5, 1.0, 1.5, 2.0, 2.5];
  const xStep = niceSteps.find((s) => s >= rawStep) ?? (xAxis === 'nm' ? 200 : 2.0);
  const xTicks: number[] = [];
  for (let v = Math.ceil(minX / xStep) * xStep; v <= maxX + 1e-6; v += xStep) {
    xTicks.push(Number(v.toFixed(4)));
  }

  // Y-axis ticks (5 divisions)
  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((frac) => ({
    frac,
    val: frac * spectrum.maxY,
    y: mapY(frac * spectrum.maxY),
  }));

  const stickTicks = [0, 0.25, 0.5, 0.75, 1.0].map((frac) => ({
    val: frac * spectrum.maxFOsc,
    y: mapStickY(frac * spectrum.maxFOsc),
  }));

  // Visible transitions inside current range
  const inRangeTransitions = activeTransitions.filter((t) => {
    const xv = xAxis === 'nm' ? t.wavelengthNm : t.energyEv;
    return xv >= minX && xv <= maxX;
  });

  // Shared bounding boxes so curve envelope maxima and transition stick labels never collide
  const occupiedBoxes: { px: number; boxY: number; width: number; height: number }[] = [];

  // 1. Place summed Gaussian curve envelope maxima first (highest visual priority)
  const placedCurveMaxima: PlacedCurveMax[] = [];
  if (showCurveMaxima && curveMaxima.length > 0) {
    const topPeaks = [...curveMaxima]
      .sort((a, b) => b.y - a.y)
      .slice(0, 12)
      .sort((a, b) => a.x - b.x);

    for (const peak of topPeaks) {
      const px = mapX(peak.x);
      const anchorY = mapY(peak.y);
      const text =
        xAxis === 'nm'
          ? `${peak.x.toFixed(1)} ${tExport('unit.nm')}`
          : `${peak.x.toFixed(2)} ${tExport('unit.ev')}`;
      const width = Math.max(48, text.length * 6.0 + 10);
      const height = 16;

      let boxY = anchorY - height - 10;
      for (let attempt = 0; attempt < 6; attempt++) {
        const collides = occupiedBoxes.some(
          (o) =>
            Math.abs(o.px - px) < (o.width + width) * 0.54 &&
            !(boxY + height + 2 < o.boxY || boxY > o.boxY + o.height + 2)
        );
        if (!collides) break;
        boxY -= height + 4;
      }
      boxY = Math.max(26, boxY);

      placedCurveMaxima.push({ peak, px, anchorY, boxY, text, width, height });
      occupiedBoxes.push({ px, boxY, width, height });
    }
  }

  // 2. Smart transition stick label placement with greedy vertical staggering
  const placedLabels: PlacedLabel[] = [];
  if (hasStickLabel && inRangeTransitions.length > 0) {
    const fThreshold = (minLabelFoscPct / 100) * spectrum.maxFOsc;
    const candidates = inRangeTransitions
      .filter((t) => (t.fOsc > 0 ? t.fOsc >= fThreshold : minLabelFoscPct === 0))
      .sort((a, b) => b.fOsc - a.fOsc)
      .slice(0, maxLabels)
      .sort((a, b) => {
        const xa = xAxis === 'nm' ? a.wavelengthNm : a.energyEv;
        const xb = xAxis === 'nm' ? b.wavelengthNm : b.energyEv;
        return xa - xb;
      });

    for (const tr of candidates) {
      const xv = xAxis === 'nm' ? tr.wavelengthNm : tr.energyEv;
      const px = mapX(xv);
      // Anchor on the stick top when sticks are visible, otherwise on the curve at xv
      const idx = Math.max(
        0,
        Math.min(
          spectrum.xs.length - 1,
          Math.round(((xv - minX) / Math.max(maxX - minX, 1e-6)) * (spectrum.xs.length - 1))
        )
      );
      const curveY = mapY(spectrum.ys[idx] ?? 0);
      const stickY = showSticks ? mapStickY(tr.fOsc) : curveY;
      const anchorY = showSticks ? stickY : curveY;

      const lines: string[] = [];
      if (showLabelTransition) lines.push(tr.label);
      if (showLabelWavelength) {
        lines.push(
          xAxis === 'nm'
            ? `${tr.wavelengthNm.toFixed(1)} ${tExport('unit.nm')}`
            : `${tr.energyEv.toFixed(2)} ${tExport('unit.ev')}`
        );
      }
      if (showLabelOrbital && tr.contributions.length > 0) {
        const top = tr.contributions[0];
        lines.push(`${top.shortLabel} ${Math.round(top.weight * 100)}%`);
      }
      if (lines.length === 0) continue;

      const maxChars = Math.max(...lines.map((l) => l.length));
      const width = Math.max(46, maxChars * 5.8 + 8);
      const lineH = 11.5;
      const height = lines.length * lineH + 4;

      let boxY = Math.max(padT - height - 2, Math.min(anchorY, curveY) - height - 8);
      // Stagger upwards if colliding with curve maxima or earlier transition labels
      for (let attempt = 0; attempt < 7; attempt++) {
        const collides = occupiedBoxes.some(
          (other) =>
            Math.abs(other.px - px) < (other.width + width) * 0.52 &&
            !(boxY + height + 2 < other.boxY || boxY > other.boxY + other.height + 2)
        );
        if (!collides) break;
        boxY -= height + 4;
      }
      boxY = Math.max(24, boxY);

      placedLabels.push({ tr, px, anchorY, boxY, lines, width, height });
      occupiedBoxes.push({ px, boxY, width, height });
    }
  }

  // Visible spectrum band coordinates (380 - 750 nm)
  const visStartPx = xAxis === 'nm' ? mapX(Math.max(minX, 380)) : 0;
  const visEndPx = xAxis === 'nm' ? mapX(Math.min(maxX, 750)) : 0;
  const showVisNow = showVisibleStrip && xAxis === 'nm' && maxX > 380 && minX < 750 && visEndPx > visStartPx;

  const yAxisTitle =
    yAxis === 'eps'
      ? tExport('uvModal.yAxisEps')
      : yAxis === 'fosc'
      ? tExport('uvModal.yAxisFosc')
      : tExport('uvModal.yAxisNorm');

  const fwhmText =
    broadeningUnit === 'ev'
      ? `FWHM = ${fwhmEv.toFixed(2)} ${tExport('unit.ev')}`
      : `FWHM = ${fwhmNm.toFixed(0)} ${tExport('unit.nm')}`;

  const serializeCleanSvg = (): string | null => {
    const el = svgRef.current;
    if (!el) return null;
    const clone = el.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(W));
    clone.setAttribute('height', String(H));
    clone.querySelectorAll('[data-interactive-only="true"]').forEach((n) => n.remove());
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
  };

  const renderSvgToPngBlob = async (scale: number): Promise<Blob> => {
    const svgText = serializeCleanSvg();
    if (!svgText) throw new Error('SVG not ready');
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error('Failed to load SVG into image'));
        im.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D unavailable');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!pngBlob) throw new Error('PNG encoding failed');
      return pngBlob;
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleDownloadSvg = () => {
    const svgText = serializeCleanSvg();
    if (!svgText) return;
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${sanitizeFileName(moleculeName)}_uvvis.svg`);
    onNotify(t('toast.chartSvgSaved'), 'success');
  };

  const handleDownloadPng = async () => {
    try {
      const blob = await renderSvgToPngBlob(exportScale);
      triggerDownload(blob, `${sanitizeFileName(moleculeName)}_uvvis_${exportScale}x.png`);
      onNotify(t('toast.chartPngSaved', { scale: exportScale }), 'success');
    } catch {
      onNotify(t('toast.shotFailed'), 'error');
    }
  };

  const handleCopyPng = async () => {
    try {
      const blob = await renderSvgToPngBlob(exportScale);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      onNotify(t('toast.chartPngCopied', { scale: exportScale }), 'success');
    } catch {
      onNotify(t('toast.chartClipboardFailed'), 'error');
    }
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    if (sx < padL || sx > padL + plotW || sy < padT || sy > padT + plotH) {
      setHoverInfo(null);
      return;
    }
    const t = (sx - padL) / plotW;
    const xVal = minX + t * (maxX - minX);
    const idx = Math.max(0, Math.min(spectrum.xs.length - 1, Math.round(t * (spectrum.xs.length - 1))));
    const yVal = spectrum.ys[idx] ?? 0;

    let nearest: ElectronicTransition | null = null;
    let bestDistPx = 22;
    for (const tr of inRangeTransitions) {
      const tx = mapX(xAxis === 'nm' ? tr.wavelengthNm : tr.energyEv);
      const d = Math.abs(tx - sx);
      if (d < bestDistPx) {
        bestDistPx = d;
        nearest = tr;
      }
    }

    setHoverInfo({
      px: mapX(spectrum.xs[idx] ?? xVal),
      py: mapY(yVal),
      xVal,
      yVal,
      nearest,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl rounded-lg border border-slate-200 bg-white shadow-xl flex flex-col max-h-[94vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-[#F8FAFC]">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 truncate">
              {t('uvModal.title')} — {moleculeName}
              <span className="ml-2 font-normal text-xs text-slate-500 font-mono">
                {formula}
                {methodLabel ? ` · ${methodLabel}` : ''}
              </span>
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <ExportLangChip />
            <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setExportScale(2)}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  exportScale === 2 ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-500'
                }`}
              >
                2×
              </button>
              <button
                type="button"
                onClick={() => setExportScale(3)}
                className={`px-1.5 py-0.5 rounded cursor-pointer ${
                  exportScale === 3 ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-500'
                }`}
              >
                3×
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyPng}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              title={t('irModal.copyPng')}
            >
              <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" />
              {t('dock.copyClipboard')}
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {t('irModal.savePng')}
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5 text-slate-500" />
              {t('irModal.saveSvg')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ml-1 rounded-md p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Plot Canvas */}
        <div className="p-4 bg-white overflow-y-auto flex-1 space-y-3">
          <div className="rounded-md border border-slate-200 bg-white overflow-hidden">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto block select-none"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverInfo(null)}
            >
              <defs>
                <linearGradient id="uvvis-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                </linearGradient>
                <linearGradient id="uvvis-visible-band" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="18%" stopColor="#2563EB" />
                  <stop offset="35%" stopColor="#06B6D4" />
                  <stop offset="52%" stopColor="#22C55E" />
                  <stop offset="68%" stopColor="#EAB308" />
                  <stop offset="82%" stopColor="#F97316" />
                  <stop offset="100%" stopColor="#DC2626" />
                </linearGradient>
                <clipPath id="uvvis-plot-clip">
                  <rect x={padL} y={padT} width={plotW} height={plotH} />
                </clipPath>
              </defs>

              {/* Solid white background for export */}
              <rect x="0" y="0" width={W} height={H} fill="#FFFFFF" />

              {/* Title & metadata */}
              <text
                x={padL}
                y={18}
                fill="#0F172A"
                fontSize="12.5"
                fontWeight="600"
                fontFamily={CJK_SVG_FONT_FAMILY}
              >
                {moleculeName} ({formula}) — {tExport('uvModal.title')}
              </text>
              <text
                x={W - padR}
                y={18}
                textAnchor="end"
                fill="#64748B"
                fontSize="10.2"
                fontFamily={`JetBrains Mono, ui-monospace, ${CJK_SVG_FONT_FAMILY}`}
              >
                {fwhmText} · n={inRangeTransitions.length}
                {showCurveMaxima && placedCurveMaxima.length > 0 ? ` · ◆ ${tExport('uvModal.legendMaxima')}` : ''}
                {hasStickLabel && placedLabels.length > 0 ? ` · ● ${tExport('uvModal.legendSticks')}` : ''}
              </text>

              {/* Gridlines */}
              {yTicks.map((tk) => (
                <line
                  key={`gy-${tk.frac}`}
                  x1={padL}
                  y1={tk.y}
                  x2={padL + plotW}
                  y2={tk.y}
                  stroke={tk.frac === 0 ? '#94A3B8' : '#E2E8F0'}
                  strokeWidth={tk.frac === 0 ? 1 : 0.75}
                />
              ))}
              {xTicks.map((vx) => (
                <line
                  key={`gx-${vx}`}
                  x1={mapX(vx)}
                  y1={padT}
                  x2={mapX(vx)}
                  y2={baselineY}
                  stroke="#F1F5F9"
                  strokeWidth="0.75"
                />
              ))}

              {/* Subtle visible spectrum strip (380-750 nm) */}
              {showVisNow && (
                <rect
                  x={visStartPx}
                  y={baselineY + 1}
                  width={Math.max(1, visEndPx - visStartPx)}
                  height="4.5"
                  fill="url(#uvvis-visible-band)"
                  opacity="0.7"
                />
              )}

              {/* Gaussian fill & curve */}
              <g clipPath="url(#uvvis-plot-clip)">
                <path d={fillPath} fill="url(#uvvis-area-grad)" />
                <path d={curvePath} fill="none" stroke="#1D4ED8" strokeWidth="2" strokeLinejoin="round" />

                {/* Vertical oscillator strength sticks */}
                {showSticks &&
                  inRangeTransitions.map((tr) => {
                    const px = mapX(xAxis === 'nm' ? tr.wavelengthNm : tr.energyEv);
                    const isTriplet = tr.multiplicity === 3;
                    const topY =
                      tr.fOsc > 0
                        ? mapStickY(tr.fOsc)
                        : baselineY - 6;
                    return (
                      <line
                        key={`st-${tr.index}`}
                        x1={px}
                        y1={baselineY}
                        x2={px}
                        y2={topY}
                        stroke={isTriplet ? '#D97706' : tr.fOsc > 0 ? '#0F172A' : '#94A3B8'}
                        strokeWidth={tr.fOsc >= spectrum.maxFOsc * 0.2 ? 1.5 : 1}
                        strokeOpacity={isTriplet ? 0.75 : tr.fOsc > 0 ? 0.72 : 0.45}
                        strokeDasharray={tr.fOsc === 0 ? '2 2' : undefined}
                      />
                    );
                  })}
              </g>

              {/* Plot border frame */}
              <rect
                x={padL}
                y={padT}
                width={plotW}
                height={plotH}
                fill="none"
                stroke="#334155"
                strokeWidth="1"
              />

              {/* Transition stick annotations with staggered leader lines */}
              {placedLabels.map((lbl) => (
                <g key={`lbl-${lbl.tr.index}`}>
                  <line
                    x1={lbl.px}
                    y1={lbl.anchorY - 1}
                    x2={lbl.px}
                    y2={lbl.boxY + lbl.height}
                    stroke="#64748B"
                    strokeWidth="0.75"
                    strokeDasharray="2 2"
                  />
                  <circle cx={lbl.px} cy={lbl.anchorY} r="2.2" fill="#1D4ED8" />
                  <rect
                    x={lbl.px - lbl.width / 2}
                    y={lbl.boxY}
                    width={lbl.width}
                    height={lbl.height}
                    rx="2"
                    fill="#FFFFFF"
                    fillOpacity="0.92"
                    stroke="#E2E8F0"
                    strokeWidth="0.6"
                  />
                  {lbl.lines.map((line, li) => {
                    const isTrans = showLabelTransition && li === 0;
                    const isOrb = showLabelOrbital && li === lbl.lines.length - 1 && lbl.tr.contributions.length > 0;
                    return (
                      <text
                        key={li}
                        x={lbl.px}
                        y={lbl.boxY + 10.5 + li * 11.5}
                        textAnchor="middle"
                        fill={isTrans ? '#0F172A' : isOrb ? '#1D4ED8' : '#334155'}
                        fontSize={isOrb ? '8.5' : '9.2'}
                        fontWeight={isTrans ? '700' : '500'}
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                      >
                        {line}
                      </text>
                    );
                  })}
                </g>
              ))}

              {/* Summed Gaussian curve envelope maxima (composite peaks) */}
              {placedCurveMaxima.map((cm, idx) => (
                <g key={`cmax-${idx}`}>
                  <line
                    x1={cm.px}
                    y1={cm.anchorY - 3}
                    x2={cm.px}
                    y2={cm.boxY + cm.height}
                    stroke="#BE123C"
                    strokeWidth="0.9"
                    strokeDasharray="2 1.5"
                  />
                  <polygon
                    points={`${cm.px},${cm.anchorY - 3.6} ${cm.px + 3.2},${cm.anchorY} ${cm.px},${cm.anchorY + 3.6} ${cm.px - 3.2},${cm.anchorY}`}
                    fill="#BE123C"
                    stroke="#FFFFFF"
                    strokeWidth="0.7"
                  />
                  <rect
                    x={cm.px - cm.width / 2}
                    y={cm.boxY}
                    width={cm.width}
                    height={cm.height}
                    rx="2"
                    fill="#FFF1F2"
                    fillOpacity="0.96"
                    stroke="#FDA4AF"
                    strokeWidth="0.8"
                  />
                  <text
                    x={cm.px}
                    y={cm.boxY + 11.2}
                    textAnchor="middle"
                    fill="#9F1239"
                    fontSize="9.3"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {cm.text}
                  </text>
                </g>
              ))}

              {/* Left Y-axis ticks & label */}
              {yTicks.map((tk) => (
                <g key={`yt-${tk.frac}`}>
                  <line x1={padL - 4} y1={tk.y} x2={padL} y2={tk.y} stroke="#334155" strokeWidth="1" />
                  <text
                    x={padL - 8}
                    y={tk.y + 3.5}
                    textAnchor="end"
                    fill="#334155"
                    fontSize="10"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {yAxis === 'eps'
                      ? formatEpsTick(tk.val)
                      : yAxis === 'fosc'
                      ? tk.val.toFixed(tk.val < 0.1 && tk.val > 0 ? 3 : 2)
                      : tk.val.toFixed(2)}
                  </text>
                </g>
              ))}
              <text
                transform={`translate(20, ${padT + plotH / 2}) rotate(-90)`}
                textAnchor="middle"
                fill="#0F172A"
                fontSize="11.5"
                fontWeight="600"
                fontFamily={CJK_SVG_FONT_FAMILY}
              >
                {yAxisTitle}
              </text>

              {/* Right secondary Y-axis for f_osc sticks */}
              {showSticks && yAxis !== 'fosc' && (
                <g>
                  {stickTicks.map((tk, i) => (
                    <g key={`rt-${i}`}>
                      <line
                        x1={padL + plotW}
                        y1={tk.y}
                        x2={padL + plotW + 4}
                        y2={tk.y}
                        stroke="#475569"
                        strokeWidth="1"
                      />
                      <text
                        x={padL + plotW + 8}
                        y={tk.y + 3.5}
                        textAnchor="start"
                        fill="#475569"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, ui-monospace, monospace"
                      >
                        {tk.val === 0 ? '0' : tk.val.toFixed(tk.val < 0.1 ? 3 : 2)}
                      </text>
                    </g>
                  ))}
                  <text
                    transform={`translate(${W - 14}, ${padT + plotH / 2}) rotate(90)`}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily={CJK_SVG_FONT_FAMILY}
                  >
                    {tExport('uvModal.rightAxisFosc')}
                  </text>
                </g>
              )}

              {/* X-axis ticks & label */}
              {xTicks.map((vx) => (
                <g key={`xt-${vx}`}>
                  <line
                    x1={mapX(vx)}
                    y1={baselineY}
                    x2={mapX(vx)}
                    y2={baselineY + 5}
                    stroke="#334155"
                    strokeWidth="1"
                  />
                  <text
                    x={mapX(vx)}
                    y={baselineY + 19}
                    textAnchor="middle"
                    fill="#334155"
                    fontSize="10"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                  >
                    {xAxis === 'nm' ? vx.toFixed(0) : vx.toFixed(1)}
                  </text>
                </g>
              ))}
              <text
                x={padL + plotW / 2}
                y={H - 14}
                textAnchor="middle"
                fill="#0F172A"
                fontSize="11.5"
                fontWeight="600"
                fontFamily={CJK_SVG_FONT_FAMILY}
              >
                {xAxis === 'nm' ? tExport('uvModal.xAxisNm') : tExport('uvModal.xAxisEv')}
              </text>

              {/* Interactive crosshair probe (excluded from exported SVG/PNG) */}
              {hoverInfo && (
                <g data-interactive-only="true" pointerEvents="none">
                  <line
                    x1={hoverInfo.px}
                    y1={padT}
                    x2={hoverInfo.px}
                    y2={baselineY}
                    stroke="#1D4ED8"
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                  />
                  <circle cx={hoverInfo.px} cy={hoverInfo.py} r="3.5" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.2" />
                </g>
              )}
            </svg>
          </div>

          {/* Interactive probe bar */}
          <div className="min-h-[26px] rounded border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-[11px] font-mono tabular-nums text-slate-600 flex flex-wrap items-center justify-between gap-2">
            {hoverInfo ? (
              <>
                <span>
                  λ ={' '}
                  <strong className="text-slate-900">
                    {(xAxis === 'nm' ? hoverInfo.xVal : EV_NM_PRODUCT / Math.max(hoverInfo.xVal, 0.01)).toFixed(1)} {t('unit.nm')}
                  </strong>{' '}
                  · E ={' '}
                  <strong className="text-slate-900">
                    {(xAxis === 'ev' ? hoverInfo.xVal : EV_NM_PRODUCT / Math.max(hoverInfo.xVal, 1)).toFixed(3)} {t('unit.ev')}
                  </strong>{' '}
                  · {yAxis === 'eps' ? 'ε' : yAxis === 'fosc' ? 'f' : 'I'} ={' '}
                  <strong className="text-[#1D4ED8]">
                    {yAxis === 'eps' ? Math.round(hoverInfo.yVal).toLocaleString(locale) : hoverInfo.yVal.toFixed(4)}
                  </strong>
                </span>
                {hoverInfo.nearest && (
                  <span className="text-slate-800">
                    <strong>{hoverInfo.nearest.label}</strong> (
                    {hoverInfo.nearest.wavelengthNm.toFixed(1)} {t('unit.nm')}, f ={' '}
                    {hoverInfo.nearest.fOsc.toFixed(4)}
                    {hoverInfo.nearest.contributions[0]
                      ? `, ${hoverInfo.nearest.contributions[0].shortLabel} ${Math.round(
                          hoverInfo.nearest.contributions[0].weight * 100
                        )}%`
                      : ''}
                    )
                  </span>
                )}
              </>
            ) : curveMaxima.length > 0 ? (
              <span className="text-slate-600 truncate">
                <span className="text-[#9F1239] font-semibold">◆ {t('uvModal.legendMaxima')}:</span>{' '}
                {curveMaxima
                  .slice(0, 6)
                  .map((p) => {
                    const xStr =
                      xAxis === 'nm'
                        ? `${p.x.toFixed(1)} ${t('unit.nm')}`
                        : `${p.x.toFixed(2)} ${t('unit.ev')}`;
                    const yStr =
                      yAxis === 'eps'
                        ? `ε=${formatEpsTick(p.y)}`
                        : yAxis === 'fosc'
                        ? `f=${p.y.toFixed(3)}`
                        : `I=${p.y.toFixed(2)}`;
                    return `${xStr} (${yStr})`;
                  })
                  .join(' · ')}
              </span>
            ) : (
              <span className="text-slate-400">
                λ / E / f_osc
              </span>
            )}
          </div>

          {/* Controls grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* Gaussian broadening */}
            <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">{t('uvModal.broadening')}</span>
                <div className="inline-flex p-0.5 bg-slate-200/70 rounded text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => onBroadeningUnitChange('ev')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      broadeningUnit === 'ev'
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {t('unit.ev')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBroadeningUnitChange('nm')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      broadeningUnit === 'nm'
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {t('unit.nm')}
                  </button>
                </div>
              </div>
              {broadeningUnit === 'ev' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0.05}
                    max={1.5}
                    step={0.01}
                    value={fwhmEv}
                    onChange={(e) => onFwhmEvChange(Number.parseFloat(e.target.value))}
                    className="flex-1 accent-[#1D4ED8]"
                  />
                  <span className="font-mono tabular-nums text-slate-800 w-16 text-right">
                    {fwhmEv.toFixed(2)} {t('unit.ev')}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={2}
                    max={100}
                    step={1}
                    value={fwhmNm}
                    onChange={(e) => onFwhmNmChange(Number.parseInt(e.target.value, 10))}
                    className="flex-1 accent-[#1D4ED8]"
                  />
                  <span className="font-mono tabular-nums text-slate-800 w-16 text-right">
                    {fwhmNm.toFixed(0)} {t('unit.nm')}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSticks}
                    onChange={(e) => setShowSticks(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  {t('uvModal.showSticks')}
                </label>
                {xAxis === 'nm' && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showVisibleStrip}
                      onChange={(e) => setShowVisibleStrip(e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    {t('uvModal.showVisBand')}
                  </label>
                )}
                {hasTriplets && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeTriplets}
                      onChange={(e) => setIncludeTriplets(e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    {t('uvModal.showTriplets')} (Tₙ)
                  </label>
                )}
              </div>
            </div>

            {/* Axes & range */}
            <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  {t('uvModal.xLabel')} / {t('uvModal.yLabel')}
                </span>
                <div className="inline-flex p-0.5 bg-slate-200/70 rounded text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => handleSwitchXAxis('nm')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      xAxis === 'nm' ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    X: {t('unit.nm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchXAxis('ev')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      xAxis === 'ev' ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    X: {t('unit.ev')}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 p-0.5 bg-slate-200/70 rounded text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => onYAxisChange('eps')}
                  className={`py-0.5 rounded cursor-pointer ${
                    yAxis === 'eps' ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Y: ε
                </button>
                <button
                  type="button"
                  onClick={() => onYAxisChange('fosc')}
                  className={`py-0.5 rounded cursor-pointer ${
                    yAxis === 'fosc' ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Y: f_osc
                </button>
                <button
                  type="button"
                  onClick={() => onYAxisChange('norm')}
                  className={`py-0.5 rounded cursor-pointer ${
                    yAxis === 'norm' ? 'bg-white text-slate-900 font-semibold shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Y: {t('uvModal.scaleNorm')}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoRange}
                    onChange={(e) => handleToggleAutoRange(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  {t('common.auto')}
                </label>
                {!autoRange ? (
                  <div className="flex items-center gap-1 flex-1 font-mono">
                    <input
                      type="text"
                      value={manualMinX}
                      onChange={(e) => setManualMinX(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px]"
                      aria-label="Min X"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      type="text"
                      value={manualMaxX}
                      onChange={(e) => setManualMaxX(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px]"
                      aria-label="Max X"
                    />
                  </div>
                ) : (
                  <span className="text-slate-500 font-mono tabular-nums ml-auto">
                    {minX}–{maxX} {xAxis === 'nm' ? t('unit.nm') : t('unit.ev')}
                  </span>
                )}
              </div>
            </div>

            {/* Peak labels */}
            <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
              <div className="font-semibold text-slate-800">{t('uvModal.labelsGroup')}</div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#9F1239] font-medium">
                  <input
                    type="checkbox"
                    checked={showCurveMaxima}
                    onChange={(e) => setShowCurveMaxima(e.target.checked)}
                    className="accent-[#BE123C]"
                  />
                  {t('uvModal.lblMaxima')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showLabelWavelength}
                    onChange={(e) => setShowLabelWavelength(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  {xAxis === 'nm' ? t('uvModal.lblWavelength') : t('uvModal.xAxisEv')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showLabelTransition}
                    onChange={(e) => setShowLabelTransition(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  {t('uvModal.lblTransition')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showLabelOrbital}
                    onChange={(e) => setShowLabelOrbital(e.target.checked)}
                    className="accent-[#1D4ED8]"
                  />
                  {t('uvModal.lblOrbitals')}
                </label>
              </div>
              {hasStickLabel && (
                <div className="flex items-center gap-2 text-[11px] pt-0.5">
                  <span className="text-slate-500 whitespace-nowrap">{t('uvModal.minFosc')}:</span>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={minLabelFoscPct}
                    onChange={(e) => setMinLabelFoscPct(Number.parseInt(e.target.value, 10))}
                    className="flex-1 accent-[#1D4ED8]"
                  />
                  <span className="font-mono tabular-nums text-slate-700 w-8 text-right">
                    {minLabelFoscPct}%
                  </span>
                  <select
                    value={maxLabels}
                    onChange={(e) => setMaxLabels(Number.parseInt(e.target.value, 10))}
                    className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px] font-mono text-slate-700"
                    title="Max labels"
                  >
                    <option value={4}>≤4</option>
                    <option value={6}>≤6</option>
                    <option value={8}>≤8</option>
                    <option value={12}>≤12</option>
                    <option value={20}>≤20</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
