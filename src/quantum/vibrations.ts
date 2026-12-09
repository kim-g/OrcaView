import {
  GibbsReference,
  HARTREE_TO_EV,
  VibrationalMode,
  VibrationAmplitudeMode,
} from '../types/quantum';

/** Base visual peak displacement (Å) in normalized amplitude mode at scale = 1.0 */
export const VIB_NORMALIZED_PEAK_ANGSTROM = 0.35;

/** Reference wavenumber (cm^-1) and base factor (Å) for physical ~1/sqrt(|ν|) mode */
export const VIB_ABSOLUTE_REF_CM1 = 1000;
export const VIB_ABSOLUTE_BASE_ANGSTROM = 0.45;
export const VIB_ABSOLUTE_MIN_FREQ_CM1 = 40;
export const VIB_ABSOLUTE_MAX_PEAK_SCALE = 1.8;

/**
 * Computes Cartesian atomic displacement vectors (in Å) for a given vibrational mode,
 * supporting both uniform normalized amplitude and physical ~1/sqrt(|ν|) amplitude scaling.
 */
export function computeModeDisplacements(
  mode: Pick<VibrationalMode, 'freqCm1' | 'displacements'>,
  amplitudeMode: VibrationAmplitudeMode,
  scale: number
): [number, number, number][] {
  const raw = mode.displacements;
  if (!raw || raw.length === 0) return [];

  let sumSq = 0;
  let maxNorm = 0;
  for (let i = 0; i < raw.length; i++) {
    const [dx, dy, dz] = raw[i];
    const n2 = dx * dx + dy * dy + dz * dz;
    sumSq += n2;
    const n = Math.sqrt(n2);
    if (n > maxNorm) maxNorm = n;
  }

  if (maxNorm < 1e-8 || sumSq < 1e-12) {
    return raw.map(() => [0, 0, 0]);
  }

  const clampedScale = Math.max(0.1, scale);

  if (amplitudeMode === 'normalized') {
    const k = (VIB_NORMALIZED_PEAK_ANGSTROM * clampedScale) / maxNorm;
    return raw.map(([dx, dy, dz]) => [dx * k, dy * k, dz * k]);
  }

  // Physical harmonic turning-point scaling: Q_0 ~ 1 / sqrt(|ν|)
  // Normalize the 3N mode eigenvector to unit Euclidean norm first so ORCA/demo inputs behave identically.
  const vecNorm = Math.sqrt(sumSq);
  const absNu = Math.max(Math.abs(mode.freqCm1), VIB_ABSOLUTE_MIN_FREQ_CM1);
  const freqFactor = Math.sqrt(VIB_ABSOLUTE_REF_CM1 / absNu);
  let k = (VIB_ABSOLUTE_BASE_ANGSTROM * clampedScale * freqFactor) / vecNorm;

  // Safety cap against bond inversion on extremely soft modes
  const maxAllowed = VIB_ABSOLUTE_MAX_PEAK_SCALE * clampedScale;
  if (maxNorm * k > maxAllowed) {
    k = maxAllowed / maxNorm;
  }

  return raw.map(([dx, dy, dz]) => [dx * k, dy * k, dz * k]);
}

export interface GibbsDeltaResult {
  deltaEh: number;
  deltaEv: number;
}

/**
 * Computes ΔG = G_current − G_ref in both Hartree (Eh) and electronvolts (eV).
 */
export function computeGibbsDelta(
  currentGibbsEh: number | undefined | null,
  reference: GibbsReference | null
): GibbsDeltaResult | null {
  if (
    currentGibbsEh === undefined ||
    currentGibbsEh === null ||
    !Number.isFinite(currentGibbsEh) ||
    !reference ||
    !Number.isFinite(reference.gibbsEnergyEh)
  ) {
    return null;
  }
  const deltaEh = currentGibbsEh - reference.gibbsEnergyEh;
  return {
    deltaEh,
    deltaEv: deltaEh * HARTREE_TO_EV,
  };
}
