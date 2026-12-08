import {
  FrontierInfo,
  HARTREE_TO_CM1,
  HARTREE_TO_EV,
  HARTREE_TO_KCALMOL,
  HARTREE_TO_KJMOL,
  MolecularOrbital,
  SecondaryEnergyUnit,
  SpinType,
} from '../types/quantum';

/**
 * Finds HOMO, LUMO, and energy gap for a given spin channel.
 * An orbital is considered occupied if occupancy >= 0.5 (works for both RHF 2.0 and UHF 1.0).
 */
export function computeFrontierOrbitals(
  orbitals: MolecularOrbital[],
  spin: SpinType = 'alpha'
): FrontierInfo {
  const filtered = orbitals
    .filter((mo) => mo.spin === spin)
    .sort((a, b) => a.index - b.index);

  let homo: MolecularOrbital | null = null;
  let lumo: MolecularOrbital | null = null;

  for (const mo of filtered) {
    if (mo.occupancy >= 0.5) {
      homo = mo;
    } else if (homo !== null && lumo === null) {
      lumo = mo;
      break;
    }
  }

  // Fallback if all orbitals are virtual
  if (!homo && filtered.length > 0 && filtered[0].occupancy < 0.5) {
    lumo = filtered[0];
  }

  const gapEh = homo && lumo ? lumo.energyEh - homo.energyEh : null;
  const gapEv = gapEh !== null ? gapEh * HARTREE_TO_EV : null;

  return { spin, homo, lumo, gapEh, gapEv };
}

export function getOrbitalRoleLabel(
  mo: MolecularOrbital,
  frontier: FrontierInfo
): string {
  if (mo.label && mo.cubeGrid && !frontier.homo) return mo.label;
  if (frontier.homo) {
    const diff = mo.index - frontier.homo.index;
    if (diff === 0) return 'HOMO';
    if (diff === 1) return 'LUMO';
    if (diff < 0 && diff >= -5) return `HOMO${diff}`;
    if (diff > 1 && diff <= 6) return `LUMO+${diff - 1}`;
  }
  return `MO ${mo.index}`;
}

export function formatSecondaryGap(
  gapEh: number,
  unit: SecondaryEnergyUnit
): { value: string; unitLabel: string } {
  switch (unit) {
    case 'kjmol':
      return { value: (gapEh * HARTREE_TO_KJMOL).toFixed(2), unitLabel: 'кДж/моль' };
    case 'kcalmol':
      return { value: (gapEh * HARTREE_TO_KCALMOL).toFixed(2), unitLabel: 'ккал/моль' };
    case 'cm1':
      return { value: Math.round(gapEh * HARTREE_TO_CM1).toLocaleString('ru-RU'), unitLabel: 'см⁻¹' };
  }
}

export function shellFunctionCount(l: 0 | 1 | 2 | 3, isSpherical: boolean): number {
  if (l === 0) return 1;
  if (l === 1) return 3;
  if (l === 2) return isSpherical ? 5 : 6;
  return isSpherical ? 7 : 10;
}
