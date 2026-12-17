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
export const EV_TO_CM1 = 8065.5439373492; // CODATA 2018 exact
export const EV_NM_PRODUCT = 1239.8419843320026; // h*c / e in eV*nm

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

export type VibrationAmplitudeMode = 'normalized' | 'absolute';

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
  /** Normalized Cartesian normal-mode displacements [dx, dy, dz] per atom */
  displacements?: [number, number, number][];
}

export interface GibbsReference {
  name: string;
  formula: string;
  sourceFile: string;
  gibbsEnergyEh: number;
  savedAt: number;
}

export interface OrbitalContribution {
  fromIndex: number;
  toIndex: number;
  spin: SpinType;
  /** Weight (c^2), 0..1 */
  weight: number;
  /** Human-readable frontier label e.g. "HOMO→LUMO" or "H-1→L+2" */
  label: string;
  /** Compact label for plot annotations e.g. "H→L" */
  shortLabel: string;
  /** Raw ORCA orbital label e.g. "7a→8a" */
  rawLabel: string;
}

export interface ElectronicTransition {
  /** 1-based sequential state/transition index */
  index: number;
  /** State index inside spin manifold (e.g. 1 for S1, 1 for T1) */
  stateNumber: number;
  /** Clean academic label e.g. "S0→S1", "S0→T1", "D0→D1" */
  label: string;
  /** Raw ORCA 6 transition string e.g. "0-1A -> 1-1A" */
  rawTransition: string;
  /** Target state spin multiplicity (1=singlet, 2=doublet, 3=triplet, etc.) */
  multiplicity: number;
  /** Spin label in Russian e.g. "Синглет", "Триплет", "Дублет" */
  spinLabel: string;
  /** Excitation energy in eV */
  energyEv: number;
  /** Excitation energy in cm^-1 */
  energyCm1: number;
  /** Wavelength in nm */
  wavelengthNm: number;
  /** Dimensionless oscillator strength f_osc */
  fOsc: number;
  /** Squared transition dipole moment D^2 (or T^2) in a.u.^2 */
  dSquared: number;
  /** Cartesian transition dipole moment components (DX, DY, DZ) in a.u. */
  dipoleComponents?: [number, number, number];
  /** Major single-electron orbital excitations sorted by descending weight */
  contributions: OrbitalContribution[];
}

export interface AtomicPopulations {
  mulliken?: number[];
  loewdin?: number[];
}

export type AtomOverlayMode =
  | 'none'
  | 'charge-mulliken'
  | 'charge-loewdin'
  | 'spin-mulliken'
  | 'spin-loewdin';

export interface MoleculeDataset {
  id: string;
  name: string;
  formula: string;
  sourceFile: string;
  sourceFormat: 'orca-out' | 'orca-json' | 'molden' | 'cube' | 'xyz' | 'demo';
  orcaVersion?: string;
  method?: string;
  basisName?: string;
  solvent?: string;
  solventName?: string;
  solvationModel?: string;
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
  atomicCharges?: AtomicPopulations;
  atomicSpins?: AtomicPopulations;
  orbitals: MolecularOrbital[];
  basisSet?: BasisSet;
  hasHessian?: boolean;
  freqMethod?: 'freq' | 'numfreq';
  frequencies?: VibrationalMode[];
  hasTdDft?: boolean;
  tdDftMethod?: string;
  tdDftDipoleType?: 'electric' | 'velocity';
  electronicTransitions?: ElectronicTransition[];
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
export type UvVisBroadeningUnit = 'ev' | 'nm';
export type UvVisXAxis = 'nm' | 'ev';
export type UvVisYAxis = 'eps' | 'fosc' | 'norm';
export type Locale = 'en' | 'ru' | 'de' | 'fr' | 'zh';
export type LanguageSetting = 'auto' | Locale;
export type ExportLanguage = 'ui' | 'en';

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

export type InspectorTabId =
  | 'overview'
  | 'orbitals'
  | 'charges'
  | 'spins'
  | 'frequencies'
  | 'uvvis'
  | 'tools';

export interface MoleculeTabSession {
  id: string;
  dataset: MoleculeDataset;
  optStepIndex: number;
  activeSpin: SpinType;
  selectedOrbitalKey: string | null;
  showOrbital: boolean;
  selectedVibModeIndex: number | null;
  vibPlaying: boolean;
  vibAmplitudeMode: VibrationAmplitudeMode;
  vibScale: number;
  vibStaticArrows: boolean;
}

export interface AppSettings {
  version: number;
  // Language & publication export
  language: LanguageSetting;
  exportLanguage: ExportLanguage;
  // Startup & Workspace
  startupMode: StartupMode;
  autoRenderHomo: boolean;
  enableTabs: boolean;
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
  uvVisBroadeningUnit: UvVisBroadeningUnit;
  uvVisFwhmEv: number;
  uvVisFwhmNm: number;
  uvVisXAxis: UvVisXAxis;
  uvVisYAxis: UvVisYAxis;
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
