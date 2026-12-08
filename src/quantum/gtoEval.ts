import { ANGSTROM_TO_BOHR, Atom, BasisSet } from '../types/quantum';

const PI = Math.PI;
const SQRT3 = Math.sqrt(3);
const SQRT5 = Math.sqrt(5);
const SQRT15 = Math.sqrt(15);

/**
 * Primitive Cartesian Gaussian normalization factor for (l, m, n):
 * N = (2a/pi)^(3/4) * sqrt((4a)^(l+m+n) / ((2l-1)!! (2m-1)!! (2n-1)!!))
 */
function primNormBase(alpha: number, totalL: number): number {
  const pref = Math.pow((2 * alpha) / PI, 0.75);
  if (totalL === 0) return pref;
  return pref * Math.pow(4 * alpha, totalL * 0.5);
}

export interface CompiledShell {
  ax: number; // Atom position in Bohr
  ay: number;
  az: number;
  l: 0 | 1 | 2 | 3;
  isSpherical: boolean;
  ordering: 'orca' | 'molden';
  exps: number[];
  /** Already multiplied by primNormBase(alpha, l) */
  normCoeffs: number[];
  /** MO coefficients for the angular components of this shell */
  moCoeffs: number[];
  /** Precomputed squared radial cutoff in Bohr^2 for fast early-exit */
  r2Max: number;
}

export interface GridSpec {
  nx: number;
  ny: number;
  nz: number;
  origin: [number, number, number]; // Angstrom
  stepX: [number, number, number];  // Angstrom
  stepY: [number, number, number];  // Angstrom
  stepZ: [number, number, number];  // Angstrom
}

/**
 * Computes a padded cubic-ish bounding grid around the molecule (in Angstroms).
 */
export function buildGridSpec(atoms: Atom[], resolution: number, paddingAng = 3.2): GridSpec {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const a of atoms) {
    if (a.x < minX) minX = a.x;
    if (a.y < minY) minY = a.y;
    if (a.z < minZ) minZ = a.z;
    if (a.x > maxX) maxX = a.x;
    if (a.y > maxY) maxY = a.y;
    if (a.z > maxZ) maxZ = a.z;
  }
  minX -= paddingAng;
  minY -= paddingAng;
  minZ -= paddingAng;
  maxX += paddingAng;
  maxY += paddingAng;
  maxZ += paddingAng;

  const spanX = Math.max(maxX - minX, 2.0);
  const spanY = Math.max(maxY - minY, 2.0);
  const spanZ = Math.max(maxZ - minZ, 2.0);
  const maxSpan = Math.max(spanX, spanY, spanZ);
  const h = maxSpan / (resolution - 1);

  const nx = Math.max(20, Math.min(resolution, Math.ceil(spanX / h) + 1));
  const ny = Math.max(20, Math.min(resolution, Math.ceil(spanY / h) + 1));
  const nz = Math.max(20, Math.min(resolution, Math.ceil(spanZ / h) + 1));

  // Center the voxel box tightly around the molecule
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  return {
    nx,
    ny,
    nz,
    origin: [
      cx - ((nx - 1) * h) * 0.5,
      cy - ((ny - 1) * h) * 0.5,
      cz - ((nz - 1) * h) * 0.5,
    ],
    stepX: [h, 0, 0],
    stepY: [0, h, 0],
    stepZ: [0, 0, h],
  };
}

/**
 * Compiles basis shells + MO coefficients into a tight list skipping near-zero shells
 * and precomputing radial cutoff distances for maximum multi-threaded throughput.
 */
export function compileOrbitalShells(
  atoms: Atom[],
  basis: BasisSet,
  moCoeffs: Float32Array
): CompiledShell[] {
  const compiled: CompiledShell[] = [];
  let offset = 0;

  for (const sh of basis.shells) {
    const nFunc =
      sh.angularMomentum === 0
        ? 1
        : sh.angularMomentum === 1
        ? 3
        : sh.angularMomentum === 2
        ? sh.isSpherical
          ? 5
          : 6
        : sh.isSpherical
        ? 7
        : 10;

    const slice: number[] = [];
    let maxMo = 0;
    for (let k = 0; k < nFunc; k++) {
      const c = offset + k < moCoeffs.length ? moCoeffs[offset + k] : 0;
      slice.push(c);
      const ac = Math.abs(c);
      if (ac > maxMo) maxMo = ac;
    }
    offset += nFunc;

    // Skip shell if MO contribution is negligible
    if (maxMo < 1e-5) continue;

    const atom = atoms[sh.atomIndex];
    if (!atom) continue;

    const exps: number[] = [];
    const normCoeffs: number[] = [];
    let minAlpha = Infinity;
    let maxWeight = 0;

    for (const p of sh.primitives) {
      if (p.exponent <= 0 || Math.abs(p.coefficient) < 1e-10) continue;
      const n = basis.alreadyNormalized ? 1.0 : primNormBase(p.exponent, sh.angularMomentum);
      const w = p.coefficient * n;
      exps.push(p.exponent);
      normCoeffs.push(w);
      if (p.exponent < minAlpha) minAlpha = p.exponent;
      const aw = Math.abs(w) * maxMo;
      if (aw > maxWeight) maxWeight = aw;
    }

    if (exps.length === 0) continue;

    // Conservative radial cutoff where amplitude drops below ~1e-5
    const threshold = 1e-5;
    const ratio = Math.max(maxWeight / threshold, 1.0);
    // Extra slack for r^l polynomial factor on p, d, f shells
    const r2Max = (Math.log(ratio) + sh.angularMomentum * 2.5 + 1.5) / minAlpha;

    compiled.push({
      ax: atom.x * ANGSTROM_TO_BOHR,
      ay: atom.y * ANGSTROM_TO_BOHR,
      az: atom.z * ANGSTROM_TO_BOHR,
      l: sh.angularMomentum,
      isSpherical: sh.isSpherical,
      ordering: sh.ordering,
      exps,
      normCoeffs,
      moCoeffs: slice,
      r2Max,
    });
  }

  return compiled;
}

/**
 * Evaluates psi(x, y, z) on an X-slab [xStart, xEnd) of the grid.
 * Returns flat Float32Array indexed as (ix - xStart) * ny * nz + iy * nz + iz.
 */
export function evaluateGtoSlice(
  shells: CompiledShell[],
  spec: GridSpec,
  xStart: number,
  xEnd: number
): { values: Float32Array; min: number; max: number } {
  const { ny, nz, origin, stepX, stepY, stepZ } = spec;
  const countX = Math.max(0, xEnd - xStart);
  const values = new Float32Array(countX * ny * nz);

  const ox = origin[0] * ANGSTROM_TO_BOHR;
  const oy = origin[1] * ANGSTROM_TO_BOHR;
  const oz = origin[2] * ANGSTROM_TO_BOHR;
  const hx = stepX[0] * ANGSTROM_TO_BOHR;
  const hy = stepY[1] * ANGSTROM_TO_BOHR;
  const hz = stepZ[2] * ANGSTROM_TO_BOHR;

  const nShells = shells.length;

  // Shell-outer accumulation maximizes radial cutoff pruning on X and Y!
  for (let s = 0; s < nShells; s++) {
    const sh = shells[s];
    const { ax, ay, az, l, isSpherical, ordering, exps, normCoeffs, moCoeffs, r2Max } = sh;
    const rMax = Math.sqrt(r2Max);
    const nPrim = exps.length;

    const ixMin = Math.max(xStart, Math.floor((ax - rMax - ox) / hx));
    const ixMax = Math.min(xEnd - 1, Math.ceil((ax + rMax - ox) / hx));
    if (ixMin > ixMax) continue;

    const iyMin = Math.max(0, Math.floor((ay - rMax - oy) / hy));
    const iyMax = Math.min(ny - 1, Math.ceil((ay + rMax - oy) / hy));
    if (iyMin > iyMax) continue;

    const izMin = Math.max(0, Math.floor((az - rMax - oz) / hz));
    const izMax = Math.min(nz - 1, Math.ceil((az + rMax - oz) / hz));
    if (izMin > izMax) continue;

    const c0 = moCoeffs[0];
    const c1 = moCoeffs[1] ?? 0;
    const c2 = moCoeffs[2] ?? 0;
    const c3 = moCoeffs[3] ?? 0;
    const c4 = moCoeffs[4] ?? 0;
    const c5 = moCoeffs[5] ?? 0;
    const c6 = moCoeffs[6] ?? 0;
    const c7 = moCoeffs[7] ?? 0;
    const c8 = moCoeffs[8] ?? 0;
    const c9 = moCoeffs[9] ?? 0;

    for (let ix = ixMin; ix <= ixMax; ix++) {
      const dx = ox + ix * hx - ax;
      const dx2 = dx * dx;
      if (dx2 > r2Max) continue;
      const baseX = (ix - xStart) * ny * nz;

      for (let iy = iyMin; iy <= iyMax; iy++) {
        const dy = oy + iy * hy - ay;
        const dxy2 = dx2 + dy * dy;
        if (dxy2 > r2Max) continue;
        const baseXY = baseX + iy * nz;

        for (let iz = izMin; iz <= izMax; iz++) {
          const dz = oz + iz * hz - az;
          const r2 = dxy2 + dz * dz;
          if (r2 > r2Max) continue;

          let radial = 0;
          for (let p = 0; p < nPrim; p++) {
            radial += normCoeffs[p] * Math.exp(-exps[p] * r2);
          }

          let ang = 0;
          if (l === 0) {
            ang = c0;
          } else if (l === 1) {
            if (ordering === 'orca') {
              // ORCA p ordering: pz, px, py
              ang = c0 * dz + c1 * dx + c2 * dy;
            } else {
              // Molden p ordering: px, py, pz
              ang = c0 * dx + c1 * dy + c2 * dz;
            }
          } else if (l === 2) {
            const dz2 = dz * dz;
            if (isSpherical) {
              // 5D pure spherical: d0 (3z^2-r^2), d+1 (xz), d-1 (yz), d+2 (x^2-y^2), d-2 (xy)
              const d0 = 0.5 * (2 * dz2 - dx2 - dy * dy) / SQRT3;
              const d1p = dx * dz;
              const d1m = dy * dz;
              const d2p = 0.5 * (dx2 - dy * dy);
              const d2m = dx * dy;
              ang = c0 * d0 + c1 * d1p + c2 * d1m + c3 * d2p + c4 * d2m;
            } else {
              // 6D Cartesian (Molden): xx, yy, zz, xy, xz, yz
              const invS3 = 1 / SQRT3;
              ang =
                c0 * dx2 * invS3 +
                c1 * (dy * dy) * invS3 +
                c2 * dz2 * invS3 +
                c3 * dx * dy +
                c4 * dx * dz +
                c5 * dy * dz;
            }
          } else if (l === 3) {
            const dy2 = dy * dy;
            const dz2 = dz * dz;
            if (isSpherical) {
              // 7F pure spherical: f0, f+1, f-1, f+2, f-2, f+3, f-3
              const f0 = dz * (2 * dz2 - 3 * dx2 - 3 * dy2) / (2 * SQRT15);
              const f1p = dx * (4 * dz2 - dx2 - dy2) / (2 * Math.sqrt(10));
              const f1m = dy * (4 * dz2 - dx2 - dy2) / (2 * Math.sqrt(10));
              const f2p = dz * (dx2 - dy2) * 0.5;
              const f2m = dx * dy * dz;
              const f3p = dx * (dx2 - 3 * dy2) / (2 * Math.sqrt(6));
              const f3m = dy * (3 * dx2 - dy2) / (2 * Math.sqrt(6));
              ang = c0 * f0 + c1 * f1p + c2 * f1m + c3 * f2p + c4 * f2m + c5 * f3p + c6 * f3m;
            } else {
              // 10F Cartesian (Molden): xxx, yyy, zzz, xyy, xxy, xxz, xzz, yzz, yyz, xyz
              const inv15 = 1 / SQRT15;
              const inv3 = 1 / SQRT3;
              ang =
                c0 * dx * dx2 * inv15 +
                c1 * dy * dy2 * inv15 +
                c2 * dz * dz2 * inv15 +
                c3 * dx * dy2 * inv3 +
                c4 * dx2 * dy * inv3 +
                c5 * dx2 * dz * inv3 +
                c6 * dx * dz2 * inv3 +
                c7 * dy * dz2 * inv3 +
                c8 * dy2 * dz * inv3 +
                c9 * dx * dy * dz;
            }
          }

          values[baseXY + iz] += radial * ang;
        }
      }
    }
  }

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }

  return {
    values,
    min: Number.isFinite(min) ? min : 0,
    max: Number.isFinite(max) ? max : 0,
  };
}
