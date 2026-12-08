import React, { useState } from 'react';
import {
  HARTREE_TO_CM1,
  HARTREE_TO_EV,
  HARTREE_TO_KCALMOL,
  HARTREE_TO_KJMOL,
  OptimizationStep,
  SecondaryEnergyUnit,
} from '../types/quantum';
import { useI18n } from '../i18n';

interface OptConvergenceChartProps {
  steps: OptimizationStep[];
  currentIndex: number;
  secondaryUnit: SecondaryEnergyUnit;
  onSelectStep: (idx: number) => void;
}

export const OptConvergenceChart: React.FC<OptConvergenceChartProps> = ({
  steps,
  currentIndex,
  secondaryUnit,
  onSelectStep,
}) => {
  const { t } = useI18n();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const points = steps
    .map((s, idx) => ({ idx, step: s.step, energy: s.energyEh }))
    .filter((p): p is { idx: number; step: number; energy: number } => p.energy !== null);

  if (points.length < 2) return null;

  const minE = Math.min(...points.map((p) => p.energy));
  const maxE = Math.max(...points.map((p) => p.energy));
  const spanE = Math.max(maxE - minE, 1e-6);

  const w = 310;
  const h = 112;
  const padL = 48;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xOf = (idx: number) =>
    padL + (steps.length <= 1 ? 0 : (idx / (steps.length - 1)) * plotW);
  const yOf = (e: number) => padT + ((maxE - e) / spanE) * plotH;

  const pathD = points
    .map((p, k) => `${k === 0 ? 'M' : 'L'} ${xOf(p.idx).toFixed(2)} ${yOf(p.energy).toFixed(2)}`)
    .join(' ');

  const areaD =
    pathD +
    ` L ${xOf(points[points.length - 1].idx).toFixed(2)} ${(padT + plotH).toFixed(2)}` +
    ` L ${xOf(points[0].idx).toFixed(2)} ${(padT + plotH).toFixed(2)} Z`;

  const factor =
    secondaryUnit === 'kcalmol'
      ? HARTREE_TO_KCALMOL
      : secondaryUnit === 'cm1'
      ? HARTREE_TO_CM1
      : HARTREE_TO_KJMOL;
  const unitLabel =
    secondaryUnit === 'kcalmol'
      ? t('unit.kcalmol')
      : secondaryUnit === 'cm1'
      ? t('unit.cm1')
      : t('unit.kjmol');

  const activePoint =
    points.find((p) => p.idx === (hoverIdx ?? currentIndex)) ?? points[points.length - 1];
  const deltaFromMin = (activePoint.energy - minE) * factor;
  const deltaEv = (activePoint.energy - minE) * HARTREE_TO_EV;

  return (
    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2 space-y-1">
      <div className="flex items-center justify-between px-1 text-[10.5px] font-mono tabular-nums">
        <span className="font-sans font-medium text-slate-600">
          {t('opt.title')}
        </span>
        <span className="text-slate-700">
          #{activePoint.step}: +{secondaryUnit === 'cm1' ? Math.round(deltaFromMin) : deltaFromMin.toFixed(2)} {unitLabel}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-auto block"
        role="img"
        aria-label={t('opt.aria')}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {/* Horizontal guide lines */}
        <line x1={padL} y1={padT} x2={w - padR} y2={padT} stroke="#E2E8F0" strokeWidth="1" />
        <line
          x1={padL}
          y1={padT + plotH / 2}
          x2={w - padR}
          y2={padT + plotH / 2}
          stroke="#E2E8F0"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
        <line
          x1={padL}
          y1={padT + plotH}
          x2={w - padR}
          y2={padT + plotH}
          stroke="#CBD5E1"
          strokeWidth="1"
        />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#CBD5E1" strokeWidth="1" />

        {/* Y-axis ticks (delta from min in Eh*1000 = mEh for crisp readability) */}
        <text x={padL - 4} y={padT + 3} textAnchor="end" className="fill-slate-400 text-[8.5px] font-mono">
          +{((maxE - minE) * 1000).toFixed(1)}
        </text>
        <text x={padL - 4} y={padT + plotH + 3} textAnchor="end" className="fill-slate-400 text-[8.5px] font-mono">
          0.0 mEh
        </text>

        {/* X-axis endpoints */}
        <text x={padL} y={h - 6} textAnchor="start" className="fill-slate-400 text-[8.5px] font-mono">
          1
        </text>
        <text x={w - padR} y={h - 6} textAnchor="end" className="fill-slate-400 text-[8.5px] font-mono">
          {steps.length}
        </text>

        {/* Subtle area fill & curve */}
        <path d={areaD} fill="#1D4ED8" fillOpacity="0.07" />
        <path d={pathD} fill="none" stroke="#1D4ED8" strokeWidth="1.6" strokeLinejoin="round" />

        {/* Interactive step markers */}
        {points.map((p) => {
          const cx = xOf(p.idx);
          const cy = yOf(p.energy);
          const isCurrent = p.idx === currentIndex;
          const isHover = p.idx === hoverIdx;
          return (
            <g
              key={p.idx}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(p.idx)}
              onClick={() => onSelectStep(p.idx)}
            >
              <circle cx={cx} cy={cy} r={8} fill="transparent" />
              {(isCurrent || isHover) && (
                <line
                  x1={cx}
                  y1={padT}
                  x2={cx}
                  y2={padT + plotH}
                  stroke="#94A3B8"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isCurrent ? 3.8 : isHover ? 3.2 : points.length > 28 ? 1.5 : 2.3}
                fill={isCurrent ? '#1D4ED8' : '#FFFFFF'}
                stroke="#1D4ED8"
                strokeWidth={isCurrent ? 1.8 : 1.2}
              />
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-between px-1 text-[10px] font-mono tabular-nums text-slate-500">
        <span>E = {activePoint.energy.toFixed(6)} Eh</span>
        <span>ΔE = +{deltaEv.toFixed(4)} eV</span>
      </div>
    </div>
  );
};
