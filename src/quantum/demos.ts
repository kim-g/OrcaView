import {
  Atom,
  AU_TO_DEBYE,
  BasisSet,
  BasisShell,
  GaussianPrimitive,
  HARTREE_TO_EV,
  MolecularOrbital,
  MoleculeDataset,
} from '../types/quantum';
import { shellFunctionCount } from './analysis';
import { computeHillFormula, inferBonds } from './elements';

// Standard STO-3G contracted Gaussian basis sets (Hehre, Stewart, Pople, J. Chem. Phys. 51, 2657, 1969)
const STO3G_H_1S: GaussianPrimitive[] = [
  { exponent: 3.42525091, coefficient: 0.15432897 },
  { exponent: 0.62391373, coefficient: 0.53532814 },
  { exponent: 0.1688554, coefficient: 0.44463454 },
];

const STO3G_C_1S: GaussianPrimitive[] = [
  { exponent: 71.616837, coefficient: 0.15432897 },
  { exponent: 13.045096, coefficient: 0.53532814 },
  { exponent: 3.5305122, coefficient: 0.44463454 },
];
const STO3G_C_2S: GaussianPrimitive[] = [
  { exponent: 2.9412494, coefficient: -0.09996723 },
  { exponent: 0.6834831, coefficient: 0.39951283 },
  { exponent: 0.2222899, coefficient: 0.70011547 },
];
const STO3G_C_2P: GaussianPrimitive[] = [
  { exponent: 2.9412494, coefficient: 0.15591627 },
  { exponent: 0.6834831, coefficient: 0.60768372 },
  { exponent: 0.2222899, coefficient: 0.39195739 },
];

const STO3G_O_1S: GaussianPrimitive[] = [
  { exponent: 130.70932, coefficient: 0.15432897 },
  { exponent: 23.808861, coefficient: 0.53532814 },
  { exponent: 6.4436083, coefficient: 0.44463454 },
];
const STO3G_O_2S: GaussianPrimitive[] = [
  { exponent: 5.0331513, coefficient: -0.09996723 },
  { exponent: 1.1695961, coefficient: 0.39951283 },
  { exponent: 0.380389, coefficient: 0.70011547 },
];
const STO3G_O_2P: GaussianPrimitive[] = [
  { exponent: 5.0331513, coefficient: 0.15591627 },
  { exponent: 1.1695961, coefficient: 0.60768372 },
  { exponent: 0.380389, coefficient: 0.39195739 },
];

function buildSto3gBasis(atoms: Atom[]): BasisSet {
  const shells: BasisShell[] = [];
  let totalFunctions = 0;
  for (const a of atoms) {
    if (a.symbol === 'H') {
      shells.push({ atomIndex: a.index, angularMomentum: 0, isSpherical: true, ordering: 'molden', primitives: STO3G_H_1S });
      totalFunctions += 1;
    } else if (a.symbol === 'C') {
      shells.push({ atomIndex: a.index, angularMomentum: 0, isSpherical: true, ordering: 'molden', primitives: STO3G_C_1S });
      shells.push({ atomIndex: a.index, angularMomentum: 0, isSpherical: true, ordering: 'molden', primitives: STO3G_C_2S });
      shells.push({ atomIndex: a.index, angularMomentum: 1, isSpherical: true, ordering: 'molden', primitives: STO3G_C_2P });
      totalFunctions += 5;
    } else if (a.symbol === 'O') {
      shells.push({ atomIndex: a.index, angularMomentum: 0, isSpherical: true, ordering: 'molden', primitives: STO3G_O_1S });
      shells.push({ atomIndex: a.index, angularMomentum: 0, isSpherical: true, ordering: 'molden', primitives: STO3G_O_2S });
      shells.push({ atomIndex: a.index, angularMomentum: 1, isSpherical: true, ordering: 'molden', primitives: STO3G_O_2P });
      totalFunctions += 5;
    }
  }
  return { shells, totalFunctions };
}

function makeMo(
  index: number,
  occupancy: number,
  energyEh: number,
  symmetry: string,
  coeffs: number[]
): MolecularOrbital {
  return {
    index,
    spin: 'alpha',
    occupancy,
    energyEh,
    energyEv: energyEh * HARTREE_TO_EV,
    symmetry,
    coefficients: Float32Array.from(coeffs),
  };
}

/**
 * 1. Formaldehyde (CH2O) — B3LYP/def2-TZVP reference energies & dipole,
 *    with authentic STO-3G valence orbital expansion (n_O HOMO, pi*_CO LUMO, pi_CO HOMO-1).
 *    Basis ordering (molden p: px, py, pz):
 *    O(0): 0:1s, 1:2s, 2:2px, 3:2py, 4:2pz
 *    C(1): 5:1s, 6:2s, 7:2px, 8:2py, 9:2pz
 *    H(2): 10:1s   H(3): 11:1s
 *    Geometry in XY plane, C=O along +X (C at -0.53, O at +0.67). Out-of-plane is Z.
 */
function createFormaldehydeDemo(): MoleculeDataset {
  const atoms: Atom[] = [
    { index: 0, symbol: 'O', atomicNumber: 8, x: 0.676, y: 0.0, z: 0.0 },
    { index: 1, symbol: 'C', atomicNumber: 6, x: -0.528, y: 0.0, z: 0.0 },
    { index: 2, symbol: 'H', atomicNumber: 1, x: -1.116, y: 0.939, z: 0.0 },
    { index: 3, symbol: 'H', atomicNumber: 1, x: -1.116, y: -0.939, z: 0.0 },
  ];
  const basisSet = buildSto3gBasis(atoms);
  const dipoleAu: [number, number, number] = [-0.9324, 0.0, 0.0];
  const magAu = Math.hypot(...dipoleAu);

  const orbitals: MolecularOrbital[] = [
    makeMo(0, 2.0, -19.1642, '1a1', [0.996, 0.022, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    makeMo(1, 2.0, -10.2418, '2a1', [0, 0, 0, 0, 0, 0.995, 0.025, 0, 0, 0, 0, 0]),
    makeMo(2, 2.0, -1.0794, '3a1', [-0.21, 0.81, -0.22, 0, 0, -0.09, 0.34, 0.17, 0, 0, 0.11, 0.11]),
    makeMo(3, 2.0, -0.6841, '4a1', [0.09, -0.45, -0.34, 0, 0, -0.14, 0.57, 0.08, 0, 0, 0.36, 0.36]),
    makeMo(4, 2.0, -0.5112, '1b2', [0, 0, 0, 0.38, 0, 0, 0, 0, 0.56, 0, 0.44, -0.44]),
    makeMo(5, 2.0, -0.4785, '5a1', [-0.05, 0.25, 0.72, 0, 0, 0.08, -0.22, -0.51, 0, 0, 0.24, 0.24]),
    // HOMO-1: pi(C=O) bonding out-of-plane (pz)
    makeMo(6, 2.0, -0.4026, '1b1 (π)', [0, 0, 0, 0, 0.77, 0, 0, 0, 0, 0.59, 0, 0]),
    // HOMO: n(O) non-bonding lone pair in-plane (py)
    makeMo(7, 2.0, -0.2683, '2b2 (n)', [0, 0, 0, 0.84, 0, 0, 0, 0, -0.28, 0, -0.37, 0.37]),
    // LUMO: pi*(C=O) antibonding out-of-plane (pz)
    makeMo(8, 0.0, -0.0492, '2b1 (π*)', [0, 0, 0, 0, -0.68, 0, 0, 0, 0, 0.88, 0, 0]),
    // LUMO+1: sigma*(C-H)
    makeMo(9, 0.0, 0.1124, '6a1 (σ*)', [0, 0.12, -0.24, 0, 0, 0, 0.78, -0.32, 0, 0, -0.68, -0.68]),
    // LUMO+2: sigma*(C-H) antisymmetric
    makeMo(10, 0.0, 0.1685, '3b2 (σ*)', [0, 0, 0, -0.22, 0, 0, 0, 0, 0.86, 0, -0.74, 0.74]),
    // LUMO+3: sigma*(C=O)
    makeMo(11, 0.0, 0.2547, '7a1 (σ*)', [0, -0.42, 0.65, 0, 0, 0, 0.52, -0.74, 0, 0, 0.28, 0.28]),
  ];

  // Realistic 5-step optimization trajectory converging to equilibrium
  const factors = [1.09, 1.045, 1.018, 1.004, 1.0];
  const stepEnergies = [-114.48214, -114.51387, -114.52402, -114.52618, -114.52641];
  const optimizationSteps = factors.map((f, idx) => ({
    step: idx + 1,
    energyEh: stepEnergies[idx],
    atoms: atoms.map((a) => ({ ...a, x: a.x * f, y: a.y * (1 + (f - 1) * 0.6), z: a.z })),
  }));

  return {
    id: 'demo-formaldehyde',
    name: 'Формальдегид (CH₂O)',
    formula: computeHillFormula(atoms),
    sourceFile: 'formaldehyde_opt.out (демо)',
    sourceFormat: 'demo',
    orcaVersion: '6.0.1',
    method: 'B3LYP D4 Opt TightSCF',
    basisName: 'def2-TZVP / STO-3G MO',
    charge: 0,
    multiplicity: 1,
    isUnrestricted: false,
    totalEnergyEh: -114.526412,
    gibbsEnergyEh: -114.521845,
    isOptimized: true,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps,
    dipole: {
      au: dipoleAu,
      debye: [dipoleAu[0] * AU_TO_DEBYE, 0, 0],
      magnitudeAu: magAu,
      magnitudeDebye: magAu * AU_TO_DEBYE,
    },
    atomicCharges: {
      mulliken: [-0.341812, 0.149428, 0.096192, 0.096192],
      loewdin: [-0.26845, 0.082114, 0.093168, 0.093168],
    },
    orbitals,
    basisSet,
    hasHessian: true,
    freqMethod: 'freq',
    frequencies: [
      { mode: 0, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 1, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 2, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 3, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 4, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 5, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      {
        mode: 6,
        freqCm1: 1192.45,
        isImaginary: false,
        isZeroMode: false,
        eps: 1.42,
        intensityKmMol: 6.12,
        tSquared: 0.00032,
        // Out-of-plane CH2 wagging (b1, along Z): O(0), C(1), H(2), H(3)
        displacements: [
          [0, 0, -0.07],
          [0, 0, 0.24],
          [0, 0, -0.68],
          [0, 0, -0.68],
        ],
      },
      {
        mode: 7,
        freqCm1: 1268.82,
        isImaginary: false,
        isZeroMode: false,
        eps: 2.86,
        intensityKmMol: 12.35,
        tSquared: 0.00061,
        // In-plane CH2 rocking (b2)
        displacements: [
          [0, -0.08, 0],
          [0, 0.14, 0],
          [0.52, -0.45, 0],
          [-0.52, -0.45, 0],
        ],
      },
      {
        mode: 8,
        freqCm1: 1538.14,
        isImaginary: false,
        isZeroMode: false,
        eps: 3.12,
        intensityKmMol: 13.48,
        tSquared: 0.00055,
        // In-plane H-C-H scissoring (a1)
        displacements: [
          [0.06, 0, 0],
          [-0.14, 0, 0],
          [0.39, -0.58, 0],
          [0.39, 0.58, 0],
        ],
      },
      {
        mode: 9,
        freqCm1: 1814.67,
        isImaginary: false,
        isZeroMode: false,
        eps: 26.84,
        intensityKmMol: 116.42,
        tSquared: 0.00401,
        // C=O stretch (a1)
        displacements: [
          [0.56, 0, 0],
          [-0.78, 0, 0],
          [0.18, 0.11, 0],
          [0.18, -0.11, 0],
        ],
      },
      {
        mode: 10,
        freqCm1: 2872.31,
        isImaginary: false,
        isZeroMode: false,
        eps: 15.18,
        intensityKmMol: 65.84,
        tSquared: 0.00143,
        // Symmetric C-H stretch (a1)
        displacements: [
          [0.02, 0, 0],
          [0.10, 0, 0],
          [-0.38, 0.59, 0],
          [-0.38, -0.59, 0],
        ],
      },
      {
        mode: 11,
        freqCm1: 2931.08,
        isImaginary: false,
        isZeroMode: false,
        eps: 22.95,
        intensityKmMol: 99.51,
        tSquared: 0.00212,
        // Antisymmetric C-H stretch (b2)
        displacements: [
          [0, 0.01, 0],
          [0, -0.12, 0],
          [-0.37, 0.59, 0],
          [0.37, 0.59, 0],
        ],
      },
    ],
    hasTdDft: true,
    tdDftMethod: 'TD-DFT/TDA (B3LYP)',
    tdDftDipoleType: 'electric',
    electronicTransitions: [
      {
        index: 1,
        stateNumber: 1,
        label: 'S0→S1',
        rawTransition: '0-1A1 -> 1-1A2',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 3.96,
        energyCm1: 31939.6,
        wavelengthNm: 313.1,
        fOsc: 0.0002,
        dSquared: 0.0021,
        dipoleComponents: [0.0, 0.0, 0.0458],
        contributions: [
          { fromIndex: 7, toIndex: 8, spin: 'alpha', weight: 0.96, label: 'HOMO→LUMO', shortLabel: 'H→L', rawLabel: '7a→8a' },
        ],
      },
      {
        index: 2,
        stateNumber: 2,
        label: 'S0→S2',
        rawTransition: '0-1A1 -> 2-1B2',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 6.84,
        energyCm1: 55168.3,
        wavelengthNm: 181.3,
        fOsc: 0.0385,
        dSquared: 0.2294,
        dipoleComponents: [0.0, 0.479, 0.0],
        contributions: [
          { fromIndex: 7, toIndex: 9, spin: 'alpha', weight: 0.88, label: 'HOMO→LUMO+1', shortLabel: 'H→L+1', rawLabel: '7a→9a' },
          { fromIndex: 6, toIndex: 10, spin: 'alpha', weight: 0.08, label: 'HOMO-1→LUMO+2', shortLabel: 'H-1→L+2', rawLabel: '6a→10a' },
        ],
      },
      {
        index: 3,
        stateNumber: 3,
        label: 'S0→S3',
        rawTransition: '0-1A1 -> 3-1B2',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 7.72,
        energyCm1: 62266.0,
        wavelengthNm: 160.6,
        fOsc: 0.0562,
        dSquared: 0.2971,
        dipoleComponents: [0.0, -0.5451, 0.0],
        contributions: [
          { fromIndex: 7, toIndex: 10, spin: 'alpha', weight: 0.84, label: 'HOMO→LUMO+2', shortLabel: 'H→L+2', rawLabel: '7a→10a' },
          { fromIndex: 5, toIndex: 9, spin: 'alpha', weight: 0.11, label: 'HOMO-2→LUMO+1', shortLabel: 'H-2→L+1', rawLabel: '5a→9a' },
        ],
      },
      {
        index: 4,
        stateNumber: 4,
        label: 'S0→S4',
        rawTransition: '0-1A1 -> 4-1A1',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 8.15,
        energyCm1: 65734.2,
        wavelengthNm: 152.1,
        fOsc: 0.0814,
        dSquared: 0.4076,
        dipoleComponents: [0.6384, 0.0, 0.0],
        contributions: [
          { fromIndex: 6, toIndex: 8, spin: 'alpha', weight: 0.72, label: 'HOMO-1→LUMO', shortLabel: 'H-1→L', rawLabel: '6a→8a' },
          { fromIndex: 7, toIndex: 11, spin: 'alpha', weight: 0.21, label: 'HOMO→LUMO+3', shortLabel: 'H→L+3', rawLabel: '7a→11a' },
        ],
      },
      {
        index: 5,
        stateNumber: 5,
        label: 'S0→S5',
        rawTransition: '0-1A1 -> 5-1A1',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 9.04,
        energyCm1: 72912.5,
        wavelengthNm: 137.1,
        fOsc: 0.1642,
        dSquared: 0.7412,
        dipoleComponents: [-0.8609, 0.0, 0.0],
        contributions: [
          { fromIndex: 6, toIndex: 8, spin: 'alpha', weight: 0.61, label: 'HOMO-1→LUMO', shortLabel: 'H-1→L', rawLabel: '6a→8a' },
          { fromIndex: 5, toIndex: 11, spin: 'alpha', weight: 0.29, label: 'HOMO-2→LUMO+3', shortLabel: 'H-2→L+3', rawLabel: '5a→11a' },
        ],
      },
      {
        index: 6,
        stateNumber: 1,
        label: 'S0→T1',
        rawTransition: '0-1A1 -> 1-3A2',
        multiplicity: 3,
        spinLabel: 'Триплет',
        energyEv: 3.42,
        energyCm1: 27584.2,
        wavelengthNm: 362.5,
        fOsc: 0.0,
        dSquared: 0.0,
        dipoleComponents: [0, 0, 0],
        contributions: [
          { fromIndex: 7, toIndex: 8, spin: 'alpha', weight: 0.98, label: 'HOMO→LUMO', shortLabel: 'H→L', rawLabel: '7a→8a' },
        ],
      },
    ],
    warnings: [],
  };
}

/**
 * 2. Benzene (C6H6) — planar D6h aromatic ring in XY plane, rich conjugated π orbitals (pz).
 */
function createBenzeneDemo(): MoleculeDataset {
  const rC = 1.394;
  const rH = 2.478;
  const atoms: Atom[] = [];
  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3;
    atoms.push({
      index: k,
      symbol: 'C',
      atomicNumber: 6,
      x: rC * Math.cos(theta),
      y: rC * Math.sin(theta),
      z: 0,
    });
  }
  for (let k = 0; k < 6; k++) {
    const theta = (k * Math.PI) / 3;
    atoms.push({
      index: 6 + k,
      symbol: 'H',
      atomicNumber: 1,
      x: rH * Math.cos(theta),
      y: rH * Math.sin(theta),
      z: 0,
    });
  }

  const basisSet = buildSto3gBasis(atoms);
  const nBasis = basisSet.totalFunctions; // 6*5 + 6*1 = 36

  const makePiCoeffs = (pzWeights: number[]) => {
    const arr = new Array<number>(nBasis).fill(0);
    for (let k = 0; k < 6; k++) {
      // Carbon k: 1s(0), 2s(1), 2px(2), 2py(3), 2pz(4)
      arr[k * 5 + 4] = pzWeights[k];
    }
    return arr;
  };

  const makeSigmaRing = (signPattern: number[]) => {
    const arr = new Array<number>(nBasis).fill(0);
    for (let k = 0; k < 6; k++) {
      const theta = (k * Math.PI) / 3;
      const tx = -Math.sin(theta);
      const ty = Math.cos(theta);
      arr[k * 5 + 2] = 0.36 * tx * signPattern[k];
      arr[k * 5 + 3] = 0.36 * ty * signPattern[k];
      arr[30 + k] = 0.28 * signPattern[k];
    }
    return arr;
  };

  const s12 = 1 / Math.sqrt(12);
  const s4 = 0.5;
  const s6 = 1 / Math.sqrt(6);

  const orbitals: MolecularOrbital[] = [
    makeMo(16, 2.0, -0.4482, '1a2u (π₁)', makePiCoeffs([s6, s6, s6, s6, s6, s6])),
    makeMo(17, 2.0, -0.3785, '3e2g (σ)', makeSigmaRing([1, -1, 0, 1, -1, 0])),
    makeMo(18, 2.0, -0.3785, '3e2g (σ)', makeSigmaRing([0, 1, -1, 0, 1, -1])),
    makeMo(19, 2.0, -0.2548, '1e1g (π₂)', makePiCoeffs([2 * s12, s12, -s12, -2 * s12, -s12, s12])),
    makeMo(20, 2.0, -0.2548, '1e1g (π₃)', makePiCoeffs([0, s4, s4, 0, -s4, -s4])),
    makeMo(21, 0.0, -0.0112, '1e2u (π₄*)', makePiCoeffs([2 * s12, -s12, -s12, 2 * s12, -s12, -s12])),
    makeMo(22, 0.0, -0.0112, '1e2u (π₅*)', makePiCoeffs([0, s4, -s4, 0, s4, -s4])),
    makeMo(23, 0.0, 0.1489, '1b2g (π₆*)', makePiCoeffs([s6, -s6, s6, -s6, s6, -s6])),
  ];

  // Zero dipole by D6h symmetry
  const dipoleAu: [number, number, number] = [0.0, 0.0, 0.0];

  return {
    id: 'demo-benzene',
    name: 'Бензол (C₆H₆)',
    formula: computeHillFormula(atoms),
    sourceFile: 'benzene_d6h_opt.out (демо)',
    sourceFormat: 'demo',
    orcaVersion: '6.0.1',
    method: 'r2SCAN-3c Opt TightSCF',
    basisName: 'mTZVPP / STO-3G π-MO',
    charge: 0,
    multiplicity: 1,
    isUnrestricted: false,
    totalEnergyEh: -232.284915,
    gibbsEnergyEh: -232.21243,
    isOptimized: true,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps: [
      { step: 1, energyEh: -232.27104, atoms: atoms.map((a) => ({ ...a, x: a.x * 1.04, y: a.y * 1.04 })) },
      { step: 2, energyEh: -232.28231, atoms: atoms.map((a) => ({ ...a, x: a.x * 1.012, y: a.y * 1.012 })) },
      { step: 3, energyEh: -232.284915, atoms },
    ],
    dipole: {
      au: dipoleAu,
      debye: [0, 0, 0],
      magnitudeAu: 0,
      magnitudeDebye: 0,
    },
    atomicCharges: {
      mulliken: [
        -0.11842, -0.11842, -0.11842, -0.11842, -0.11842, -0.11842,
        0.11842, 0.11842, 0.11842, 0.11842, 0.11842, 0.11842,
      ],
      loewdin: [
        -0.08915, -0.08915, -0.08915, -0.08915, -0.08915, -0.08915,
        0.08915, 0.08915, 0.08915, 0.08915, 0.08915, 0.08915,
      ],
    },
    orbitals,
    basisSet,
    hasHessian: true,
    freqMethod: 'freq',
    frequencies: (() => {
      // Helper to synthesize authentic D6h ring / C-H normal modes for Benzene (atoms 0..5 C, 6..11 H)
      const rad = (k: number) => (k * Math.PI) / 3;
      const radial = (cAmp: number, hAmp: number, phase = 0, m = 0): [number, number, number][] =>
        atoms.map((_, idx) => {
          const k = idx % 6;
          const th = rad(k);
          const amp = (idx < 6 ? cAmp : hAmp) * Math.cos(m * th + phase);
          return [amp * Math.cos(th), amp * Math.sin(th), 0];
        });
      const tang = (cAmp: number, hAmp: number, m = 0, phase = 0): [number, number, number][] =>
        atoms.map((_, idx) => {
          const k = idx % 6;
          const th = rad(k);
          const amp = (idx < 6 ? cAmp : hAmp) * Math.cos(m * th + phase);
          return [-amp * Math.sin(th), amp * Math.cos(th), 0];
        });
      const oop = (cAmp: number, hAmp: number, m = 0, phase = 0): [number, number, number][] =>
        atoms.map((_, idx) => {
          const k = idx % 6;
          const th = rad(k);
          return [0, 0, (idx < 6 ? cAmp : hAmp) * Math.cos(m * th + phase)];
        });
      return [
        { mode: 6, freqCm1: 410.12, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: oop(0.18, 0.32, 2, 0) },
        { mode: 7, freqCm1: 618.45, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: radial(0.28, 0.25, 0, 2) },
        { mode: 8, freqCm1: 691.84, isImaginary: false, isZeroMode: false, eps: 24.12, intensityKmMol: 104.58, tSquared: 0.00945, displacements: oop(-0.08, 0.39, 0, 0) },
        { mode: 9, freqCm1: 862.30, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: oop(0.05, 0.38, 1, 0) },
        { mode: 10, freqCm1: 1012.76, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: radial(0.29, 0.28, 0, 0) },
        { mode: 11, freqCm1: 1058.92, isImaginary: false, isZeroMode: false, eps: 1.98, intensityKmMol: 8.61, tSquared: 0.00051, displacements: tang(0.14, -0.36, 1, 0) },
        { mode: 12, freqCm1: 1058.94, isImaginary: false, isZeroMode: false, eps: 1.98, intensityKmMol: 8.62, tSquared: 0.00051, displacements: tang(0.14, -0.36, 1, Math.PI / 2) },
        { mode: 13, freqCm1: 1196.15, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: tang(0.08, 0.38, 2, 0) },
        { mode: 14, freqCm1: 1338.44, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: tang(-0.26, 0.31, 0, 0) },
        { mode: 15, freqCm1: 1514.28, isImaginary: false, isZeroMode: false, eps: 2.75, intensityKmMol: 11.94, tSquared: 0.00049, displacements: radial(0.24, -0.31, 0, 1) },
        { mode: 16, freqCm1: 1514.31, isImaginary: false, isZeroMode: false, eps: 2.75, intensityKmMol: 11.93, tSquared: 0.00049, displacements: radial(0.24, -0.31, Math.PI / 2, 1) },
        { mode: 17, freqCm1: 1632.51, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: radial(0.32, -0.18, 0, 2) },
        { mode: 18, freqCm1: 3161.42, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: radial(-0.04, 0.40, 0, 3) },
        { mode: 19, freqCm1: 3186.74, isImaginary: false, isZeroMode: false, eps: 8.84, intensityKmMol: 38.35, tSquared: 0.00075, displacements: radial(-0.05, 0.42, 0, 1) },
        { mode: 20, freqCm1: 3186.77, isImaginary: false, isZeroMode: false, eps: 8.84, intensityKmMol: 38.34, tSquared: 0.00075, displacements: radial(-0.05, 0.42, Math.PI / 2, 1) },
        { mode: 21, freqCm1: 3198.11, isImaginary: false, isZeroMode: false, eps: 0, intensityKmMol: 0.0, tSquared: 0, displacements: radial(-0.04, 0.40, 0, 0) },
      ];
    })(),
    hasTdDft: true,
    tdDftMethod: 'TD-DFT (r2SCAN-3c)',
    tdDftDipoleType: 'electric',
    electronicTransitions: [
      {
        index: 1,
        stateNumber: 1,
        label: 'S0→S1',
        rawTransition: '0-1A1g -> 1-1B2u',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 4.89,
        energyCm1: 39440.5,
        wavelengthNm: 253.5,
        fOsc: 0.0014,
        dSquared: 0.0117,
        dipoleComponents: [0.076, 0.077, 0.0],
        contributions: [
          { fromIndex: 20, toIndex: 21, spin: 'alpha', weight: 0.50, label: 'HOMO→LUMO', shortLabel: 'H→L', rawLabel: '20a→21a' },
          { fromIndex: 19, toIndex: 22, spin: 'alpha', weight: 0.50, label: 'HOMO-1→LUMO+1', shortLabel: 'H-1→L+1', rawLabel: '19a→22a' },
        ],
      },
      {
        index: 2,
        stateNumber: 2,
        label: 'S0→S2',
        rawTransition: '0-1A1g -> 2-1B1u',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 6.08,
        energyCm1: 49038.5,
        wavelengthNm: 203.9,
        fOsc: 0.0920,
        dSquared: 0.6175,
        dipoleComponents: [0.7858, 0.0, 0.0],
        contributions: [
          { fromIndex: 20, toIndex: 22, spin: 'alpha', weight: 0.49, label: 'HOMO→LUMO+1', shortLabel: 'H→L+1', rawLabel: '20a→22a' },
          { fromIndex: 19, toIndex: 21, spin: 'alpha', weight: 0.49, label: 'HOMO-1→LUMO', shortLabel: 'H-1→L', rawLabel: '19a→21a' },
        ],
      },
      {
        index: 3,
        stateNumber: 3,
        label: 'S0→S3',
        rawTransition: '0-1A1g -> 3-1E1u',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 6.91,
        energyCm1: 55732.9,
        wavelengthNm: 179.4,
        fOsc: 0.5840,
        dSquared: 3.4486,
        dipoleComponents: [1.857, 0.0, 0.0],
        contributions: [
          { fromIndex: 20, toIndex: 21, spin: 'alpha', weight: 0.46, label: 'HOMO→LUMO', shortLabel: 'H→L', rawLabel: '20a→21a' },
          { fromIndex: 19, toIndex: 22, spin: 'alpha', weight: 0.46, label: 'HOMO-1→LUMO+1', shortLabel: 'H-1→L+1', rawLabel: '19a→22a' },
        ],
      },
      {
        index: 4,
        stateNumber: 4,
        label: 'S0→S4',
        rawTransition: '0-1A1g -> 4-1E1u',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 6.92,
        energyCm1: 55813.6,
        wavelengthNm: 179.2,
        fOsc: 0.5825,
        dSquared: 3.4348,
        dipoleComponents: [0.0, 1.8533, 0.0],
        contributions: [
          { fromIndex: 20, toIndex: 22, spin: 'alpha', weight: 0.46, label: 'HOMO→LUMO+1', shortLabel: 'H→L+1', rawLabel: '20a→22a' },
          { fromIndex: 19, toIndex: 21, spin: 'alpha', weight: 0.46, label: 'HOMO-1→LUMO', shortLabel: 'H-1→L', rawLabel: '19a→21a' },
        ],
      },
      {
        index: 5,
        stateNumber: 5,
        label: 'S0→S5',
        rawTransition: '0-1A1g -> 5-1A2u',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 7.46,
        energyCm1: 60169.0,
        wavelengthNm: 166.2,
        fOsc: 0.0684,
        dSquared: 0.3741,
        dipoleComponents: [0.0, 0.0, 0.6116],
        contributions: [
          { fromIndex: 16, toIndex: 23, spin: 'alpha', weight: 0.82, label: 'HOMO-4→LUMO+2', shortLabel: 'H-4→L+2', rawLabel: '16a→23a' },
        ],
      },
    ],
    warnings: [],
  };
}

/**
 * 3. Water (H2O) — C2v geometry in YZ plane, dipole along +Y.
 */
function createWaterDemo(): MoleculeDataset {
  const atoms: Atom[] = [
    { index: 0, symbol: 'O', atomicNumber: 8, x: 0.0, y: 0.117, z: 0.0 },
    { index: 1, symbol: 'H', atomicNumber: 1, x: 0.0, y: -0.469, z: 0.757 },
    { index: 2, symbol: 'H', atomicNumber: 1, x: 0.0, y: -0.469, z: -0.757 },
  ];
  const basisSet = buildSto3gBasis(atoms);
  // Basis: O(0:1s, 1:2s, 2:2px, 3:2py, 4:2pz), H1(5:1s), H2(6:1s)
  const orbitals: MolecularOrbital[] = [
    makeMo(0, 2.0, -19.1426, '1a1', [0.994, 0.026, 0, 0.004, 0, -0.006, -0.006]),
    makeMo(1, 2.0, -0.9412, '2a1', [-0.233, 0.844, 0, -0.132, 0, 0.158, 0.158]),
    makeMo(2, 2.0, -0.5068, '1b2', [0, 0, 0, 0, 0.612, 0.449, -0.449]),
    makeMo(3, 2.0, -0.3694, '3a1', [0.104, -0.521, 0, -0.755, 0, 0.295, 0.295]),
    // HOMO: pure O 2px lone pair
    makeMo(4, 2.0, -0.2908, '1b1 (n)', [0, 0, 1.0, 0, 0, 0, 0]),
    // LUMO: O-H antibonding symmetric
    makeMo(5, 0.0, 0.0365, '4a1 (σ*)', [-0.125, 0.818, 0, -0.728, 0, -0.764, -0.764]),
    // LUMO+1: O-H antibonding antisymmetric
    makeMo(6, 0.0, 0.1244, '2b2 (σ*)', [0, 0, 0, 0, 0.96, -0.812, 0.812]),
  ];

  const dipoleAu: [number, number, number] = [0.0, 0.7289, 0.0];
  const magAu = Math.hypot(...dipoleAu);

  return {
    id: 'demo-water',
    name: 'Вода (H₂O)',
    formula: computeHillFormula(atoms),
    sourceFile: 'h2o_b3lyp.out (демо)',
    sourceFormat: 'demo',
    orcaVersion: '6.0.0',
    method: 'B3LYP def2-QZVPP Opt',
    basisName: 'def2-QZVPP / STO-3G MO',
    charge: 0,
    multiplicity: 1,
    isUnrestricted: false,
    totalEnergyEh: -76.462814,
    gibbsEnergyEh: -76.459102,
    isOptimized: true,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps: [
      { step: 1, energyEh: -76.45412, atoms: atoms.map((a) => ({ ...a, y: a.y * 1.08, z: a.z * 1.06 })) },
      { step: 2, energyEh: -76.462814, atoms },
    ],
    dipole: {
      au: dipoleAu,
      debye: [0, dipoleAu[1] * AU_TO_DEBYE, 0],
      magnitudeAu: magAu,
      magnitudeDebye: magAu * AU_TO_DEBYE,
    },
    atomicCharges: {
      mulliken: [-0.524618, 0.262309, 0.262309],
      loewdin: [-0.386412, 0.193206, 0.193206],
    },
    orbitals,
    basisSet,
    hasHessian: true,
    freqMethod: 'freq',
    frequencies: [
      { mode: 0, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 1, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 2, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 3, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 4, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      { mode: 5, freqCm1: 0.0, isImaginary: false, isZeroMode: true, eps: 0, intensityKmMol: 0, tSquared: 0 },
      {
        mode: 6,
        freqCm1: 1624.85,
        isImaginary: false,
        isZeroMode: false,
        eps: 16.92,
        intensityKmMol: 73.41,
        tSquared: 0.00282,
        // H-O-H bending (a1): O(0) up +Y, H(1,2) swing inward/down
        displacements: [
          [0, 0.09, 0],
          [0, -0.44, -0.55],
          [0, -0.44, 0.55],
        ],
      },
      {
        mode: 7,
        freqCm1: 3811.42,
        isImaginary: false,
        isZeroMode: false,
        eps: 1.48,
        intensityKmMol: 6.42,
        tSquared: 0.00011,
        // Symmetric O-H stretch (a1)
        displacements: [
          [0, 0.07, 0],
          [0, -0.42, 0.57],
          [0, -0.42, -0.57],
        ],
      },
      {
        mode: 8,
        freqCm1: 3918.76,
        isImaginary: false,
        isZeroMode: false,
        eps: 14.32,
        intensityKmMol: 62.15,
        tSquared: 0.00099,
        // Antisymmetric O-H stretch (b2)
        displacements: [
          [0, 0, -0.09],
          [0, -0.41, 0.57],
          [0, 0.41, 0.57],
        ],
      },
    ],
    hasTdDft: true,
    tdDftMethod: 'TD-DFT/TDA (B3LYP)',
    tdDftDipoleType: 'electric',
    electronicTransitions: [
      {
        index: 1,
        stateNumber: 1,
        label: 'S0→S1',
        rawTransition: '0-1A1 -> 1-1B1',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 7.42,
        energyCm1: 59846.3,
        wavelengthNm: 167.1,
        fOsc: 0.0541,
        dSquared: 0.2974,
        dipoleComponents: [0.5453, 0.0, 0.0],
        contributions: [
          { fromIndex: 4, toIndex: 5, spin: 'alpha', weight: 0.97, label: 'HOMO→LUMO', shortLabel: 'H→L', rawLabel: '4a→5a' },
        ],
      },
      {
        index: 2,
        stateNumber: 2,
        label: 'S0→S2',
        rawTransition: '0-1A1 -> 2-1A2',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 9.18,
        energyCm1: 74041.7,
        wavelengthNm: 135.1,
        fOsc: 0.0,
        dSquared: 0.0,
        dipoleComponents: [0, 0, 0],
        contributions: [
          { fromIndex: 4, toIndex: 6, spin: 'alpha', weight: 0.96, label: 'HOMO→LUMO+1', shortLabel: 'H→L+1', rawLabel: '4a→6a' },
        ],
      },
      {
        index: 3,
        stateNumber: 3,
        label: 'S0→S3',
        rawTransition: '0-1A1 -> 3-1A1',
        multiplicity: 1,
        spinLabel: 'Синглет',
        energyEv: 9.76,
        energyCm1: 78719.7,
        wavelengthNm: 127.0,
        fOsc: 0.1024,
        dSquared: 0.4281,
        dipoleComponents: [0.0, 0.6543, 0.0],
        contributions: [
          { fromIndex: 3, toIndex: 5, spin: 'alpha', weight: 0.91, label: 'HOMO-1→LUMO', shortLabel: 'H-1→L', rawLabel: '3a→5a' },
        ],
      },
    ],
    warnings: [],
  };
}

export const DEMO_CATALOG = [
  { id: 'demo-formaldehyde', label: 'Формальдегид (CH₂O)', subtitle: 'n/π* орбитали · μ = 2.37 D' },
  { id: 'demo-benzene', label: 'Бензол (C₆H₆)', subtitle: 'π-система D₆h · μ = 0.00 D' },
  { id: 'demo-water', label: 'Вода (H₂O)', subtitle: 'C₂v · μ = 1.85 D' },
] as const;

export function getDemoDataset(id: string): MoleculeDataset {
  switch (id) {
    case 'demo-benzene':
      return createBenzeneDemo();
    case 'demo-water':
      return createWaterDemo();
    case 'demo-formaldehyde':
    default:
      return createFormaldehydeDemo();
  }
}

export function getTotalBasisCheck(basis: BasisSet): number {
  return basis.shells.reduce((s, sh) => s + shellFunctionCount(sh.angularMomentum, sh.isSpherical), 0);
}
