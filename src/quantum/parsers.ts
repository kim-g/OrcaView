import {
  Atom,
  AtomicPopulations,
  AU_TO_DEBYE,
  BasisSet,
  BasisShell,
  BOHR_TO_ANGSTROM,
  DipoleMoment,
  ElectronicTransition,
  EV_NM_PRODUCT,
  EV_TO_CM1,
  GaussianPrimitive,
  GbwInspectionInfo,
  HARTREE_TO_EV,
  MolecularOrbital,
  MoleculeDataset,
  OptimizationStep,
  OrbitalContribution,
  SpinType,
  VibrationalMode,
  VolumetricGrid,
} from '../types/quantum';
import { shellFunctionCount } from './analysis';
import { computeHillFormula, getElementBySymbol, getElementByZ, inferBonds } from './elements';

function parseFortranFloat(s: string): number {
  return Number.parseFloat(s.replace(/[dD]/g, 'e'));
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Parses ORCA 6.0.0+ (and 5.x compatible) text .out files.
 * Extracts geometry (all optimization steps), SCF/Gibbs energy, dipole moment,
 * orbital energies (RHF/RKS & UHF/UKS), and optionally GTO basis + MO coefficients
 * when printed via !PrintBasis !PrintMOs or !LargePrint.
 */
export function parseOrcaOut(text: string, fileName: string): MoleculeDataset {
  const lines = text.split(/\r?\n/);
  const warnings: string[] = [];

  let orcaVersion: string | undefined;
  let method: string | undefined;
  let basisName: string | undefined;
  let charge = 0;
  let multiplicity = 1;
  let isOptimized = false;
  let totalEnergyEh: number | undefined;
  let gibbsEnergyEh: number | undefined;
  let dipole: DipoleMoment | undefined;

  const coordBlocks: Atom[][] = [];
  const spEnergies: number[] = [];

  // Scan top-level metadata & optimization geometry blocks
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!orcaVersion && line.includes('Program Version')) {
      const m = line.match(/Program Version\s+([0-9]+\.[0-9]+\.[0-9]+[^\s]*)/);
      if (m) orcaVersion = m[1];
    }

    if (!method && /^\|\s*\d+>\s*!/.test(line)) {
      const bang = line.replace(/^\|\s*\d+>\s*!/, '').trim();
      const tokens = bang.split(/\s+/);
      method = tokens.slice(0, 4).join(' ');
      const basisCandidate = tokens.find((t) =>
        /def2-|cc-pV|6-31|3-21|sto-3g|ma-def2|pcseg|aug-cc/i.test(t)
      );
      if (basisCandidate) basisName = basisCandidate;
    }

    if (line.includes('Total Charge') && line.includes('....')) {
      const m = line.match(/Total Charge\s+Charge\s+\.+\s+(-?\d+)/);
      if (m) charge = Number.parseInt(m[1], 10);
    }
    if (line.includes('Multiplicity') && line.includes('....')) {
      const m = line.match(/Multiplicity\s+Mult\s+\.+\s+(\d+)/);
      if (m) multiplicity = Number.parseInt(m[1], 10);
    }

    if (
      line.includes('THE OPTIMIZATION HAS CONVERGED') ||
      line.includes('***        THE OPTIMIZATION HAS CONVERGED     ***')
    ) {
      isOptimized = true;
    }

    if (line.includes('FINAL SINGLE POINT ENERGY')) {
      const m = line.match(/FINAL SINGLE POINT ENERGY\s+(-?\d+\.\d+)/);
      if (m) {
        const e = Number.parseFloat(m[1]);
        spEnergies.push(e);
        totalEnergyEh = e;
      }
    }

    if (line.includes('Final Gibbs free energy')) {
      const m = line.match(/Final Gibbs free energy\s+\.+\s+(-?\d+\.\d+)/);
      if (m) gibbsEnergyEh = Number.parseFloat(m[1]);
    }

    // Cartesian coordinates (Angstrom)
    if (line.trim() === 'CARTESIAN COORDINATES (ANGSTROEM)') {
      const atoms: Atom[] = [];
      let j = i + 2; // Skip dashed separator
      while (j < lines.length) {
        const l = lines[j].trim();
        if (!l || l.startsWith('---')) break;
        const parts = l.split(/\s+/);
        if (parts.length >= 4 && /^[A-Za-z]{1,2}$/.test(parts[0])) {
          const el = getElementBySymbol(parts[0]);
          const x = parseFortranFloat(parts[1]);
          const y = parseFortranFloat(parts[2]);
          const z = parseFortranFloat(parts[3]);
          if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
            atoms.push({
              index: atoms.length,
              symbol: el.symbol,
              atomicNumber: el.z,
              x,
              y,
              z,
            });
          }
        }
        j++;
      }
      if (atoms.length > 0) coordBlocks.push(atoms);
      i = j;
      continue;
    }

    // Dipole moment block (takes the latest printed dipole)
    if (line.trim() === 'DIPOLE MOMENT') {
      let au: [number, number, number] | null = null;
      let magAu: number | null = null;
      let magD: number | null = null;
      for (let j = i + 1; j < Math.min(lines.length, i + 28); j++) {
        const dl = lines[j];
        if (dl.includes('Total Dipole Moment')) {
          const m = dl.match(/Total Dipole Moment\s*:\s*(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
          if (m) {
            au = [
              Number.parseFloat(m[1]),
              Number.parseFloat(m[2]),
              Number.parseFloat(m[3]),
            ];
          }
        } else if (dl.includes('Magnitude (a.u.)')) {
          const m = dl.match(/Magnitude \(a\.u\.\)\s*:\s*(-?\d+\.\d+)/);
          if (m) magAu = Number.parseFloat(m[1]);
        } else if (dl.includes('Magnitude (Debye)')) {
          const m = dl.match(/Magnitude \(Debye\)\s*:\s*(-?\d+\.\d+)/);
          if (m) magD = Number.parseFloat(m[1]);
        }
      }
      if (au) {
        const computedMagAu = Math.hypot(au[0], au[1], au[2]);
        const finalMagAu = magAu ?? computedMagAu;
        const finalMagD = magD ?? finalMagAu * AU_TO_DEBYE;
        dipole = {
          au,
          debye: [au[0] * AU_TO_DEBYE, au[1] * AU_TO_DEBYE, au[2] * AU_TO_DEBYE],
          magnitudeAu: finalMagAu,
          magnitudeDebye: finalMagD,
        };
      }
    }
  }

  // Fallback to A.U. coordinates if Angstrom block wasn't found
  if (coordBlocks.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim() === 'CARTESIAN COORDINATES (A.U.)') {
        const atoms: Atom[] = [];
        let j = i + 3;
        while (j < lines.length) {
          const l = lines[j].trim();
          if (!l || l.startsWith('---')) break;
          const parts = l.split(/\s+/);
          if (parts.length >= 8 && /^\d+$/.test(parts[0])) {
            const el = getElementBySymbol(parts[1]);
            atoms.push({
              index: atoms.length,
              symbol: el.symbol,
              atomicNumber: el.z,
              x: parseFortranFloat(parts[5]) * BOHR_TO_ANGSTROM,
              y: parseFortranFloat(parts[6]) * BOHR_TO_ANGSTROM,
              z: parseFortranFloat(parts[7]) * BOHR_TO_ANGSTROM,
            });
          }
          j++;
        }
        if (atoms.length > 0) coordBlocks.push(atoms);
      }
    }
  }

  if (coordBlocks.length === 0) {
    throw new Error('В файле .out не найдены декартовы координаты атомов (CARTESIAN COORDINATES).');
  }

  const finalAtoms = coordBlocks[coordBlocks.length - 1];
  const optimizationSteps: OptimizationStep[] = coordBlocks.map((atoms, idx) => ({
    step: idx + 1,
    energyEh: spEnergies[idx] ?? (idx === coordBlocks.length - 1 ? totalEnergyEh ?? null : null),
    atoms,
  }));

  // Parse last ORBITAL ENERGIES block
  let lastOrbBlockStart = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].trim() === 'ORBITAL ENERGIES') {
      lastOrbBlockStart = i;
      break;
    }
  }

  const orbitals: MolecularOrbital[] = [];
  let isUnrestricted = false;

  if (lastOrbBlockStart !== -1) {
    let currentSpin: SpinType = 'alpha';
    let inTable = false;
    for (let i = lastOrbBlockStart + 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (trimmed.startsWith('SPIN UP ORBITALS')) {
        currentSpin = 'alpha';
        isUnrestricted = true;
        inTable = false;
        continue;
      }
      if (trimmed.startsWith('SPIN DOWN ORBITALS')) {
        currentSpin = 'beta';
        isUnrestricted = true;
        inTable = false;
        continue;
      }
      if (/^NO\s+OCC\s+E\(Eh\)/i.test(trimmed)) {
        inTable = true;
        continue;
      }
      if (inTable) {
        if (!trimmed) {
          // Could be gap before SPIN DOWN ORBITALS
          const nextNonEmpty = lines.slice(i + 1, i + 6).find((l) => l.trim().length > 0)?.trim() ?? '';
          if (nextNonEmpty.startsWith('SPIN DOWN ORBITALS')) {
            inTable = false;
            continue;
          }
          break;
        }
        if (trimmed.startsWith('---') || trimmed.startsWith('***') || trimmed.startsWith('*Only')) {
          break;
        }
        const m = trimmed.match(/^(\d+)\s+(\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/);
        if (m) {
          const idx = Number.parseInt(m[1], 10);
          const occ = Number.parseFloat(m[2]);
          const eEh = Number.parseFloat(m[3]);
          orbitals.push({
            index: idx,
            spin: currentSpin,
            occupancy: occ,
            energyEh: eEh,
            // Exact CODATA conversion from atomic units (Hartree)
            energyEv: eEh * HARTREE_TO_EV,
          });
        } else {
          break;
        }
      }
    }
  }

  // Parse BASIS SET IN INPUT FORMAT (if printed via !PrintBasis / !LargePrint)
  const basisSet = parseOrcaBasisFromOut(lines, finalAtoms);

  // Parse MOLECULAR ORBITALS coefficient matrix (if printed via !PrintMOs / !LargePrint / Print[P_MOs] 1)
  if (basisSet) {
    const moMatrix = parseOrcaMoMatrixFromOut(lines, basisSet.totalFunctions);
    if (moMatrix.alpha.size > 0) {
      for (const mo of orbitals) {
        const map = mo.spin === 'beta' ? moMatrix.beta : moMatrix.alpha;
        const vec = map.get(mo.index);
        if (vec) mo.coefficients = vec;
      }
      // If ORBITAL ENERGIES wasn't printed but MO table was, populate orbitals from MO table
      if (orbitals.length === 0) {
        for (const [idx, vec] of moMatrix.alpha.entries()) {
          const eEh = moMatrix.alphaEnergies.get(idx) ?? 0;
          const occ = moMatrix.alphaOccs.get(idx) ?? 0;
          orbitals.push({
            index: idx,
            spin: 'alpha',
            occupancy: occ,
            energyEh: eEh,
            energyEv: eEh * HARTREE_TO_EV,
            coefficients: vec,
          });
        }
        for (const [idx, vec] of moMatrix.beta.entries()) {
          orbitals.push({
            index: idx,
            spin: 'beta',
            occupancy: 0,
            energyEh: 0,
            energyEv: 0,
            coefficients: vec,
          });
        }
      }
    } else if (moMatrix.foundHeader) {
      warnings.push(
        'В .out найден раздел MOLECULAR ORBITALS, но не удалось распознать матрицу коэффициентов. Попробуйте открыть .json (orca_2json), .molden (orca_2mkl) или .cube.'
      );
    } else {
      warnings.push(
        'В .out найден базис, но раздел MOLECULAR ORBITALS отсутствует. Проверьте, что расчёт SCF завершился, добавьте !PrintMOs (или %output Print[P_MOs] 1 end), либо откройте .json (orca_2json) / .molden / .cube.'
      );
    }
  } else if (orbitals.length > 0) {
    warnings.push(
      'Для 3D-рендеринга орбиталей напрямую из .out добавьте в расчёт ORCA !PrintBasis !PrintMOs (или %output Print[P_Basis] 2 Print[P_MOs] 1 end) — либо откройте .json (orca_2json), .molden или .cube.'
    );
  }

  // Parse VIBRATIONAL FREQUENCIES, NORMAL MODES, and IR SPECTRUM (Freq / NumFreq Hessian)
  const { frequencies, hasHessian, freqMethod } = parseOrcaFrequenciesFromOut(lines, finalAtoms.length);

  // Parse TD-DFT / CIS UV-Vis ABSORPTION SPECTRUM and excited-state orbital contributions
  const {
    transitions: electronicTransitions,
    hasTdDft,
    tdDftMethod,
    tdDftDipoleType,
  } = parseOrcaTdDftFromOut(lines, orbitals, multiplicity, isUnrestricted);

  // Parse final Mulliken & Loewdin atomic charges and spin populations (ORCA 4/5/6)
  const { atomicCharges, atomicSpins } = parseOrcaPopulationsFromOut(lines, finalAtoms.length);

  // Detect implicit solvation model / solvent name (CPCM / CPCMC / SMD / COSMO)
  const { solvent, solventName, solvationModel } = parseOrcaSolvationFromOut(lines);

  const baseName = fileName.replace(/\.(out|log|txt)$/i, '');

  return {
    id: makeId('orca-out'),
    name: baseName,
    formula: computeHillFormula(finalAtoms),
    sourceFile: fileName,
    sourceFormat: 'orca-out',
    orcaVersion,
    method,
    basisName,
    solvent,
    solventName,
    solvationModel,
    charge,
    multiplicity,
    isUnrestricted,
    totalEnergyEh,
    gibbsEnergyEh,
    isOptimized,
    atoms: finalAtoms,
    bonds: inferBonds(finalAtoms),
    optimizationSteps,
    dipole,
    atomicCharges,
    atomicSpins,
    orbitals,
    basisSet,
    hasHessian,
    freqMethod,
    frequencies: frequencies.length > 0 ? frequencies : undefined,
    hasTdDft,
    tdDftMethod,
    tdDftDipoleType,
    electronicTransitions: electronicTransitions.length > 0 ? electronicTransitions : undefined,
    warnings,
  };
}

/**
 * Parses the last Mulliken & Loewdin atomic charges and spin populations tables
 * from an ORCA 4/5/6 .out file (both closed-shell RHF/RKS and open-shell UHF/UKS/ROHF).
 */
export function parseOrcaPopulationsFromOut(
  lines: string[],
  atomCount: number
): {
  atomicCharges?: AtomicPopulations;
  atomicSpins?: AtomicPopulations;
} {
  if (atomCount <= 0) return {};

  let mullikenCharges: number[] | undefined;
  let loewdinCharges: number[] | undefined;
  let mullikenSpins: number[] | undefined;
  let loewdinSpins: number[] | undefined;

  const isDashedLine = (s: string) => /^[-=]{6,}$/.test(s);
  const rowRe =
    /^\s*(\d+)\s+[A-Za-z]{1,3}\s*:\s*([+-]?\d+(?:\.\d+)?(?:[eEdD][+-]?\d+)?)(?:\s+([+-]?\d+(?:\.\d+)?(?:[eEdD][+-]?\d+)?))?/;

  const parseNum = (tok: string) => Number.parseFloat(tok.replace(/[dD]/g, 'e'));

  const readTable = (startLine: number, expectTwoCols: boolean) => {
    let j = startLine;
    // Skip underline dashes and blank lines right under header
    while (j < lines.length) {
      const t = lines[j].trim();
      if (t === '' || isDashedLine(t)) {
        j++;
        continue;
      }
      break;
    }
    const col1 = new Array<number>(atomCount);
    const col2 = new Array<number>(atomCount);
    let count = 0;
    let hasCol2 = false;

    for (; j < lines.length; j++) {
      const line = lines[j];
      const t = line.trim();
      if (
        t === '' ||
        isDashedLine(t) ||
        /^Sum of atomic/i.test(t) ||
        /^Sum of /i.test(t)
      ) {
        if (count > 0) break;
        continue;
      }
      const m = line.match(rowRe);
      if (!m) {
        if (count > 0) break;
        return null;
      }
      const idx = Number.parseInt(m[1], 10);
      if (idx < 0 || idx >= atomCount) continue;
      const v1 = parseNum(m[2]);
      if (!Number.isFinite(v1)) continue;
      if (col1[idx] === undefined) count++;
      col1[idx] = v1;
      if (m[3] !== undefined) {
        const v2 = parseNum(m[3]);
        if (Number.isFinite(v2)) {
          col2[idx] = v2;
          hasCol2 = true;
        }
      }
    }

    if (count !== atomCount) return null;
    const validCol2 =
      hasCol2 && expectTwoCols && col2.every((v) => typeof v === 'number' && Number.isFinite(v));
    return { col1, col2: validCol2 ? col2 : undefined, endLine: j };
  };

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (
      /^MULLIKEN\s+ATOMIC\s+CHARGES\s+AND\s+SPIN\s+(?:POPULATIONS|DENSITIES)\s*$/i.test(t)
    ) {
      const res = readTable(i + 1, true);
      if (res) {
        mullikenCharges = res.col1;
        if (res.col2) mullikenSpins = res.col2;
        i = res.endLine;
      }
    } else if (/^MULLIKEN\s+ATOMIC\s+CHARGES\s*$/i.test(t)) {
      const res = readTable(i + 1, false);
      if (res) {
        mullikenCharges = res.col1;
        i = res.endLine;
      }
    } else if (/^MULLIKEN\s+ATOMIC\s+SPIN\s+(?:POPULATIONS|DENSITIES)\s*$/i.test(t)) {
      const res = readTable(i + 1, false);
      if (res) {
        mullikenSpins = res.col1;
        i = res.endLine;
      }
    } else if (
      /^LOEWDIN\s+ATOMIC\s+CHARGES\s+AND\s+SPIN\s+(?:POPULATIONS|DENSITIES)\s*$/i.test(t)
    ) {
      const res = readTable(i + 1, true);
      if (res) {
        loewdinCharges = res.col1;
        if (res.col2) loewdinSpins = res.col2;
        i = res.endLine;
      }
    } else if (/^LOEWDIN\s+ATOMIC\s+CHARGES\s*$/i.test(t)) {
      const res = readTable(i + 1, false);
      if (res) {
        loewdinCharges = res.col1;
        i = res.endLine;
      }
    } else if (/^LOEWDIN\s+ATOMIC\s+SPIN\s+(?:POPULATIONS|DENSITIES)\s*$/i.test(t)) {
      const res = readTable(i + 1, false);
      if (res) {
        loewdinSpins = res.col1;
        i = res.endLine;
      }
    }
  }

  const atomicCharges: AtomicPopulations | undefined =
    mullikenCharges || loewdinCharges
      ? { mulliken: mullikenCharges, loewdin: loewdinCharges }
      : undefined;

  const atomicSpins: AtomicPopulations | undefined =
    mullikenSpins || loewdinSpins
      ? { mulliken: mullikenSpins, loewdin: loewdinSpins }
      : undefined;

  return { atomicCharges, atomicSpins };
}

/**
 * Detects implicit solvation model and solvent name (CPCM / CPCMC / SMD / COSMO)
 * from ORCA echoed input lines or solvation section headers.
 */
export function parseOrcaSolvationFromOut(lines: string[]): {
  solvent?: string;
  solventName?: string;
  solvationModel?: string;
} {
  let solvationModel: string | undefined;
  let solventName: string | undefined;
  let customEpsilon: string | undefined;
  let inCpcmBlock = false;
  let cpcmSmdFlag: boolean | undefined;
  let inSolvationSection = false;
  let solvationSectionRemaining = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 1. Parse echoed ORCA input lines strictly ("|  1> ...") with # comments stripped
    const inputMatch = line.match(/^\|\s*\d+>\s*(.*)$/);
    if (inputMatch) {
      const noComment = inputMatch[1].replace(/#.*$/, '').trim();
      if (!noComment) continue;

      if (noComment.startsWith('!')) {
        const m = noComment.match(/\b(CPCMC?|SMD|COSMO|DRACO)\s*\(\s*([^)]+?)\s*\)/i);
        if (m) {
          solvationModel = m[1].toUpperCase();
          const rawSolvent = m[2].trim().replace(/^["']|["']$/g, '');
          if (rawSolvent && !/^(none|vacuum|gas|off|false)$/i.test(rawSolvent)) {
            solventName = rawSolvent;
          }
        } else if (!solvationModel && /\bCPCMC\b/i.test(noComment)) {
          solvationModel = 'CPCMC';
        } else if (!solvationModel && /\bCPCM\b/i.test(noComment)) {
          solvationModel = 'CPCM';
        } else if (!solvationModel && /\bCOSMO\b/i.test(noComment)) {
          solvationModel = 'COSMO';
        }
        continue;
      }

      if (/^%cpcm\b/i.test(noComment)) {
        inCpcmBlock = true;
      }
      if (inCpcmBlock) {
        if (/\bsmd\s+true\b/i.test(noComment)) {
          cpcmSmdFlag = true;
          solvationModel = 'SMD';
        } else if (/\bsmd\s+false\b/i.test(noComment)) {
          cpcmSmdFlag = false;
        }

        const smdSolvM = noComment.match(/\bsmdsolvent\s+["']([^"']+)["']/i);
        if (smdSolvM) {
          const val = smdSolvM[1].trim();
          if (val && !/^(none|vacuum|gas)$/i.test(val)) {
            solvationModel = 'SMD';
            solventName = val;
          }
        } else {
          const solvM = noComment.match(/\bsolvent\s+["']([^"']+)["']/i);
          if (solvM) {
            const val = solvM[1].trim();
            if (val && !/^(none|vacuum|gas)$/i.test(val)) {
              solventName = val;
              if (!solvationModel) solvationModel = 'CPCM';
            }
          }
        }

        const epsM = noComment.match(/\bepsilon\s+([0-9]+(?:\.[0-9]+)?)/i);
        if (epsM) {
          customEpsilon = epsM[1];
          if (!solvationModel) solvationModel = 'CPCM';
        }

        if (/\bend\b/i.test(noComment) && !/^%cpcm\b/i.test(noComment)) {
          inCpcmBlock = false;
        } else if (/^%cpcm\b.*\bend\b/i.test(noComment)) {
          inCpcmBlock = false;
        }
      }
      continue;
    }

    // 2. Parse actual ORCA runtime solvation output blocks (never arbitrary prose or citations)
    const trimmed = line.trim();
    if (/^-{4,}\s*CPCM SOLVATION MODEL\s*-{4,}$/i.test(trimmed) || /^CPCM SOLVATION MODEL$/i.test(trimmed)) {
      if (!solvationModel) solvationModel = cpcmSmdFlag ? 'SMD' : 'CPCM';
      inSolvationSection = true;
      solvationSectionRemaining = 45;
      continue;
    }
    if (/^-{4,}\s*SMD SOLVATION MODEL\s*-{4,}$/i.test(trimmed) || /^SMD SOLVATION MODEL$/i.test(trimmed)) {
      solvationModel = 'SMD';
      inSolvationSection = true;
      solvationSectionRemaining = 45;
      continue;
    }
    if (/^-{4,}\s*COSMO SOLVATION MODEL\s*-{4,}$/i.test(trimmed) || /^COSMO SOLVATION MODEL$/i.test(trimmed)) {
      if (!solvationModel) solvationModel = 'COSMO';
      inSolvationSection = true;
      solvationSectionRemaining = 45;
      continue;
    }

    if (inSolvationSection) {
      solvationSectionRemaining--;
      if (solvationSectionRemaining <= 0 || /^-{10,}$/.test(trimmed)) {
        inSolvationSection = false;
      } else {
        if (/^SMD-CDS solvent descriptors/i.test(trimmed)) {
          solvationModel = 'SMD';
        }
        if (!solventName) {
          const m = trimmed.match(/^Solvent\s*(?:Name)?\s*[:.]+\s*([A-Za-z0-9, _-]+?)\s*$/i);
          if (m && !/^(none|vacuum|gas|true|false|yes|no|custom)$/i.test(m[1].trim())) {
            solventName = m[1].trim();
          }
        }
        if (!customEpsilon) {
          const epsM = trimmed.match(/^Epsilon\s*\.+\s*([0-9]+(?:\.[0-9]+)?)/i);
          if (epsM) customEpsilon = epsM[1];
        }
      }
    }

    if (/^(?:SMD CDS \(Gcds\)|SMD Solvation Free Energy)\s*:/i.test(trimmed)) {
      solvationModel = 'SMD';
    } else if (!solvationModel && /^CPCM Dielectric\s*:/i.test(trimmed)) {
      solvationModel = 'CPCM';
    }
  }

  if (!solventName && solvationModel && customEpsilon) {
    solventName = `ε = ${customEpsilon}`;
  }

  const solvent = solventName
    ? solvationModel
      ? `${solventName} (${solvationModel})`
      : solventName
    : solvationModel;

  return { solvent, solventName, solvationModel };
}

export function parseOrcaSolventFromOut(lines: string[]): string | undefined {
  return parseOrcaSolvationFromOut(lines).solvent;
}

/**
 * Parses the last NORMAL MODES Cartesian displacement matrix (3*N rows x M columns)
 * from an ORCA 4/5/6 .out file (or $normal_modes block).
 */
export function parseOrcaNormalModesFromOut(
  lines: string[],
  atomCount: number
): Map<number, [number, number, number][]> {
  const result = new Map<number, [number, number, number][]>();
  if (atomCount <= 0) return result;
  const nCoord = atomCount * 3;

  let lastStart = -1;
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (/^NORMAL MODES$/i.test(t) || /^\$normal_modes$/i.test(t)) {
      lastStart = i;
    }
  }
  if (lastStart === -1) return result;

  const isIntHeaderLine = (s: string): number[] | null => {
    const toks = s.split(/\s+/);
    if (toks.length === 0 || toks.length > 12) return null;
    if (!toks.every((tk) => /^\d+$/.test(tk))) return null;
    const nums = toks.map((tk) => Number.parseInt(tk, 10));
    for (let k = 1; k < nums.length; k++) {
      if (nums[k] !== nums[k - 1] + 1) return null;
    }
    return nums;
  };

  const floatRe = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][+-]?\d+)?$/;
  let i = lastStart + 1;
  let seenBlocks = false;

  while (i < lines.length) {
    const t = lines[i].trim();
    if (!t) {
      i++;
      continue;
    }
    if (
      /^-{6,}$/.test(t) &&
      seenBlocks &&
      lines[i + 1] &&
      !/^\d+(?:\s+\d+)*$/.test(lines[i + 1].trim())
    ) {
      break;
    }
    if (
      seenBlocks &&
      (/^(?:IR SPECTRUM|RAMAN SPECTRUM|THERMOCHEMISTRY|THE FOLLOWING|ORCA |\$(?!normal_modes))/i.test(t) ||
        (/^[A-Z][A-Z\s]{6,}$/.test(t) && !/^NORMAL MODES$/i.test(t)))
    ) {
      break;
    }

    const colModes = isIntHeaderLine(t);
    if (colModes) {
      // Peek at next non-empty line to verify it starts row 0 with nCols floats (not another header)
      let probe = i + 1;
      while (probe < lines.length && !lines[probe].trim()) probe++;
      const probeParts = (lines[probe]?.trim() ?? '').split(/\s+/);
      if (
        probeParts.length === colModes.length + 1 &&
        /^\d+$/.test(probeParts[0]) &&
        probeParts.slice(1).every((tk) => floatRe.test(tk))
      ) {
        seenBlocks = true;
        const vecs = colModes.map(() =>
          Array.from({ length: atomCount }, (): [number, number, number] => [0, 0, 0])
        );
        let r = probe;
        let parsedRows = 0;
        while (r < lines.length) {
          const rl = lines[r].trim();
          if (!rl) break;
          const parts = rl.split(/\s+/);
          if (
            parts.length !== colModes.length + 1 ||
            !/^\d+$/.test(parts[0]) ||
            !parts.slice(1).every((tk) => floatRe.test(tk))
          ) {
            break;
          }
          const coordIdx = Number.parseInt(parts[0], 10);
          if (coordIdx >= 0 && coordIdx < nCoord) {
            const atomIdx = Math.floor(coordIdx / 3);
            const axis = coordIdx % 3;
            for (let k = 0; k < colModes.length; k++) {
              vecs[k][atomIdx][axis] = parseFortranFloat(parts[1 + k]);
            }
            parsedRows++;
          }
          r++;
        }
        if (parsedRows > 0) {
          colModes.forEach((modeIdx, k) => {
            result.set(modeIdx, vecs[k]);
          });
          i = r;
          continue;
        }
      }
    }
    i++;
  }

  return result;
}

/**
 * Parses the last VIBRATIONAL FREQUENCIES, NORMAL MODES, and IR SPECTRUM tables
 * from an ORCA 5/6 .out file. Supports both analytical `Freq` and numerical `NumFreq`.
 */
function parseOrcaFrequenciesFromOut(
  lines: string[],
  atomCount = 0
): {
  frequencies: VibrationalMode[];
  hasHessian: boolean;
  freqMethod?: 'freq' | 'numfreq';
} {
  let freqMethod: 'freq' | 'numfreq' | undefined;
  let lastVibStart = -1;
  let lastIrStart = -1;

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!freqMethod && /^\|\s*\d+>\s*!.*\bnumfreq\b/i.test(lines[i])) {
      freqMethod = 'numfreq';
    } else if (!freqMethod && /^\|\s*\d+>\s*!.*\bfreq\b/i.test(lines[i])) {
      freqMethod = 'freq';
    } else if (t === 'ORCA NUMERICAL FREQUENCIES') {
      freqMethod = 'numfreq';
    } else if (t === 'ORCA HESSIAN' && !freqMethod) {
      freqMethod = 'freq';
    }

    if (t === 'VIBRATIONAL FREQUENCIES') {
      lastVibStart = i;
    } else if (t === 'IR SPECTRUM' || /^[-]+\s*IR SPECTRUM\s*[-]+$/.test(t)) {
      lastIrStart = i;
    }
  }

  const modeMap = new Map<number, VibrationalMode>();

  if (lastVibStart !== -1) {
    let started = false;
    for (let i = lastVibStart + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      const m = t.match(/^(\d+):\s+(-?\d+\.\d+)\s+cm\*\*-1(.*)$/i);
      if (m) {
        started = true;
        const mode = Number.parseInt(m[1], 10);
        const freq = Number.parseFloat(m[2]);
        const rest = m[3] ?? '';
        const isImaginary = freq < -0.01 || /imaginary/i.test(rest);
        const isZeroMode = Math.abs(freq) < 0.01;
        modeMap.set(mode, {
          mode,
          freqCm1: freq,
          isImaginary,
          isZeroMode,
          eps: 0,
          intensityKmMol: 0,
          tSquared: 0,
        });
      } else if (started && (t === '' || t.startsWith('---') || /^[A-Z\s]{6,}$/.test(t))) {
        if (t === '' && i + 1 < lines.length && /^\d+:\s+-?\d+\.\d+/.test(lines[i + 1].trim())) {
          continue;
        }
        break;
      }
    }
  }

  // Enrich with IR SPECTRUM intensities (ORCA 4.2.1 / 5 / 6: Mode: freq eps Int T**2 (TX TY TZ))
  if (lastIrStart !== -1) {
    let started = false;
    for (let i = lastIrStart + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      const m = t.match(
        /^(\d+):\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)/
      );
      if (m) {
        started = true;
        const mode = Number.parseInt(m[1], 10);
        const freq = Number.parseFloat(m[2]);
        const eps = Number.parseFloat(m[3]);
        const intensityKmMol = Number.parseFloat(m[4]);
        const tSquared = Number.parseFloat(m[5]);
        const existing = modeMap.get(mode);
        if (existing) {
          existing.eps = eps;
          existing.intensityKmMol = intensityKmMol;
          existing.tSquared = tSquared;
        } else {
          modeMap.set(mode, {
            mode,
            freqCm1: freq,
            isImaginary: freq < -0.01,
            isZeroMode: Math.abs(freq) < 0.01,
            eps,
            intensityKmMol,
            tSquared,
          });
        }
      } else if (started && (t === '' || t.startsWith('The first') || t.startsWith('---'))) {
        break;
      }
    }
  }

  const normalModeVecs =
    atomCount > 0 ? parseOrcaNormalModesFromOut(lines, atomCount) : new Map();
  for (const [modeIdx, disp] of normalModeVecs.entries()) {
    const existing = modeMap.get(modeIdx);
    if (existing) {
      existing.displacements = disp;
    }
  }

  const frequencies = Array.from(modeMap.values()).sort((a, b) => a.mode - b.mode);
  return {
    frequencies,
    hasHessian: frequencies.length > 0 || lastVibStart !== -1 || lastIrStart !== -1,
    freqMethod: frequencies.length > 0 ? freqMethod ?? 'freq' : freqMethod,
  };
}

function spinSymbolFromMult(mult: number): string {
  switch (mult) {
    case 1:
      return 'S';
    case 2:
      return 'D';
    case 3:
      return 'T';
    case 4:
      return 'Q';
    default:
      return `M${mult}`;
  }
}

function spinNameRuFromMult(mult: number): string {
  switch (mult) {
    case 1:
      return 'Синглет';
    case 2:
      return 'Дублет';
    case 3:
      return 'Триплет';
    case 4:
      return 'Квартет';
    default:
      return `2S+1=${mult}`;
  }
}

function parseOrcaStateToken(
  token: string,
  fallbackMult: number
): { stateNum: number; mult: number } {
  // ORCA 6 style: "0-1A", "1-1A1g", "2-3B2u", "1-1A'"
  const m6 = token.match(/^(\d+)-(\d+)[A-Za-z'"()0-9]*$/);
  if (m6) {
    return {
      stateNum: Number.parseInt(m6[1], 10),
      mult: Number.parseInt(m6[2], 10),
    };
  }
  const mSimple = token.match(/^(\d+)$/);
  if (mSimple) {
    return {
      stateNum: Number.parseInt(mSimple[1], 10),
      mult: fallbackMult,
    };
  }
  return { stateNum: 0, mult: fallbackMult };
}

function buildOrbitalLabel(
  moIndex: number,
  spin: SpinType,
  homoIdx: number | null,
  lumoIdx: number | null,
  isUnrestricted: boolean,
  compact: boolean
): string {
  const spinSuffix = isUnrestricted ? (spin === 'beta' ? 'β' : 'α') : '';
  if (homoIdx !== null && moIndex <= homoIdx) {
    const diff = homoIdx - moIndex;
    const base = compact ? 'H' : 'HOMO';
    return diff === 0 ? `${base}${spinSuffix}` : `${base}-${diff}${spinSuffix}`;
  }
  if (lumoIdx !== null && moIndex >= lumoIdx) {
    const diff = moIndex - lumoIdx;
    const base = compact ? 'L' : 'LUMO';
    return diff === 0 ? `${base}${spinSuffix}` : `${base}+${diff}${spinSuffix}`;
  }
  return `${moIndex}${spin === 'beta' ? 'b' : 'a'}`;
}

/**
 * Parses TD-DFT / TDA / CIS electronic absorption spectra and excited-state orbital
 * contributions from ORCA 6.0+ (OPS format) and ORCA 5 .out files.
 */
function parseOrcaTdDftFromOut(
  lines: string[],
  orbitals: MolecularOrbital[],
  groundMultiplicity: number,
  isUnrestricted: boolean
): {
  transitions: ElectronicTransition[];
  hasTdDft: boolean;
  tdDftMethod?: string;
  tdDftDipoleType?: 'electric' | 'velocity';
} {
  // Determine HOMO/LUMO indices per spin for readable frontier labels
  const findFrontier = (spin: SpinType) => {
    const list = orbitals.filter((o) => o.spin === spin).sort((a, b) => a.index - b.index);
    let homo: number | null = null;
    let lumo: number | null = null;
    for (const o of list) {
      if (o.occupancy > 0.01) {
        homo = o.index;
      } else if (lumo === null) {
        lumo = o.index;
      }
    }
    return { homo, lumo };
  };
  const alphaFrontier = findFrontier('alpha');
  const betaFrontier = findFrontier('beta');

  // Locate the LAST electric and velocity absorption spectrum blocks (handles excited-state Opt)
  let lastElectricStart = -1;
  let lastVelocityStart = -1;
  let tdDftMethod: string | undefined;

  // Also locate the last TD-DFT EXCITED STATES blocks per spin manifold
  const stateBlockStarts: { line: number; defaultMult: number; heading: string }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (/^ABSORPTION SPECTRUM VIA TRANSITION ELECTRIC DIPOLE MOMENTS$/i.test(t)) {
      lastElectricStart = i;
    } else if (/^ABSORPTION SPECTRUM VIA TRANSITION VELOCITY DIPOLE MOMENTS$/i.test(t)) {
      lastVelocityStart = i;
    } else if (/^(?:TD-DFT\/TDA|TD-DFT|CIS|sTD-DFT|sTDA)\s+EXCITED STATES/i.test(t)) {
      const mMethod = t.match(/^(TD-DFT\/TDA|TD-DFT|CIS|sTD-DFT|sTDA)/i);
      if (mMethod) tdDftMethod = mMethod[1].toUpperCase();
      const isTriplet = /\(TRIPLETS?\)/i.test(t);
      const isSinglet = /\(SINGLETS?\)/i.test(t);
      const defaultMult = isTriplet ? 3 : isSinglet ? 1 : groundMultiplicity;
      stateBlockStarts.push({ line: i, defaultMult, heading: t });
    }
  }

  // Keep only the latest cycle's state blocks (one per defaultMult)
  const latestBlockByMult = new Map<number, { line: number; defaultMult: number }>();
  for (const blk of stateBlockStarts) {
    latestBlockByMult.set(blk.defaultMult, blk);
  }

  interface ParsedStateBlock {
    stateNum: number;
    mult: number;
    energyEv: number;
    energyCm1: number;
    wavelengthNm: number;
    contributions: OrbitalContribution[];
  }

  const parsedStates: ParsedStateBlock[] = [];

  for (const blk of latestBlockByMult.values()) {
    let cur: ParsedStateBlock | null = null;
    for (let i = blk.line + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      if (
        cur &&
        (t.startsWith('ABSORPTION SPECTRUM') ||
          t.startsWith('CD SPECTRUM') ||
          t.startsWith('ORCA ') ||
          /^(?:TD-DFT\/TDA|TD-DFT|CIS|sTD-DFT|sTDA)\s+EXCITED STATES/i.test(t) ||
          t.startsWith('THE TOTAL RUN TIME') ||
          t.startsWith('Total Energy after'))
      ) {
        break;
      }

      const sm = t.match(
        /^STATE\s+(\d+):\s+E=\s*(-?\d+\.\d+)\s+au\s+(-?\d+\.\d+)\s+eV\s+(-?\d+\.\d+)\s+cm\*\*-1(.*)$/i
      );
      if (sm) {
        if (cur) parsedStates.push(cur);
        const stateNum = Number.parseInt(sm[1], 10);
        const energyEv = Number.parseFloat(sm[3]);
        const energyCm1 = Number.parseFloat(sm[4]);
        const rest = sm[5] ?? '';
        const multMatch = rest.match(/Mult\s+(\d+)/i);
        const mult = multMatch ? Number.parseInt(multMatch[1], 10) : blk.defaultMult;
        const wavelengthNm = energyEv > 0 ? EV_NM_PRODUCT / energyEv : 0;
        cur = {
          stateNum,
          mult,
          energyEv,
          energyCm1,
          wavelengthNm,
          contributions: [],
        };
        continue;
      }

      if (cur) {
        // Match: "7a ->  8a  :   0.961234 (c= -0.98042512)"
        const cm = t.match(
          /^(\d+)([ab])\s*->\s*(\d+)([ab])\s*:\s*(\d+\.\d+(?:[eEdD][+-]?\d+)?)/i
        );
        if (cm) {
          const fromIdx = Number.parseInt(cm[1], 10);
          const fromSpin: SpinType = cm[2].toLowerCase() === 'b' ? 'beta' : 'alpha';
          const toIdx = Number.parseInt(cm[3], 10);
          const toSpin: SpinType = cm[4].toLowerCase() === 'b' ? 'beta' : 'alpha';
          const weight = parseFortranFloat(cm[5]);
          if (weight >= 0.01) {
            const fFrom = fromSpin === 'beta' ? betaFrontier : alphaFrontier;
            const fTo = toSpin === 'beta' ? betaFrontier : alphaFrontier;
            const fullFrom = buildOrbitalLabel(fromIdx, fromSpin, fFrom.homo, fFrom.lumo, isUnrestricted, false);
            const fullTo = buildOrbitalLabel(toIdx, toSpin, fTo.homo, fTo.lumo, isUnrestricted, false);
            const shortFrom = buildOrbitalLabel(fromIdx, fromSpin, fFrom.homo, fFrom.lumo, isUnrestricted, true);
            const shortTo = buildOrbitalLabel(toIdx, toSpin, fTo.homo, fTo.lumo, isUnrestricted, true);
            cur.contributions.push({
              fromIndex: fromIdx,
              toIndex: toIdx,
              spin: fromSpin,
              weight,
              label: `${fullFrom}→${fullTo}`,
              shortLabel: `${shortFrom}→${shortTo}`,
              rawLabel: `${fromIdx}${cm[2].toLowerCase()}→${toIdx}${cm[4].toLowerCase()}`,
            });
          }
        }
      }
    }
    if (cur) parsedStates.push(cur);
  }

  for (const st of parsedStates) {
    st.contributions.sort((a, b) => b.weight - a.weight);
  }

  const spectrumStart = lastElectricStart !== -1 ? lastElectricStart : lastVelocityStart;
  const tdDftDipoleType: 'electric' | 'velocity' | undefined =
    lastElectricStart !== -1 ? 'electric' : lastVelocityStart !== -1 ? 'velocity' : undefined;

  const transitions: ElectronicTransition[] = [];
  const matchedStateKeys = new Set<string>();

  const attachContributions = (
    stateNum: number,
    mult: number,
    energyEv: number
  ): OrbitalContribution[] => {
    const exact = parsedStates.find((s) => s.mult === mult && s.stateNum === stateNum);
    if (exact) {
      matchedStateKeys.add(`${exact.mult}:${exact.stateNum}`);
      return exact.contributions;
    }
    // Fallback match by closest energy within 0.015 eV
    let best: ParsedStateBlock | null = null;
    let bestDiff = 0.015;
    for (const s of parsedStates) {
      const diff = Math.abs(s.energyEv - energyEv);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = s;
      }
    }
    if (best) {
      matchedStateKeys.add(`${best.mult}:${best.stateNum}`);
      return best.contributions;
    }
    return [];
  };

  if (spectrumStart !== -1) {
    let started = false;
    for (let i = spectrumStart + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      if (!t) {
        if (started) break;
        continue;
      }
      if (started && (t.startsWith('---') || t.startsWith('ABSORPTION') || t.startsWith('CD '))) {
        break;
      }

      // ORCA 6 OPS format: "0-1A  ->  1-1A   3.960   31941.2   313.1   0.000214   0.00210   0.0  0.0  0.045"
      const m6 = t.match(
        /^(\d+(?:-\d+[A-Za-z0-9'"()]+)?)\s*->\s*(\d+(?:-\d+[A-Za-z0-9'"()]+)?)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(spin\s+forbidden|-?\d+\.\d+(?:[eEdD][+-]?\d+)?)(?:\s+(-?\d+\.\d+(?:[eEdD][+-]?\d+)?))?(?:\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+))?/i
      );
      if (m6) {
        started = true;
        const fromTok = parseOrcaStateToken(m6[1], groundMultiplicity);
        const toTok = parseOrcaStateToken(m6[2], groundMultiplicity);
        const energyEv = Number.parseFloat(m6[3]);
        const energyCm1 = Number.parseFloat(m6[4]);
        const wavelengthNm = Number.parseFloat(m6[5]);
        const isForbidden = /spin/i.test(m6[6]);
        const fOsc = isForbidden ? 0 : Math.max(0, parseFortranFloat(m6[6]));
        const dSquared = isForbidden || !m6[7] ? 0 : parseFortranFloat(m6[7]);
        const dipoleComponents: [number, number, number] | undefined =
          m6[8] && m6[9] && m6[10]
            ? [Number.parseFloat(m6[8]), Number.parseFloat(m6[9]), Number.parseFloat(m6[10])]
            : undefined;

        if (wavelengthNm <= 0 || energyEv <= 0) continue;

        const fromSym = spinSymbolFromMult(fromTok.mult);
        const toSym = spinSymbolFromMult(toTok.mult);
        const label = `${fromSym}${fromTok.stateNum}→${toSym}${toTok.stateNum}`;
        const rawTransition = `${m6[1]} -> ${m6[2]}`;
        const contributions =
          fromTok.stateNum === 0
            ? attachContributions(toTok.stateNum, toTok.mult, energyEv)
            : [];

        transitions.push({
          index: transitions.length + 1,
          stateNumber: toTok.stateNum,
          label,
          rawTransition,
          multiplicity: toTok.mult,
          spinLabel: spinNameRuFromMult(toTok.mult),
          energyEv,
          energyCm1,
          wavelengthNm,
          fOsc,
          dSquared,
          dipoleComponents,
          contributions,
        });
        continue;
      }

      // ORCA 5 format: "1   31941.2   313.1   0.000214567   0.00210   0.00000   0.00000   0.04582"
      const m5 = t.match(
        /^(\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+(?:[eEdD][+-]?\d+)?)\s+(-?\d+\.\d+(?:[eEdD][+-]?\d+)?)(?:\s+(-?\d+\.\d+)\s+(-?\d+\.\d+)\s+(-?\d+\.\d+))?$/
      );
      if (m5) {
        started = true;
        const stateNum = Number.parseInt(m5[1], 10);
        const energyCm1 = Number.parseFloat(m5[2]);
        const wavelengthNm = Number.parseFloat(m5[3]);
        const fOsc = Math.max(0, parseFortranFloat(m5[4]));
        const dSquared = parseFortranFloat(m5[5]);
        const energyEv = energyCm1 / EV_TO_CM1;
        const dipoleComponents: [number, number, number] | undefined =
          m5[6] && m5[7] && m5[8]
            ? [Number.parseFloat(m5[6]), Number.parseFloat(m5[7]), Number.parseFloat(m5[8])]
            : undefined;

        if (wavelengthNm <= 0 || energyEv <= 0) continue;

        const sym = spinSymbolFromMult(groundMultiplicity);
        const contributions = attachContributions(stateNum, groundMultiplicity, energyEv);

        transitions.push({
          index: transitions.length + 1,
          stateNumber: stateNum,
          label: `${sym}0→${sym}${stateNum}`,
          rawTransition: `0 -> ${stateNum}`,
          multiplicity: groundMultiplicity,
          spinLabel: spinNameRuFromMult(groundMultiplicity),
          energyEv,
          energyCm1,
          wavelengthNm,
          fOsc,
          dSquared,
          dipoleComponents,
          contributions,
        });
      }
    }
  }

  // Append any unmatched states from STATE blocks (e.g. spin-forbidden triplets with f_osc = 0)
  for (const st of parsedStates) {
    const key = `${st.mult}:${st.stateNum}`;
    if (matchedStateKeys.has(key) || st.energyEv <= 0) continue;
    const fromSym = spinSymbolFromMult(groundMultiplicity);
    const toSym = spinSymbolFromMult(st.mult);
    transitions.push({
      index: transitions.length + 1,
      stateNumber: st.stateNum,
      label: `${fromSym}0→${toSym}${st.stateNum}`,
      rawTransition: `0-${groundMultiplicity}A -> ${st.stateNum}-${st.mult}A`,
      multiplicity: st.mult,
      spinLabel: spinNameRuFromMult(st.mult),
      energyEv: st.energyEv,
      energyCm1: st.energyCm1,
      wavelengthNm: st.wavelengthNm,
      fOsc: 0,
      dSquared: 0,
      contributions: st.contributions,
    });
  }

  return {
    transitions,
    hasTdDft: transitions.length > 0 || spectrumStart !== -1,
    tdDftMethod: tdDftMethod ?? (transitions.length > 0 ? 'TD-DFT' : undefined),
    tdDftDipoleType,
  };
}

function parseOrcaBasisFromOut(lines: string[], atoms: Atom[]): BasisSet | undefined {
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() === 'BASIS SET IN INPUT FORMAT') {
      start = i;
      break;
    }
  }
  if (start === -1) return undefined;

  const elementShells = new Map<string, Omit<BasisShell, 'atomIndex'>[]>();
  let currentElem: string | null = null;

  for (let i = start + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('-----') && i > start + 5 && elementShells.size > 0) {
      // Check if next section begins
      const next = lines[i + 1]?.trim() ?? '';
      if (next && !next.startsWith('#') && !next.startsWith('NewGTO') && !next.startsWith('end')) {
        break;
      }
    }
    if (
      trimmed.startsWith('BASIS SET STATISTICS') ||
      trimmed.startsWith('AUXILIARY BASIS SET') ||
      trimmed.startsWith('ECP PARAMETERS') ||
      trimmed.startsWith('DFT GRID') ||
      /^J-AUX|^C-AUX|^CABS/i.test(trimmed)
    ) {
      break;
    }
    const newGtoMatch = trimmed.match(/^NewGTO\s+([A-Za-z]{1,2})\b/i);
    if (newGtoMatch) {
      currentElem = getElementBySymbol(newGtoMatch[1]).symbol;
      if (!elementShells.has(currentElem)) elementShells.set(currentElem, []);
      continue;
    }
    // ORCA 5/6 writes "end;" (with semicolon) at the end of each NewGTO block
    if (/^end;?\s*$/i.test(trimmed)) {
      currentElem = null;
      continue;
    }
    if (currentElem) {
      const shellMatch = trimmed.match(/^([SPDFGHI])\s+(\d+)\s*$/i);
      if (shellMatch) {
        const lChar = shellMatch[1].toUpperCase();
        const nPrim = Number.parseInt(shellMatch[2], 10);
        const lMap: Record<string, 0 | 1 | 2 | 3> = { S: 0, P: 1, D: 2, F: 3 };
        const primitives: GaussianPrimitive[] = [];
        for (let p = 0; p < nPrim && i + 1 < lines.length; p++) {
          i++;
          const pl = lines[i].trim().split(/\s+/);
          if (pl.length >= 3) {
            primitives.push({
              exponent: parseFortranFloat(pl[1]),
              coefficient: parseFortranFloat(pl[2]),
            });
          } else if (pl.length === 2) {
            primitives.push({
              exponent: parseFortranFloat(pl[0]),
              coefficient: parseFortranFloat(pl[1]),
            });
          }
        }
        if (lChar in lMap) {
          elementShells.get(currentElem)!.push({
            angularMomentum: lMap[lChar],
            isSpherical: true, // ORCA uses pure spherical 5D/7F harmonics
            ordering: 'orca',
            primitives,
          });
        }
      }
    }
  }

  if (elementShells.size === 0) return undefined;

  const shells: BasisShell[] = [];
  let totalFunctions = 0;
  for (const atom of atoms) {
    const def = elementShells.get(atom.symbol);
    if (!def) return undefined;
    for (const s of def) {
      shells.push({ ...s, atomIndex: atom.index });
      totalFunctions += shellFunctionCount(s.angularMomentum, s.isSpherical);
    }
  }

  return { shells, totalFunctions };
}

const FLOAT_TOKEN_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eEdD][+-]?\d+)?$/;
const DASH_SEP_RE = /^(?:-{3,}\s*)+$/;
const AO_ROW_RE = /^\d+\s*[A-Za-z]{1,2}\s+\d*[spdfghi]/i;
const MO_HEADER_RE =
  /^(?:(?:RHF|RKS|UHF|UKS|ROHF|ROKS|FINAL|CONVERGED|CANONICAL|SPIN\s+(?:UP|DOWN)\s+)?MOLECULAR\s+ORBITALS?(?:\s+COEFFICIENTS)?(?:\s*\([^)]*\))?|CANONICAL\s+ORBITALS|QUASI-RESTRICTED\s+ORBITALS)\s*:?$/i;
const MO_STOP_SECTION_RE =
  /^(?:MULLIKEN|LOEWDIN|MAYER|HIRSHFELD|CHELPG|DIPOLE|QUADRUPOLE|POLARIZABILITY|TOTAL\s+ENERGY|FINAL\s+SINGLE|ORCA\s+|TIMINGS|MAXIMUM\s+MEMORY|VIBRATIONAL|IR\s+SPECTRUM|ABSORPTION\s+SPECTRUM|TD-DFT|CIS|SCF\s+|CARTESIAN|INTERNAL\s+COORDINATES|DENSITY|POPULATION|BOND\s+ORDER|MAGNETIC|EPR|NMR|SHARK|CPCM|SMD|COSMO|SOLVATION)\b/i;

function parseColumnIndexHeader(trimmed: string): number[] | null {
  const tokens = trimmed.split(/\s+/);
  if (tokens.length === 0 || tokens.length > 16) return null;
  const indices: number[] = [];
  for (const tok of tokens) {
    const m = tok.match(/^(\d+)(?:[a-z]\d*)?$/i);
    if (!m) return null;
    const val = Number.parseInt(m[1], 10);
    if (!Number.isFinite(val)) return null;
    if (indices.length > 0 && val <= indices[indices.length - 1]) return null;
    indices.push(val);
  }
  return indices;
}

function parseOrcaMoBlockAt(lines: string[], start: number, nBasis: number) {
  const alpha = new Map<number, Float32Array>();
  const beta = new Map<number, Float32Array>();
  const alphaEnergies = new Map<number, number>();
  const alphaOccs = new Map<number, number>();

  let isBeta = false;
  let seenZero = false;
  let i = start + 1;
  // Skip underline directly below header (e.g. "------------------")
  if (i < lines.length && DASH_SEP_RE.test(lines[i].trim())) {
    i++;
  }

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Detect spin channel switches for UHF/UKS
    if (/^(?:SPIN\s+DOWN|BETA)\s+ORBITALS?\b/i.test(trimmed)) {
      isBeta = true;
      i++;
      continue;
    }
    if (/^(?:SPIN\s+UP|ALPHA)\s+ORBITALS?\b/i.test(trimmed)) {
      isBeta = false;
      i++;
      continue;
    }

    // Detect start of next major ORCA section
    if (DASH_SEP_RE.test(trimmed)) {
      const nextTrimmed = lines[i + 1]?.trim() ?? '';
      if (MO_STOP_SECTION_RE.test(nextTrimmed)) {
        break;
      }
      if (
        alpha.size > 0 &&
        nextTrimmed &&
        !AO_ROW_RE.test(nextTrimmed) &&
        !parseColumnIndexHeader(nextTrimmed) &&
        !/^(?:SPIN|ALPHA|BETA|MOLECULAR\s+ORBITAL)/i.test(nextTrimmed)
      ) {
        // Real banner separator like "-----\nNEW SECTION\n-----"
        const afterNext = lines[i + 2]?.trim() ?? '';
        if (DASH_SEP_RE.test(afterNext) || /^[A-Z][A-Z0-9\s\-/()]{5,}$/.test(nextTrimmed)) {
          break;
        }
      }
      i++;
      continue;
    }

    if (MO_STOP_SECTION_RE.test(trimmed)) {
      break;
    }

    // Header row of integer MO indices: e.g. "0        1        2        3        4        5"
    const colIndices = parseColumnIndexHeader(trimmed);
    if (colIndices) {
      // Dynamically inspect the next 1..6 lines to find optional energy, occupancy, symmetry, and "----" separator
      let scan = i + 1;
      let foundSep = -1;
      let firstAoRow = -1;
      const numericMetaRows: number[][] = [];

      while (scan < lines.length && scan <= i + 7) {
        const st = lines[scan].trim();
        if (!st) {
          scan++;
          continue;
        }
        if (DASH_SEP_RE.test(st)) {
          foundSep = scan;
          break;
        }
        if (AO_ROW_RE.test(st)) {
          firstAoRow = scan;
          break;
        }
        const toks = st.split(/\s+/);
        if (toks.length === colIndices.length && toks.every((tk) => FLOAT_TOKEN_RE.test(tk))) {
          numericMetaRows.push(toks.map(parseFortranFloat));
        }
        scan++;
      }

      const dataStart = foundSep !== -1 ? foundSep + 1 : firstAoRow;
      if (dataStart === -1) {
        i++;
        continue;
      }

      // Verify first non-empty line at dataStart actually has at least colIndices.length float coefficients
      let probe = dataStart;
      while (probe < lines.length && !lines[probe].trim()) probe++;
      const probeParts = (lines[probe]?.trim() ?? '').split(/\s+/);
      const probeCoeffStart = probeParts.length - colIndices.length;
      const looksLikeCoeffRow =
        probeCoeffStart >= 1 &&
        probeParts.slice(probeCoeffStart).every((tk) => FLOAT_TOKEN_RE.test(tk));

      if (!looksLikeCoeffRow) {
        i++;
        continue;
      }

      if (colIndices[0] === 0 && seenZero) {
        isBeta = true;
      }
      if (colIndices[0] === 0) seenZero = true;

      const targetMap = isBeta ? beta : alpha;
      const colBufs = colIndices.map((ci) => {
        const existing = targetMap.get(ci);
        return existing ?? new Float32Array(nBasis);
      });

      let row = 0;
      let rIdx = probe;
      while (rIdx < lines.length) {
        const rl = lines[rIdx].trim();
        if (!rl) break;
        if (DASH_SEP_RE.test(rl) || MO_STOP_SECTION_RE.test(rl)) break;
        const parts = rl.split(/\s+/);
        const coeffStart = parts.length - colIndices.length;
        if (coeffStart < 1) break;
        const tail = parts.slice(coeffStart);
        if (!tail.every((tk) => FLOAT_TOKEN_RE.test(tk))) break;
        // Stop if we somehow hit the next integer header line without a blank line
        if (coeffStart === 0) break;

        if (row < nBasis) {
          for (let k = 0; k < colIndices.length; k++) {
            const v = parseFortranFloat(tail[k]);
            if (Number.isFinite(v)) {
              colBufs[k][row] = v;
            }
          }
        }
        row++;
        rIdx++;
      }

      if (row > 0) {
        colIndices.forEach((ci, k) => {
          targetMap.set(ci, colBufs[k]);
        });
        if (!isBeta && numericMetaRows.length >= 1) {
          colIndices.forEach((ci, k) => alphaEnergies.set(ci, numericMetaRows[0][k]));
        }
        if (!isBeta && numericMetaRows.length >= 2) {
          colIndices.forEach((ci, k) => alphaOccs.set(ci, numericMetaRows[1][k]));
        }
        i = rIdx;
        continue;
      }
    }

    i++;
  }

  return { alpha, beta, alphaEnergies, alphaOccs };
}

function parseOrcaMoMatrixFromOut(lines: string[], nBasis: number) {
  const candidates: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    // Skip echoed input lines like "|  3> !PrintMOs"
    if (raw.startsWith('|')) continue;
    const trimmed = raw.trim();
    if (MO_HEADER_RE.test(trimmed)) {
      candidates.push(i);
    }
  }

  // Try candidate sections from last (final converged orbitals) to first
  for (let c = candidates.length - 1; c >= 0; c--) {
    const parsed = parseOrcaMoBlockAt(lines, candidates[c], nBasis);
    if (parsed.alpha.size > 0) {
      return { ...parsed, foundHeader: true };
    }
  }

  return {
    alpha: new Map<number, Float32Array>(),
    beta: new Map<number, Float32Array>(),
    alphaEnergies: new Map<number, number>(),
    alphaOccs: new Map<number, number>(),
    foundHeader: candidates.length > 0,
  };
}

/**
 * Parses official ORCA 6.0 `orca_2json` JSON files exported from .gbw.
 */
export function parseOrcaJson(text: string, fileName: string): MoleculeDataset {
  const data = JSON.parse(text);
  const mol = data.Molecule ?? data;
  if (!mol || !Array.isArray(mol.Atoms)) {
    throw new Error('Некорректная структура JSON: отсутствует блок Molecule.Atoms (формат orca_2json).');
  }

  const unitStr = String(mol.CoordinateUnits ?? 'Bohrs').toLowerCase();
  const scale = unitStr.includes('ang') ? 1.0 : BOHR_TO_ANGSTROM;

  const atoms: Atom[] = [];
  const shells: BasisShell[] = [];
  let totalFunctions = 0;

  for (let i = 0; i < mol.Atoms.length; i++) {
    const a = mol.Atoms[i];
    const el =
      typeof a.ElementNumber === 'number'
        ? getElementByZ(a.ElementNumber)
        : getElementBySymbol(String(a.ElementLabel ?? 'X'));
    const coords = a.Coords ?? [0, 0, 0];
    atoms.push({
      index: i,
      symbol: el.symbol,
      atomicNumber: el.z,
      x: Number(coords[0]) * scale,
      y: Number(coords[1]) * scale,
      z: Number(coords[2]) * scale,
    });

    if (Array.isArray(a.Basis)) {
      for (const sh of a.Basis) {
        let l: number = 0;
        if (typeof sh.AngularMomentum === 'number') {
          l = sh.AngularMomentum;
        } else if (typeof sh.Shell === 'string') {
          const map: Record<string, number> = { s: 0, p: 1, d: 2, f: 3 };
          l = map[sh.Shell.toLowerCase()] ?? -1;
        }
        if (l < 0 || l > 3) continue;
        const exps: number[] = sh.Exponents ?? [];
        const coeffs: number[] = sh.Coefficients ?? [];
        const primitives: GaussianPrimitive[] = exps.map((e, idx) => ({
          exponent: Number(e),
          coefficient: Number(coeffs[idx] ?? 0),
        }));
        shells.push({
          atomIndex: i,
          angularMomentum: l as 0 | 1 | 2 | 3,
          isSpherical: true,
          ordering: 'orca',
          primitives,
        });
        totalFunctions += shellFunctionCount(l as 0 | 1 | 2 | 3, true);
      }
    }
  }

  const basisSet: BasisSet | undefined =
    shells.length > 0 ? { shells, totalFunctions } : undefined;

  const orbitals: MolecularOrbital[] = [];
  let isUnrestricted = String(mol.HFTyp ?? '').toUpperCase().includes('UHF');

  const moBlock = mol.MolecularOrbitals;
  const mosRaw = moBlock?.MOs;

  if (Array.isArray(mosRaw)) {
    // ORCA 6.0 array-of-objects layout
    const nPerSpin = isUnrestricted ? Math.floor(mosRaw.length / 2) : mosRaw.length;
    mosRaw.forEach((m: Record<string, unknown>, idx: number) => {
      const spin: SpinType = isUnrestricted && idx >= nPerSpin ? 'beta' : 'alpha';
      const localIdx = isUnrestricted && idx >= nPerSpin ? idx - nPerSpin : idx;
      const eEh = Number(m.OrbitalEnergy ?? 0);
      const occ = Number(m.Occupancy ?? 0);
      const coeffsArr = Array.isArray(m.MOCoefficients)
        ? Float32Array.from(m.MOCoefficients as number[])
        : undefined;
      orbitals.push({
        index: localIdx,
        spin,
        occupancy: occ,
        energyEh: eEh,
        energyEv: eEh * HARTREE_TO_EV,
        symmetry: typeof m.OrbitalSymLabel === 'string' ? m.OrbitalSymLabel : undefined,
        coefficients: coeffsArr,
      });
    });
  } else if (mosRaw && typeof mosRaw === 'object') {
    // Columnar dictionary layout
    const energies: number[] = mosRaw.OrbitalEnergy ?? [];
    const occs: number[] = mosRaw.Occupancy ?? [];
    const syms: string[] = mosRaw.OrbitalSymmetry ?? mosRaw.OrbitalSymLabel ?? [];
    const coeffs: number[][] = mosRaw.MOCoefficients ?? [];
    for (let i = 0; i < energies.length; i++) {
      const eEh = Number(energies[i]);
      orbitals.push({
        index: i,
        spin: 'alpha',
        occupancy: Number(occs[i] ?? 0),
        energyEh: eEh,
        energyEv: eEh * HARTREE_TO_EV,
        symmetry: syms[i],
        coefficients: Array.isArray(coeffs[i]) ? Float32Array.from(coeffs[i]) : undefined,
      });
    }
  }

  const extractNumArr = (arr: unknown): number[] | undefined => {
    if (!Array.isArray(arr) || arr.length !== atoms.length) return undefined;
    const out = arr.map((v) => Number(v));
    return out.every((n) => Number.isFinite(n)) ? out : undefined;
  };
  const mullikenChg = extractNumArr(
    mol.MullikenCharges ?? mol.AtomicCharges?.Mulliken ?? data.MullikenCharges
  );
  const loewdinChg = extractNumArr(
    mol.LoewdinCharges ?? mol.AtomicCharges?.Loewdin ?? data.LoewdinCharges
  );
  const mullikenSpin = extractNumArr(
    mol.MullikenSpins ?? mol.AtomicSpins?.Mulliken ?? data.MullikenSpins
  );
  const loewdinSpin = extractNumArr(
    mol.LoewdinSpins ?? mol.AtomicSpins?.Loewdin ?? data.LoewdinSpins
  );
  const atomicCharges =
    mullikenChg || loewdinChg ? { mulliken: mullikenChg, loewdin: loewdinChg } : undefined;
  const atomicSpins =
    mullikenSpin || loewdinSpin ? { mulliken: mullikenSpin, loewdin: loewdinSpin } : undefined;

  return {
    id: makeId('orca-json'),
    name: fileName.replace(/\.json$/i, ''),
    formula: computeHillFormula(atoms),
    sourceFile: fileName,
    sourceFormat: 'orca-json',
    orcaVersion: '6.x (orca_2json)',
    method: mol.HFTyp ? String(mol.HFTyp) : undefined,
    charge: Number(mol.Charge ?? 0),
    multiplicity: Number(mol.Multiplicity ?? 1),
    isUnrestricted,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps: [{ step: 1, energyEh: null, atoms }],
    atomicCharges,
    atomicSpins,
    orbitals,
    basisSet,
    warnings: [],
  };
}

/**
 * Parses Molden format (.molden, .molden.input) generated by `orca_2mkl`.
 */
export function parseMolden(text: string, fileName: string): MoleculeDataset {
  const lines = text.split(/\r?\n/);
  const atoms: Atom[] = [];
  const shells: BasisShell[] = [];
  const orbitals: MolecularOrbital[] = [];
  let isSphericalD = false;
  let isSphericalF = false;
  let isUnrestricted = false;

  // Detect [5D], [7F], [5D7F], [5D10F] flags first
  for (const l of lines) {
    const t = l.trim().toUpperCase();
    if (t === '[5D]' || t === '[5D7F]' || t === '[5D10F]') isSphericalD = true;
    if (t === '[7F]' || t === '[5D7F]') isSphericalF = true;
  }

  let section = '';
  let atomUnitScale = 1.0;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('[')) {
      const upper = trimmed.toUpperCase();
      if (upper.startsWith('[ATOMS]')) {
        section = 'ATOMS';
        atomUnitScale = upper.includes('AU') ? BOHR_TO_ANGSTROM : 1.0;
      } else if (upper.startsWith('[GTO]')) {
        section = 'GTO';
      } else if (upper.startsWith('[MO]')) {
        section = 'MO';
      } else {
        section = '';
      }
      continue;
    }

    if (section === 'ATOMS') {
      const p = trimmed.split(/\s+/);
      if (p.length >= 6) {
        const z = Number.parseInt(p[2], 10);
        const el = Number.isFinite(z) && z > 0 ? getElementByZ(z) : getElementBySymbol(p[0]);
        atoms.push({
          index: atoms.length,
          symbol: el.symbol,
          atomicNumber: el.z,
          x: parseFortranFloat(p[3]) * atomUnitScale,
          y: parseFortranFloat(p[4]) * atomUnitScale,
          z: parseFortranFloat(p[5]) * atomUnitScale,
        });
      }
    } else if (section === 'GTO') {
      const head = trimmed.split(/\s+/);
      if (/^\d+$/.test(head[0])) {
        const atomIdx = Number.parseInt(head[0], 10) - 1;
        i++;
        while (i < lines.length) {
          const sl = lines[i].trim();
          if (!sl) break;
          if (sl.startsWith('[')) {
            i--;
            break;
          }
          const sp = sl.split(/\s+/);
          const lChar = sp[0].toLowerCase();
          const nPrim = Number.parseInt(sp[1], 10);
          if (!Number.isFinite(nPrim)) break;
          const primitives: GaussianPrimitive[] = [];
          for (let k = 0; k < nPrim && i + 1 < lines.length; k++) {
            i++;
            const pp = lines[i].trim().split(/\s+/);
            primitives.push({
              exponent: parseFortranFloat(pp[0]),
              coefficient: parseFortranFloat(pp[1]),
            });
          }
          const lMap: Record<string, 0 | 1 | 2 | 3> = { s: 0, p: 1, d: 2, f: 3 };
          if (lChar in lMap) {
            const l = lMap[lChar];
            shells.push({
              atomIndex: atomIdx,
              angularMomentum: l,
              isSpherical: l === 2 ? isSphericalD : l === 3 ? isSphericalF : true,
              ordering: 'molden',
              primitives,
            });
          }
          i++;
        }
      }
    } else if (section === 'MO') {
      // Parse individual MO record
      let sym: string | undefined;
      let ene = 0;
      let spin: SpinType = 'alpha';
      let occ = 0;
      const coeffPairs: [number, number][] = [];

      while (i < lines.length) {
        const ml = lines[i].trim();
        if (!ml) {
          i++;
          continue;
        }
        if (ml.startsWith('[')) {
          i--;
          break;
        }
        if (/^(Sym|Ene|Spin|Occup)\s*=/i.test(ml)) {
          if (coeffPairs.length > 0) {
            i--;
            break;
          }
          const [k, v] = ml.split('=').map((s) => s.trim());
          const kl = k.toLowerCase();
          if (kl === 'sym') sym = v;
          else if (kl === 'ene') ene = parseFortranFloat(v);
          else if (kl === 'spin') {
            if (v.toLowerCase().startsWith('b')) {
              spin = 'beta';
              isUnrestricted = true;
            }
          } else if (kl === 'occup') occ = parseFortranFloat(v);
        } else {
          const cp = ml.split(/\s+/);
          if (cp.length >= 2 && /^\d+$/.test(cp[0])) {
            coeffPairs.push([Number.parseInt(cp[0], 10) - 1, parseFortranFloat(cp[1])]);
          }
        }
        i++;
      }

      if (coeffPairs.length > 0) {
        const maxIdx = coeffPairs.reduce((m, [idx]) => Math.max(m, idx), 0);
        const vec = new Float32Array(maxIdx + 1);
        for (const [idx, val] of coeffPairs) {
          if (idx >= 0) vec[idx] = val;
        }
        const spinCount = orbitals.filter((o) => o.spin === spin).length;
        orbitals.push({
          index: spinCount,
          spin,
          occupancy: occ,
          energyEh: ene,
          energyEv: ene * HARTREE_TO_EV,
          symmetry: sym,
          coefficients: vec,
        });
      }
    }
  }

  if (atoms.length === 0) {
    throw new Error('В файле Molden не найдена секция [Atoms].');
  }

  const totalFunctions = shells.reduce(
    (sum, s) => sum + shellFunctionCount(s.angularMomentum, s.isSpherical),
    0
  );

  return {
    id: makeId('molden'),
    name: fileName.replace(/\.(molden\.input|molden|mkl)$/i, ''),
    formula: computeHillFormula(atoms),
    sourceFile: fileName,
    sourceFormat: 'molden',
    charge: 0,
    multiplicity: 1,
    isUnrestricted,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps: [{ step: 1, energyEh: null, atoms }],
    orbitals,
    basisSet: shells.length > 0 ? { shells, totalFunctions } : undefined,
    warnings: [],
  };
}

/**
 * Parses Gaussian Volumetric .cube files (e.g. generated by `orca_plot`).
 */
export function parseCube(text: string, fileName: string): MoleculeDataset {
  const lines = text.split(/\r?\n/);
  if (lines.length < 7) {
    throw new Error('Файл .cube слишком короткий или повреждён.');
  }

  const comment1 = lines[0].trim();
  const originTokens = lines[2].trim().split(/\s+/);
  const rawNatoms = Number.parseInt(originTokens[0], 10);
  const hasMoHeader = rawNatoms < 0;
  const nAtoms = Math.abs(rawNatoms);

  const ax = lines[3].trim().split(/\s+/);
  const ay = lines[4].trim().split(/\s+/);
  const az = lines[5].trim().split(/\s+/);

  const rawNx = Number.parseInt(ax[0], 10);
  const rawNy = Number.parseInt(ay[0], 10);
  const rawNz = Number.parseInt(az[0], 10);
  const nx = Math.abs(rawNx);
  const ny = Math.abs(rawNy);
  const nz = Math.abs(rawNz);

  // Positive N means Bohr (a.u.), negative means Angstrom
  const scaleX = rawNx > 0 ? BOHR_TO_ANGSTROM : 1.0;
  const scaleY = rawNy > 0 ? BOHR_TO_ANGSTROM : 1.0;
  const scaleZ = rawNz > 0 ? BOHR_TO_ANGSTROM : 1.0;

  const origin: [number, number, number] = [
    parseFortranFloat(originTokens[1]) * scaleX,
    parseFortranFloat(originTokens[2]) * scaleY,
    parseFortranFloat(originTokens[3]) * scaleZ,
  ];
  const stepX: [number, number, number] = [
    parseFortranFloat(ax[1]) * scaleX,
    parseFortranFloat(ax[2]) * scaleX,
    parseFortranFloat(ax[3]) * scaleX,
  ];
  const stepY: [number, number, number] = [
    parseFortranFloat(ay[1]) * scaleY,
    parseFortranFloat(ay[2]) * scaleY,
    parseFortranFloat(ay[3]) * scaleY,
  ];
  const stepZ: [number, number, number] = [
    parseFortranFloat(az[1]) * scaleZ,
    parseFortranFloat(az[2]) * scaleZ,
    parseFortranFloat(az[3]) * scaleZ,
  ];

  const atoms: Atom[] = [];
  for (let i = 0; i < nAtoms; i++) {
    const p = lines[6 + i].trim().split(/\s+/);
    const z = Number.parseInt(p[0], 10);
    const el = getElementByZ(z);
    atoms.push({
      index: i,
      symbol: el.symbol,
      atomicNumber: z,
      x: parseFortranFloat(p[2]) * BOHR_TO_ANGSTROM,
      y: parseFortranFloat(p[3]) * BOHR_TO_ANGSTROM,
      z: parseFortranFloat(p[4]) * BOHR_TO_ANGSTROM,
    });
  }

  let dataLineStart = 6 + nAtoms;
  let moLabel = fileName.replace(/\.(cube|cub)$/i, '');
  if (hasMoHeader && lines[dataLineStart]) {
    const mh = lines[dataLineStart].trim().split(/\s+/);
    if (mh.length >= 2) moLabel = `MO ${mh[1]}`;
    dataLineStart++;
  }

  const total = nx * ny * nz;
  const values = new Float32Array(total);
  let cursor = 0;
  let min = Infinity;
  let max = -Infinity;

  for (let i = dataLineStart; i < lines.length && cursor < total; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    const nums = l.split(/\s+/);
    for (let k = 0; k < nums.length && cursor < total; k++) {
      const v = parseFortranFloat(nums[k]);
      values[cursor++] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }

  const cubeGrid: VolumetricGrid = {
    nx,
    ny,
    nz,
    origin,
    stepX,
    stepY,
    stepZ,
    values,
    min: Number.isFinite(min) ? min : -0.1,
    max: Number.isFinite(max) ? max : 0.1,
  };

  return {
    id: makeId('cube'),
    name: comment1 && comment1.length < 48 ? comment1 : fileName.replace(/\.(cube|cub)$/i, ''),
    formula: computeHillFormula(atoms),
    sourceFile: fileName,
    sourceFormat: 'cube',
    charge: 0,
    multiplicity: 1,
    isUnrestricted: false,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps: [{ step: 1, energyEh: null, atoms }],
    orbitals: [
      {
        index: 0,
        spin: 'alpha',
        occupancy: 2,
        energyEh: 0,
        energyEv: 0,
        label: moLabel,
        cubeGrid,
      },
    ],
    warnings: [],
  };
}

/**
 * Parses standard single- or multi-frame XYZ coordinate files.
 */
export function parseXyz(text: string, fileName: string): MoleculeDataset {
  const lines = text.split(/\r?\n/);
  const frames: OptimizationStep[] = [];
  let i = 0;
  while (i < lines.length) {
    const t = lines[i].trim();
    if (!t) {
      i++;
      continue;
    }
    const n = Number.parseInt(t, 10);
    if (!Number.isFinite(n) || n <= 0) break;
    const comment = lines[i + 1] ?? '';
    const eMatch = comment.match(/(-?\d+\.\d{4,})/);
    const energyEh = eMatch ? Number.parseFloat(eMatch[1]) : null;
    const atoms: Atom[] = [];
    for (let k = 0; k < n && i + 2 + k < lines.length; k++) {
      const p = lines[i + 2 + k].trim().split(/\s+/);
      if (p.length >= 4) {
        const el = getElementBySymbol(p[0]);
        atoms.push({
          index: k,
          symbol: el.symbol,
          atomicNumber: el.z,
          x: parseFortranFloat(p[1]),
          y: parseFortranFloat(p[2]),
          z: parseFortranFloat(p[3]),
        });
      }
    }
    if (atoms.length > 0) {
      frames.push({ step: frames.length + 1, energyEh, atoms });
    }
    i += 2 + n;
  }

  if (frames.length === 0) {
    throw new Error('Не удалось прочитать координаты из файла .xyz.');
  }
  const finalAtoms = frames[frames.length - 1].atoms;
  return {
    id: makeId('xyz'),
    name: fileName.replace(/\.xyz$/i, ''),
    formula: computeHillFormula(finalAtoms),
    sourceFile: fileName,
    sourceFormat: 'xyz',
    charge: 0,
    multiplicity: 1,
    isUnrestricted: false,
    atoms: finalAtoms,
    bonds: inferBonds(finalAtoms),
    optimizationSteps: frames,
    orbitals: [],
    warnings: [],
  };
}

/**
 * Inspects a binary ORCA .gbw file header to extract metadata hints and
 * provide exact conversion commands (`orca_2json`, `orca_2mkl`, `orca_plot`).
 */
export function inspectGbwBinary(buffer: ArrayBuffer, fileName: string): GbwInspectionInfo {
  const bytes = new Uint8Array(buffer);
  const headerSlice = bytes.slice(0, 16);
  const headerMagicHex = Array.from(headerSlice)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  // Scan up to first 64 KB for printable ASCII strings (e.g. basis/method hints)
  const scanLen = Math.min(bytes.length, 65536);
  let run = '';
  const hints = new Set<string>();
  for (let i = 0; i < scanLen; i++) {
    const c = bytes[i];
    if (c >= 32 && c <= 126) {
      run += String.fromCharCode(c);
    } else {
      if (run.length >= 4 && run.length <= 64) {
        if (/orca|def2|b3lyp|pbe|r2scan|wb97|cc-pv|6-31|sto-3g|rhf|uhf|uks|rks|tpSS/i.test(run)) {
          hints.add(run.trim());
        }
      }
      run = '';
    }
  }

  const baseName = fileName.replace(/\.gbw$/i, '');
  return {
    fileName,
    fileSizeBytes: bytes.length,
    headerMagicHex,
    detectedHints: Array.from(hints).slice(0, 8),
    baseName,
  };
}

/**
 * Parses ORCA .hess Hessian files ($atoms, $vibrational_frequencies, $normal_modes, $ir_spectrum).
 */
export function parseOrcaHess(text: string, fileName: string): MoleculeDataset {
  const lines = text.split(/\r?\n/);
  const atoms: Atom[] = [];
  const modeMap = new Map<number, VibrationalMode>();

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t === '$atoms') {
      const n = Number.parseInt(lines[i + 1]?.trim() ?? '0', 10);
      for (let k = 0; k < n && i + 2 + k < lines.length; k++) {
        const p = lines[i + 2 + k].trim().split(/\s+/);
        if (p.length >= 5) {
          const el = getElementBySymbol(p[0]);
          atoms.push({
            index: k,
            symbol: el.symbol,
            atomicNumber: el.z,
            x: parseFortranFloat(p[2]) * BOHR_TO_ANGSTROM,
            y: parseFortranFloat(p[3]) * BOHR_TO_ANGSTROM,
            z: parseFortranFloat(p[4]) * BOHR_TO_ANGSTROM,
          });
        }
      }
    } else if (t === '$vibrational_frequencies') {
      const n = Number.parseInt(lines[i + 1]?.trim() ?? '0', 10);
      for (let k = 0; k < n && i + 2 + k < lines.length; k++) {
        const p = lines[i + 2 + k].trim().split(/\s+/);
        if (p.length >= 2) {
          const idx = Number.parseInt(p[0], 10);
          const freq = parseFortranFloat(p[1]);
          modeMap.set(idx, {
            mode: idx,
            freqCm1: freq,
            isImaginary: freq < -0.01,
            isZeroMode: Math.abs(freq) < 0.01,
            eps: 0,
            intensityKmMol: 0,
            tSquared: 0,
          });
        }
      }
    } else if (t === '$ir_spectrum') {
      const n = Number.parseInt(lines[i + 1]?.trim() ?? '0', 10);
      for (let k = 0; k < n && i + 2 + k < lines.length; k++) {
        const p = lines[i + 2 + k].trim().split(/\s+/);
        const existing = modeMap.get(k);
        if (existing && p.length >= 4) {
          // ORCA .hess $ir_spectrum: freq  eps  Int  T^2  TX  TY  TZ  (or freq Int ...)
          if (p.length >= 6) {
            existing.eps = parseFortranFloat(p[1]);
            existing.intensityKmMol = parseFortranFloat(p[2]);
            existing.tSquared = parseFortranFloat(p[3]);
          } else {
            existing.intensityKmMol = parseFortranFloat(p[1]);
          }
        }
      }
    }
  }

  if (atoms.length === 0) {
    throw new Error('В файле .hess не найдена секция $atoms.');
  }

  const normalModeVecs = parseOrcaNormalModesFromOut(lines, atoms.length);
  for (const [modeIdx, disp] of normalModeVecs.entries()) {
    const existing = modeMap.get(modeIdx);
    if (existing) {
      existing.displacements = disp;
    }
  }

  const frequencies = Array.from(modeMap.values()).sort((a, b) => a.mode - b.mode);

  return {
    id: makeId('orca-hess'),
    name: fileName.replace(/\.hess$/i, ''),
    formula: computeHillFormula(atoms),
    sourceFile: fileName,
    sourceFormat: 'orca-out',
    orcaVersion: 'ORCA .hess',
    charge: 0,
    multiplicity: 1,
    isUnrestricted: false,
    atoms,
    bonds: inferBonds(atoms),
    optimizationSteps: [{ step: 1, energyEh: null, atoms }],
    orbitals: [],
    hasHessian: frequencies.length > 0,
    freqMethod: 'freq',
    frequencies: frequencies.length > 0 ? frequencies : undefined,
    warnings: [],
  };
}

/**
 * Smartly merges a newly loaded dataset (e.g., .cube / .molden / .json / .hess) into
 * an existing .out dataset when atom counts match, preserving dipole & opt trajectory.
 */
export function mergeDatasetsIfCompatible(
  current: MoleculeDataset | null,
  incoming: MoleculeDataset
): { dataset: MoleculeDataset; merged: boolean } {
  if (!current) return { dataset: incoming, merged: false };
  if (current.atoms.length !== incoming.atoms.length) {
    return { dataset: incoming, merged: false };
  }

  // Case 1: Existing ORCA .out + incoming .cube -> append cube orbital
  if (incoming.sourceFormat === 'cube' && current.sourceFormat === 'orca-out') {
    const newMo = incoming.orbitals[0];
    if (!newMo) return { dataset: incoming, merged: false };
    const nextIdx = current.orbitals.length;
    const appended: MolecularOrbital = {
      ...newMo,
      index: nextIdx,
      label: newMo.label || incoming.sourceFile,
    };
    return {
      merged: true,
      dataset: {
        ...current,
        orbitals: [...current.orbitals, appended],
        warnings: current.warnings.filter((w) => !w.includes('!PrintBasis')),
      },
    };
  }

  // Case 2: Existing ORCA .out + incoming .json / .molden -> enrich with basis & MO coefficients
  if (
    (incoming.sourceFormat === 'orca-json' || incoming.sourceFormat === 'molden') &&
    current.sourceFormat === 'orca-out' &&
    incoming.basisSet
  ) {
    return {
      merged: true,
      dataset: {
        ...current,
        sourceFile: `${current.sourceFile} + ${incoming.sourceFile}`,
        basisSet: incoming.basisSet,
        orbitals: incoming.orbitals.length > 0 ? incoming.orbitals : current.orbitals,
        warnings: [],
      },
    };
  }

  // Case 3: Incoming .hess -> attach/enrich frequencies & normal mode displacements on existing molecule
  if (
    incoming.sourceFile.toLowerCase().endsWith('.hess') &&
    incoming.frequencies &&
    incoming.frequencies.length > 0
  ) {
    const mergedFreqs = incoming.frequencies.map((m) => {
      const prev = current.frequencies?.find((pm) => pm.mode === m.mode);
      return prev
        ? {
            ...prev,
            displacements: m.displacements ?? prev.displacements,
            eps: m.eps || prev.eps,
            intensityKmMol: m.intensityKmMol || prev.intensityKmMol,
            tSquared: m.tSquared || prev.tSquared,
          }
        : m;
    });
    return {
      merged: true,
      dataset: {
        ...current,
        sourceFile: `${current.sourceFile} + ${incoming.sourceFile}`,
        hasHessian: true,
        freqMethod: current.freqMethod ?? 'freq',
        frequencies: mergedFreqs,
      },
    };
  }

  return { dataset: incoming, merged: false };
}
