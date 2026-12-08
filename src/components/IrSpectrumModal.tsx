import React, { useMemo, useRef, useState } from 'react';
import { ClipboardCopy, Download, FileCode2, X } from 'lucide-react';
import { VibrationalMode } from '../types/quantum';
import { sanitizeFileName, triggerDownload } from '../utils/exporters';
import { CJK_SVG_FONT_FAMILY, useI18n } from '../i18n';
import { ExportLangChip } from './LanguageSwitcher';

interface IrSpectrumModalProps {
  open: boolean;
  moleculeName: string;
  formula: string;
  modes: VibrationalMode[];
  fwhm: number;
  onFwhmChange: (v: number) => void;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

/**
 * Evaluates Gaussian-broadened IR spectrum on a fine grid.
 * FWHM = 2 * sqrt(2 * ln(2)) * sigma
 */
export function computeGaussianSpectrum(
  modes: VibrationalMode[],
  minX: number,
  maxX: number,
  fwhm: number,
  numPoints = 640
): { xs: number[]; ys: number[]; maxY: number } {
  const sigma = Math.max(0.5, fwhm / 2.354820045);
  const invTwoSigma2 = 1 / (2 * sigma * sigma);
  const active = modes.filter((m) => !m.isZeroMode && m.freqCm1 >= minX - fwhm * 4 && m.freqCm1 <= maxX + fwhm * 4);
  const hasRealIntensity = active.some((m) => m.intensityKmMol > 0.001);

  const xs = new Array<number>(numPoints);
  const ys = new Array<number>(numPoints);
  let maxY = 0;

  for (let i = 0; i < numPoints; i++) {
    const x = minX + (i / (numPoints - 1)) * (maxX - minX);
    let y = 0;
    for (let k = 0; k < active.length; k++) {
      const m = active[k];
      const d = x - m.freqCm1;
      if (Math.abs(d) > sigma * 5) continue;
      // If a freq calculation has no IR intensities (e.g. Raman-only/NumFreq partial), use uniform unit height
      const amp = hasRealIntensity ? m.intensityKmMol : 1.0;
      y += amp * Math.exp(-d * d * invTwoSigma2);
    }
    xs[i] = x;
    ys[i] = y;
    if (y > maxY) maxY = y;
  }

  return { xs, ys, maxY: Math.max(maxY, 1e-4) };
}

export const IrSpectrumModal: React.FC<IrSpectrumModalProps> = ({
  open,
  moleculeName,
  formula,
  modes,
  fwhm,
  onFwhmChange,
  onClose,
  onNotify,
}) => {
  const { t, tExport } = useI18n();
  const [invertX, setInvertX] = useState(true); // Classic IR: 4000 -> 400 cm^-1
  const [peaksDown, setPeaksDown] = useState(true); // Classic transmittance-style downward peaks
  const [autoRange, setAutoRange] = useState(false);
  const [showSticks, setShowSticks] = useState(true);
  const [showPeakLabels, setShowPeakLabels] = useState(true);
  const [includeImaginary, setIncludeImaginary] = useState(true);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number; freq: number; val: number } | null>(null);
  const [exportScale, setExportScale] = useState<2 | 3>(2);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const realModes = useMemo(
    () =>
      modes.filter(
        (m) => !m.isZeroMode && (includeImaginary || !m.isImaginary)
      ),
    [modes, includeImaginary]
  );

  const hasIntensities = useMemo(
    () => realModes.some((m) => m.intensityKmMol > 0.001),
    [realModes]
  );

  const { minX, maxX } = useMemo(() => {
    if (realModes.length === 0) return { minX: 400, maxX: 4000 };
    const minFreq = Math.min(...realModes.map((m) => m.freqCm1));
    const maxFreq = Math.max(...realModes.map((m) => m.freqCm1));
    if (autoRange) {
      const pad = Math.max(150, fwhm * 4);
      return {
        minX: Math.floor((minFreq - pad) / 50) * 50,
        maxX: Math.ceil((maxFreq + pad) / 50) * 50,
      };
    }
    return {
      minX: minFreq < 0 ? Math.floor((minFreq - 120) / 100) * 100 : 400,
      maxX: Math.max(4000, Math.ceil((maxFreq + 150) / 200) * 200),
    };
  }, [realModes, autoRange, fwhm]);

  const spectrum = useMemo(
    () => computeGaussianSpectrum(realModes, minX, maxX, fwhm, 760),
    [realModes, minX, maxX, fwhm]
  );

  if (!open) return null;

  const sigma = fwhm / 2.354820045;
  const W = 920;
  const H = 440;
  const padL = 72;
  const padR = 32;
  const padT = 46;
  const padB = 58;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const mapX = (freq: number) => {
    const t = (freq - minX) / Math.max(maxX - minX, 1);
    return padL + (invertX ? 1 - t : t) * plotW;
  };
  const mapY = (val: number) => {
    const norm = val / (spectrum.maxY * 1.12);
    return peaksDown ? padT + norm * plotH : padT + (1 - norm) * plotH;
  };

  const baselineY = peaksDown ? padT : padT + plotH;

  const curvePath = spectrum.xs
    .map((x, i) => `${i === 0 ? 'M' : 'L'} ${mapX(x).toFixed(2)} ${mapY(spectrum.ys[i]).toFixed(2)}`)
    .join(' ');

  const fillPath =
    curvePath +
    ` L ${mapX(spectrum.xs[spectrum.xs.length - 1]).toFixed(2)} ${baselineY.toFixed(2)}` +
    ` L ${mapX(spectrum.xs[0]).toFixed(2)} ${baselineY.toFixed(2)} Z`;

  // Clean X-axis ticks
  const spanX = maxX - minX;
  const rawStep = spanX / 8;
  const niceSteps = [50, 100, 200, 250, 400, 500, 1000];
  const xStep = niceSteps.find((s) => s >= rawStep) ?? 500;
  const xTicks: number[] = [];
  for (let v = Math.ceil(minX / xStep) * xStep; v <= maxX; v += xStep) {
    xTicks.push(v);
  }

  // Y-axis ticks (5 divisions)
  const yTicks = [0, 0.25, 0.5, 0.75, 1.0].map((frac) => ({
    frac,
    val: frac * spectrum.maxY,
    y: mapY(frac * spectrum.maxY),
  }));

  // Pick top labeled peaks with horizontal collision spacing
  const labeledPeaks = (() => {
    if (!showPeakLabels) return [];
    const sorted = realModes
      .slice()
      .sort((a, b) => (hasIntensities ? b.intensityKmMol - a.intensityKmMol : a.freqCm1 - b.freqCm1));
    const chosen: VibrationalMode[] = [];
    const minPxDist = 42;
    for (const m of sorted) {
      if (hasIntensities && m.intensityKmMol < spectrum.maxY * 0.08) continue;
      const px = mapX(m.freqCm1);
      if (chosen.every((c) => Math.abs(mapX(c.freqCm1) - px) >= minPxDist)) {
        chosen.push(m);
      }
      if (chosen.length >= 12) break;
    }
    return chosen;
  })();

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    if (sx < padL || sx > W - padR || sy < padT || sy > H - padB) {
      setHoverPos(null);
      return;
    }
    const t = (sx - padL) / plotW;
    const freq = minX + (invertX ? 1 - t : t) * (maxX - minX);
    const idx = Math.max(
      0,
      Math.min(spectrum.xs.length - 1, Math.round(((freq - minX) / (maxX - minX)) * (spectrum.xs.length - 1)))
    );
    setHoverPos({
      x: mapX(spectrum.xs[idx]),
      y: mapY(spectrum.ys[idx]),
      freq: spectrum.xs[idx],
      val: spectrum.ys[idx],
    });
  };

  const renderSvgToPngBlob = async (): Promise<Blob> => {
    const svgEl = svgRef.current;
    if (!svgEl) throw new Error('График не найден');
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    // Remove hover crosshair from exported image
    clone.querySelectorAll('[data-no-export="true"]').forEach((n) => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const svgText = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = W * exportScale;
      canvas.height = H * exportScale;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(exportScale, exportScale);
      ctx.drawImage(img, 0, 0, W, H);
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG error'))), 'image/png', 1.0);
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleSaveSvg = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.querySelectorAll('[data-no-export="true"]').forEach((n) => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const svgText = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
    triggerDownload(
      new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }),
      `${sanitizeFileName(moleculeName)}_IR_fwhm${fwhm}.svg`
    );
    onNotify(t('toast.chartSvgSaved'), 'success');
  };

  const handleSavePng = async () => {
    try {
      const blob = await renderSvgToPngBlob();
      triggerDownload(blob, `${sanitizeFileName(moleculeName)}_IR_fwhm${fwhm}_${exportScale}x.png`);
      onNotify(t('toast.chartPngSaved', { scale: exportScale }), 'success');
    } catch {
      onNotify(t('toast.shotFailed'), 'error');
    }
  };

  const handleCopyPng = async () => {
    try {
      const blob = await renderSvgToPngBlob();
      if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        onNotify(t('toast.chartPngCopied', { scale: exportScale }), 'success');
      } else {
        throw new Error('Clipboard unavailable');
      }
    } catch {
      onNotify(t('toast.chartClipboardFailed'), 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-lg border border-slate-200 bg-white shadow-2xl flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-200">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">
              {t('irModal.title')} — {moleculeName}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5 truncate">
              {formula} · {realModes.length} · FWHM = {fwhm} {t('unit.cm1')} (σ = {sigma.toFixed(1)} {t('unit.cm1')})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ExportLangChip />
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Controls bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-100 bg-[#F8FAFC] text-xs">
          {/* Gaussian FWHM slider */}
          <div className="flex items-center gap-3 min-w-[240px]">
            <span className="font-medium text-slate-700 whitespace-nowrap">FWHM:</span>
            <input
              type="range"
              min={4}
              max={150}
              step={1}
              value={fwhm}
              onChange={(e) => onFwhmChange(Number.parseInt(e.target.value, 10))}
              className="w-36"
            />
            <span className="font-mono tabular-nums font-semibold text-[#1D4ED8] w-16 text-right whitespace-nowrap">
              {fwhm} {t('unit.cm1')}
            </span>
          </div>

          {/* Axis & peak direction toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInvertX((v) => !v)}
              className={`px-2.5 py-1 rounded-md border font-mono text-[11px] cursor-pointer whitespace-nowrap ${
                invertX
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {invertX ? '4000 → 400' : '400 → 4000'}
            </button>
            <button
              type="button"
              onClick={() => setPeaksDown((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                peaksDown
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t('irModal.invertY')}
            </button>
            <button
              type="button"
              onClick={() => setAutoRange((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                autoRange
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t('uvModal.autoRange')}
            </button>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 ml-1 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={showSticks}
                onChange={(e) => setShowSticks(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              {t('irModal.sticks')}
            </label>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={showPeakLabels}
                onChange={(e) => setShowPeakLabels(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              {t('irModal.peaks')}
            </label>
            {modes.some((m) => m.isImaginary) && (
              <label
                className="inline-flex items-center gap-1.5 text-[11px] text-rose-700 cursor-pointer whitespace-nowrap"
                title={t('irModal.imagWarning')}
              >
                <input
                  type="checkbox"
                  checked={includeImaginary}
                  onChange={(e) => setIncludeImaginary(e.target.checked)}
                  className="accent-rose-600"
                />
                ν &lt; 0
              </label>
            )}
          </div>
        </div>

        {/* SVG Spectrum Plot */}
        <div className="flex-1 overflow-auto p-4 bg-white flex items-center justify-center">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto max-h-[58vh] block cursor-crosshair border border-slate-200 rounded-md bg-white"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverPos(null)}
          >
            {/* White background for clean SVG/PNG export */}
            <rect x="0" y="0" width={W} height={H} fill="#FFFFFF" />

            {/* Publication title */}
            <text
              x={padL}
              y={26}
              fontFamily={CJK_SVG_FONT_FAMILY}
              fontSize="13"
              fontWeight="600"
              fill="#0F172A"
            >
              {tExport('irModal.title')} — {moleculeName} ({formula})
            </text>
            <text
              x={W - padR}
              y={26}
              textAnchor="end"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="10.5"
              fill="#64748B"
            >
              FWHM = {fwhm} {tExport('unit.cm1')}
            </text>

            {/* Gridlines */}
            {xTicks.map((v) => {
              const x = mapX(v);
              return (
                <g key={v}>
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={H - padB}
                    stroke="#F1F5F9"
                    strokeWidth="1"
                  />
                  <line x1={x} y1={H - padB} x2={x} y2={H - padB + 5} stroke="#64748B" strokeWidth="1" />
                  <text
                    x={x}
                    y={H - padB + 19}
                    textAnchor="middle"
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="10.5"
                    fill="#475569"
                  >
                    {v}
                  </text>
                </g>
              );
            })}

            {yTicks.map((t) => (
              <g key={t.frac}>
                <line
                  x1={padL}
                  y1={t.y}
                  x2={W - padR}
                  y2={t.y}
                  stroke="#F1F5F9"
                  strokeWidth="1"
                />
                <line x1={padL - 5} y1={t.y} x2={padL} y2={t.y} stroke="#64748B" strokeWidth="1" />
                <text
                  x={padL - 9}
                  y={t.y + 3.5}
                  textAnchor="end"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                  fill="#475569"
                >
                  {hasIntensities ? t.val.toFixed(spectrum.maxY < 10 ? 1 : 0) : t.frac.toFixed(2)}
                </text>
              </g>
            ))}

            {/* Zero wavenumber divider when imaginary frequencies are present */}
            {minX < 0 && maxX > 0 && (
              <g>
                <line
                  x1={mapX(0)}
                  y1={padT}
                  x2={mapX(0)}
                  y2={H - padB}
                  stroke="#DC2626"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <text
                  x={mapX(0) + (invertX ? 6 : -6)}
                  y={padT + 14}
                  textAnchor={invertX ? 'start' : 'end'}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="9.5"
                  fill="#DC2626"
                >
                  ν &lt; 0
                </text>
              </g>
            )}

            {/* Gaussian area fill & smooth curve */}
            <path d={fillPath} fill="#1D4ED8" fillOpacity="0.08" />
            <path
              d={curvePath}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />

            {/* Discrete mode sticks */}
            {showSticks &&
              realModes.map((m) => {
                const x = mapX(m.freqCm1);
                const amp = hasIntensities ? m.intensityKmMol : 1.0;
                const y = mapY(amp);
                const isSevere = m.freqCm1 < -50;
                return (
                  <line
                    key={m.mode}
                    x1={x}
                    y1={baselineY}
                    x2={x}
                    y2={y}
                    stroke={isSevere ? '#DC2626' : m.isImaginary ? '#D97706' : '#0F172A'}
                    strokeOpacity={isSevere ? 0.85 : 0.45}
                    strokeWidth={isSevere ? 1.5 : 1}
                  />
                );
              })}

            {/* Peak wavenumber labels */}
            {labeledPeaks.map((m) => {
              const x = mapX(m.freqCm1);
              const amp = hasIntensities ? m.intensityKmMol : 1.0;
              const y = mapY(amp);
              const ty = peaksDown ? Math.min(H - padB - 6, y + 13) : Math.max(padT + 11, y - 7);
              return (
                <text
                  key={`lbl-${m.mode}`}
                  x={x}
                  y={ty}
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="9.5"
                  fontWeight="500"
                  fill={m.freqCm1 < -50 ? '#B91C1C' : '#334155'}
                >
                  {Math.round(m.freqCm1)}
                </text>
              );
            })}

            {/* Frame box */}
            <rect
              x={padL}
              y={padT}
              width={plotW}
              height={plotH}
              fill="none"
              stroke="#334155"
              strokeWidth="1.2"
            />

            {/* Axis captions */}
            <text
              x={padL + plotW / 2}
              y={H - 14}
              textAnchor="middle"
              fontFamily={CJK_SVG_FONT_FAMILY}
              fontSize="12"
              fontWeight="500"
              fill="#0F172A"
            >
              {tExport('irModal.xAxis')}
            </text>
            <text
              x={19}
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 19 ${padT + plotH / 2})`}
              fontFamily={CJK_SVG_FONT_FAMILY}
              fontSize="12"
              fontWeight="500"
              fill="#0F172A"
            >
              {hasIntensities ? tExport('irModal.yAxisInt') : tExport('irModal.yAxisTrans')}
            </text>

            {/* Interactive crosshair probe (excluded from export) */}
            {hoverPos && (
              <g data-no-export="true" pointerEvents="none">
                <line
                  x1={hoverPos.x}
                  y1={padT}
                  x2={hoverPos.x}
                  y2={H - padB}
                  stroke="#64748B"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle cx={hoverPos.x} cy={hoverPos.y} r="3.8" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.5" />
                <rect
                  x={hoverPos.x > W - 180 ? hoverPos.x - 146 : hoverPos.x + 10}
                  y={Math.max(padT + 6, Math.min(H - padB - 38, hoverPos.y - 18))}
                  width="136"
                  height="34"
                  rx="4"
                  fill="#0F172A"
                  fillOpacity="0.92"
                />
                <text
                  x={(hoverPos.x > W - 180 ? hoverPos.x - 146 : hoverPos.x + 10) + 8}
                  y={Math.max(padT + 6, Math.min(H - padB - 38, hoverPos.y - 18)) + 14}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                  fill="#FFFFFF"
                >
                  ν = {hoverPos.freq.toFixed(1)} {t('unit.cm1')}
                </text>
                <text
                  x={(hoverPos.x > W - 180 ? hoverPos.x - 146 : hoverPos.x + 10) + 8}
                  y={Math.max(padT + 6, Math.min(H - padB - 38, hoverPos.y - 18)) + 27}
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="9.5"
                  fill="#CBD5E1"
                >
                  I = {hoverPos.val.toFixed(2)} {hasIntensities ? t('unit.kmmol') : ''}
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Export Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC] text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <span>PNG:</span>
            {([2, 3] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setExportScale(sc)}
                className={`px-2 py-0.5 rounded border font-mono cursor-pointer ${
                  exportScale === sc
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {sc}×
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPng}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" />
              {t('irModal.copyPng')}
            </button>
            <button
              type="button"
              onClick={handleSaveSvg}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5 text-slate-500" />
              {t('irModal.saveSvg')}
            </button>
            <button
              type="button"
              onClick={handleSavePng}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-3.5 py-1.5 font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {t('irModal.savePng')} {exportScale}×
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
