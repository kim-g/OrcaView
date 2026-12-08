/**
 * Core quantum-chemistry data structures and visualization configuration types for OrcaView.
 */

export const HARTREE_TO_EV = 27.211386245988; // CODATA 2018 exact recommended value
export const HARTREE_TO_KJMOL = 2625.4996394799;
export const HARTREE_TO_KCALMOL = 627.5094740631;
export const HARTREE_TO_CM1 = 219474.6313632;
export const AU_TO_DEBYE = 2.541746473;
export const BOHR_TO_ANGSTROM = 0.529177210903;
export const ANGSTROM_TO_BOHR = 1.0 / BOHR_TO_ANGSTROM;

export type SpinType = 'alpha' | 'beta';

export interface Atom {
  index: number;
  symbol: string;
  atomicNumber: number;
  x: number; // Angstrom
  y: number; // Angstrom
  z: number; // Angstrom
}

export interface Bond {
  from: number; // Atom index
  to: number;   // Atom index
  order: number; // 1, 1.5 (aromatic), 2, 3
  length: number; // Angstrom
}

export interface OptimizationStep {
  step: number;
  energyEh: number | null;
  atoms: Atom[];
}

export interface DipoleMoment {
  /** Components in atomic units (e*a0) */
  au: [number, number, number];
  /** Components in Debye */
  debye: [number, number, number];
  /** Magnitude in atomic units */
  magnitudeAu: number;
  /** Magnitude in Debye */
  magnitudeDebye: number;
}

export interface GaussianPrimitive {
  exponent: number;
  coefficient: number;
}

export interface BasisShell {
  atomIndex: number;
  /** 0 = S, 1 = P, 2 = D, 3 = F */
  angularMomentum: 0 | 1 | 2 | 3;
  /** True for 5D / 7F pure spherical harmonics (ORCA default), false for 6D / 10F Cartesian */
  isSpherical: boolean;
  /** Ordering convention for basis functions inside this shell */
  ordering: 'orca' | 'molden';
  primitives: GaussianPrimitive[];
}

export interface BasisSet {
  shells: BasisShell[];
  totalFunctions: number;
  /** True if contraction coefficients are already normalized with primitive norm */
  alreadyNormalized?: boolean;
}

export interface MolecularOrbital {
  index: number;
  spin: SpinType;
  occupancy: number;
  energyEh: number;
  energyEv: number;
  symmetry?: string;
  /** MO expansion coefficients matching basisSet.totalFunctions */
  coefficients?: Float32Array;
  /** Optional direct volumetric cube grid (when loaded from .cube) */
  cubeGrid?: VolumetricGrid;
  label?: string;
}

export interface VolumetricGrid {
  nx: number;
  ny: number;
  nz: number;
  /** Origin in Angstrom */
  origin: [number, number, number];
  /** Grid step vectors in Angstrom (voxel spacing) */
  stepX: [number, number, number];
  stepY: [number, number, number];
  stepZ: [number, number, number];
  /** Flat array indexed as ix * ny * nz + iy * nz + iz */
  values: Float32Array;
  min: number;
  max: number;
  /** Computation elapsed time in ms (for performance feedback) */
  computeMs?: number;
  threadsUsed?: number;
}

export interface VibrationalMode {
  mode: number;
  freqCm1: number;
  isImaginary: boolean;
  isZeroMode: boolean;
  /** Molar absorption coefficient L/(mol*cm) */
  eps: number;
  /** Integrated IR intensity in km/mol */
  intensityKmMol: number;
  /** Squared transition dipole moment T**2 in a.u. */
  tSquared: number;
}

export interface MoleculeDataset {
  id: string;
  name: string;
  formula: string;
  sourceFile: string;
  sourceFormat: 'orca-out' | 'orca-json' | 'molden' | 'cube' | 'xyz' | 'demo';
  orcaVersion?: string;
  method?: string;
  basisName?: string;
  charge: number;
  multiplicity: number;
  isUnrestricted: boolean;
  totalEnergyEh?: number;
  gibbsEnergyEh?: number;
  isOptimized?: boolean;
  atoms: Atom[];
  bonds: Bond[];
  optimizationSteps: OptimizationStep[];
  dipole?: DipoleMoment;
  orbitals: MolecularOrbital[];
  basisSet?: BasisSet;
  hasHessian?: boolean;
  freqMethod?: 'freq' | 'numfreq';
  frequencies?: VibrationalMode[];
  warnings: string[];
}

export interface FrontierInfo {
  spin: SpinType;
  homo: MolecularOrbital | null;
  lumo: MolecularOrbital | null;
  gapEh: number | null;
  gapEv: number | null;
}

export type MoleculeStyle = 'ball-and-stick' | 'stick' | 'cpk';
export type OrbitalRenderMode = 'translucent' | 'solid' | 'wireframe';
export type CameraProjection = 'perspective' | 'orthographic';
export type DipoleConvention = 'chemistry' | 'physics';
export type SecondaryEnergyUnit = 'kjmol' | 'kcalmol' | 'cm1';
export type ScreenshotBackground = 'white' | 'slate' | 'transparent';
export type GeometryQuality = 'standard' | 'high' | 'ultra';
export type GridResolution = 40 | 56 | 72 | 96;
export type StartupMode = 'empty' | 'demo-formaldehyde' | 'demo-benzene' | 'demo-water';
export type DecimalSeparator = '.' | ',';

export interface OrbitalPalette {
  id: string;
  name: string;
  positive: string;
  negative: string;
}

export const ORBITAL_PALETTES: OrbitalPalette[] = [
  { id: 'cobalt-carmine', name: 'Кобальт / Кармин', positive: '#2563EB', negative: '#DC2626' },
  { id: 'indigo-ochre', name: 'Индиго / Охра', positive: '#4338CA', negative: '#D97706' },
  { id: 'teal-coral', name: 'Бирюза / Коралл', positive: '#0D9488', negative: '#E11D48' },
  { id: 'forest-plum', name: 'Изумруд / Слива', positive: '#059669', negative: '#7C3AED' },
  { id: 'mono-print', name: 'Монохром (Ч/Б печать)', positive: '#334155', negative: '#94A3B8' },
];

export interface AppSettings {
  version: number;
  // Startup
  startupMode: StartupMode;
  autoRenderHomo: boolean;
  // Molecule & 3D scene
  moleculeStyle: MoleculeStyle;
  showAtomLabels: boolean;
  labelFixedSize: boolean;
  labelScale: number;
  showAxes: boolean;
  cameraProjection: CameraProjection;
  geometryQuality: GeometryQuality;
  // Dipole moment
  showDipole: boolean;
  dipoleConvention: DipoleConvention;
  dipoleScale: number;
  // Orbitals & performance
  orbitalMode: OrbitalRenderMode;
  isovalue: number;
  orbitalOpacity: number;
  paletteId: string;
  gridResolution: GridResolution;
  workerThreads: number;
  gridCacheLimit: number;
  // Frequencies & spectra
  decimalSeparator: DecimalSeparator;
  irFwhm: number;
  // Units & screenshots
  secondaryEnergyUnit: SecondaryEnergyUnit;
  screenshotBg: ScreenshotBackground;
  screenshotScale: 1 | 2 | 3 | 4;
}

export interface GbwInspectionInfo {
  fileName: string;
  fileSizeBytes: number;
  headerMagicHex: string;
  detectedHints: string[];
  baseName: string;
}
