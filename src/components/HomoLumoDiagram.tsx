import React from 'react';
import { FrontierInfo, MolecularOrbital } from '../types/quantum';
import { getOrbitalRoleLabel } from '../quantum/analysis';
import { useI18n } from '../i18n';

interface HomoLumoDiagramProps {
  orbitals: MolecularOrbital[];
  frontier: FrontierInfo;
  selectedOrbitalKey: string | null;
  canRenderOrbital: (mo: MolecularOrbital) => boolean;
  onSelectOrbital: (mo: MolecularOrbital) => void;
}

export const HomoLumoDiagram: React.FC<HomoLumoDiagramProps> = ({
  orbitals,
  frontier,
  selectedOrbitalKey,
  canRenderOrbital,
  onSelectOrbital,
}) => {
  const { t } = useI18n();
  const spinOrbs = orbitals
    .filter((o) => o.spin === frontier.spin && !o.cubeGrid)
    .sort((a, b) => a.index - b.index);

  if (spinOrbs.length === 0 || (!frontier.homo && !frontier.lumo)) {
    return null;
  }

  // Pick a clean window around HOMO/LUMO (up to 3 below HOMO and 3 above LUMO)
  const pivotIdx = frontier.homo
    ? spinOrbs.findIndex((o) => o.index === frontier.homo!.index)
    : 0;
  const start = Math.max(0, pivotIdx - 3);
  const end = Math.min(spinOrbs.length, pivotIdx + 4);
  const windowOrbs = spinOrbs.slice(start, end);

  const minE = Math.min(...windowOrbs.map((o) => o.energyEv));
  const maxE = Math.max(...windowOrbs.map((o) => o.energyEv));
  const span = Math.max(maxE - minE, 1.0);

  const width = 312;
  const height = 176;
  const padTop = 20;
  const padBot = 18;
  const plotH = height - padTop - padBot;

  // Map energy to Y, then apply mild collision spacing for degenerate levels (e.g. benzene e1g)
  const rawLevels = windowOrbs.map((mo) => ({
    mo,
    y: padTop + ((maxE - mo.energyEv) / span) * plotH,
  }));

  // Group nearly degenerate orbitals (< 0.05 eV apart) horizontally so pairs read clearly!
  const groups: { mo: MolecularOrbital; y: number }[][] = [];
  for (const item of rawLevels) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].mo.energyEv - item.mo.energyEv) < 0.05 && last.length < 3) {
      last.push(item);
    } else {
      groups.push([item]);
    }
  }

  // Enforce minimal vertical separation between distinct groups
  groups.sort((a, b) => a[0].y - b[0].y);
  const minSep = 20;
  for (let i = 1; i < groups.length; i++) {
    if (groups[i][0].y - groups[i - 1][0].y < minSep) {
      const target = groups[i - 1][0].y + minSep;
      groups[i].forEach((g) => (g.y = target));
    }
  }
  const maxAssignedY = groups[groups.length - 1]?.[0].y ?? padTop;
  if (maxAssignedY > height - padBot) {
    const scale = plotH / Math.max(maxAssignedY - groups[0][0].y, 1);
    const y0 = groups[0][0].y;
    for (const grp of groups) {
      grp.forEach((g) => (g.y = padTop + (g.y - y0) * scale));
    }
  }

  let homoY: number | null = null;
  let lumoY: number | null = null;
  for (const grp of groups) {
    for (const item of grp) {
      if (frontier.homo && item.mo.index === frontier.homo.index) homoY = item.y;
      if (frontier.lumo && item.mo.index === frontier.lumo.index) lumoY = item.y;
    }
  }

  return (
    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-2">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="text-[11px] font-medium text-slate-600">
          {t('hl.title')}
        </span>
        <span className="text-[10px] font-mono text-slate-400">
          {t('hl.hint')}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={t('hl.aria')}
      >
        {/* Subtle vertical energy axis */}
        <line x1="58" y1="10" x2="58" y2={height - 10} stroke="#CBD5E1" strokeWidth="1" />
        <text x="53" y="13" textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
          E (eV)
        </text>

        {/* Zero energy reference line if inside range */}
        {minE < 0 && maxE > 0 && (() => {
          const yZero = padTop + (maxE / span) * plotH;
          return (
            <line
              x1="58"
              y1={yZero}
              x2={width - 8}
              y2={yZero}
              stroke="#CBD5E1"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          );
        })()}

        {/* HOMO-LUMO gap bracket */}
        {homoY !== null && lumoY !== null && frontier.gapEv !== null && (
          <g>
            <line
              x1="242"
              y1={lumoY + 2}
              x2="242"
              y2={homoY - 2}
              stroke="#1D4ED8"
              strokeWidth="1.25"
            />
            <polygon points={`242,${lumoY + 1} 239,${lumoY + 6} 245,${lumoY + 6}`} fill="#1D4ED8" />
            <polygon points={`242,${homoY - 1} 239,${homoY - 6} 245,${homoY - 6}`} fill="#1D4ED8" />
            <rect
              x="248"
              y={(homoY + lumoY) / 2 - 9}
              width="58"
              height="18"
              rx="3"
              fill="#EFF6FF"
              stroke="#BFDBFE"
              strokeWidth="1"
            />
            <text
              x="277"
              y={(homoY + lumoY) / 2 + 3}
              textAnchor="middle"
              className="fill-[#1D4ED8] text-[9.5px] font-mono font-semibold"
            >
              {frontier.gapEv.toFixed(2)} eV
            </text>
          </g>
        )}

        {/* Orbital level bars */}
        {groups.map((grp, gIdx) => {
          const totalW = 148;
          const gap = 8;
          const barW = (totalW - gap * (grp.length - 1)) / grp.length;
          const xStart = 76;
          const rep = grp[0];
          const isOccupied = rep.mo.occupancy >= 0.5;

          return (
            <g key={gIdx}>
              {/* Energy value on left axis */}
              <text
                x="53"
                y={rep.y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[9px] font-mono"
              >
                {rep.mo.energyEv.toFixed(2)}
              </text>

              {grp.map((item, k) => {
                const bx = xStart + k * (barW + gap);
                const key = `${item.mo.spin}-${item.mo.index}`;
                const isSelected = selectedOrbitalKey === key;
                const renderable = canRenderOrbital(item.mo);
                const isHomo = frontier.homo?.index === item.mo.index;
                const isLumo = frontier.lumo?.index === item.mo.index;
                const role = getOrbitalRoleLabel(item.mo, frontier);

                const strokeColor = isSelected
                  ? '#1D4ED8'
                  : isHomo
                  ? '#0F172A'
                  : isLumo
                  ? '#DC2626'
                  : isOccupied
                  ? '#475569'
                  : '#94A3B8';

                return (
                  <g
                    key={key}
                    onClick={() => onSelectOrbital(item.mo)}
                    className={renderable ? 'cursor-pointer' : 'cursor-default'}
                  >
                    {/* Invisible generous click hitbox */}
                    <rect
                      x={bx - 2}
                      y={item.y - 9}
                      width={barW + 4}
                      height={18}
                      fill="transparent"
                    />
                    {isSelected && (
                      <rect
                        x={bx - 3}
                        y={item.y - 6}
                        width={barW + 6}
                        height={12}
                        rx="2"
                        fill="#DBEAFE"
                      />
                    )}
                    <line
                      x1={bx}
                      y1={item.y}
                      x2={bx + barW}
                      y2={item.y}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.6 : isHomo || isLumo ? 2.1 : 1.5}
                      strokeDasharray={isOccupied ? undefined : '4 2.5'}
                      strokeLinecap="round"
                    />
                    {/* Electron spin ticks for occupied levels */}
                    {isOccupied && (
                      <text
                        x={bx + barW / 2}
                        y={item.y + 3}
                        textAnchor="middle"
                        className="fill-slate-800 text-[9.5px] font-sans pointer-events-none select-none"
                      >
                        {item.mo.occupancy >= 1.5 ? '↑↓' : '↑'}
                      </text>
                    )}
                    <title>
                      {`${role} (MO ${item.mo.index}): ${item.mo.energyEv.toFixed(4)} eV (${item.mo.energyEh.toFixed(6)} Eh)`}
                    </title>
                  </g>
                );
              })}

              {/* Compact right-side label for HOMO / LUMO */}
              {grp.some((i) => i.mo.index === frontier.homo?.index) && (
                <text
                  x="229"
                  y={rep.y + 3}
                  textAnchor="start"
                  className="fill-slate-900 text-[8.5px] font-mono font-semibold"
                >
                  H
                </text>
              )}
              {grp.some((i) => i.mo.index === frontier.lumo?.index) && (
                <text
                  x="229"
                  y={rep.y + 3}
                  textAnchor="start"
                  className="fill-[#DC2626] text-[8.5px] font-mono font-semibold"
                >
                  L
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
