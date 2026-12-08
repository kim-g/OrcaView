import * as THREE from 'three';
import { VolumetricGrid } from '../types/quantum';

/**
 * Kuhn decomposition of a unit cube into 6 watertight tetrahedra
 * sharing the main diagonal (0 -> 7).
 * Cube corner indices:
 *   0: (0,0,0), 1: (1,0,0), 2: (1,1,0), 3: (0,1,0)
 *   4: (0,0,1), 5: (1,0,1), 6: (1,1,1), 7: (0,1,1)
 */
const TETRAHEDRA: readonly [number, number, number, number][] = [
  [0, 5, 1, 6],
  [0, 1, 2, 6],
  [0, 2, 3, 6],
  [0, 3, 7, 6],
  [0, 7, 4, 6],
  [0, 4, 5, 6],
];

const CORNER_OFFSETS: readonly [number, number, number][] = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];

export interface OrbitalLobe {
  geometry: THREE.BufferGeometry;
  center: [number, number, number];
}

export interface IsosurfacePair {
  posLobes: OrbitalLobe[];
  negLobes: OrbitalLobe[];
  triangleCount: number;
  extractMs: number;
}

/**
 * Splits a triangle soup into connected-component lobes centered around each
 * lobe's 3D bounding-box centroid so Three.js can sort transparent lobes
 * back-to-front relative to the active camera on every frame.
 */
export function splitGeometryIntoLobes(
  positions: number[],
  normals: number[],
  maxLobes = 64
): OrbitalLobe[] {
  const triCount = Math.floor(positions.length / 9);
  if (triCount === 0) return [];

  const parent = new Int32Array(triCount);
  const rank = new Uint8Array(triCount);
  for (let i = 0; i < triCount; i++) parent[i] = i;

  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let cur = x;
    while (parent[cur] !== root) {
      const next = parent[cur];
      parent[cur] = root;
      cur = next;
    }
    return root;
  };

  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    if (rank[ra] < rank[rb]) {
      parent[ra] = rb;
    } else if (rank[ra] > rank[rb]) {
      parent[rb] = ra;
    } else {
      parent[rb] = ra;
      rank[ra]++;
    }
  };

  const vertOwner = new Map<string, number>();
  for (let t = 0; t < triCount; t++) {
    const base = t * 9;
    for (let v = 0; v < 3; v++) {
      const o = base + v * 3;
      const key = `${Math.round(positions[o] * 1000)},${Math.round(positions[o + 1] * 1000)},${Math.round(positions[o + 2] * 1000)}`;
      const owner = vertOwner.get(key);
      if (owner === undefined) {
        vertOwner.set(key, t);
      } else {
        union(owner, t);
      }
    }
  }

  const rootToBucket = new Map<number, number>();
  const bucketCounts: number[] = [];
  const triBucket = new Int32Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const r = find(t);
    let b = rootToBucket.get(r);
    if (b === undefined) {
      b = bucketCounts.length;
      rootToBucket.set(r, b);
      bucketCounts.push(0);
    }
    triBucket[t] = b;
    bucketCounts[b]++;
  }

  const numBuckets = bucketCounts.length;
  const order = Array.from({ length: numBuckets }, (_, i) => i);
  order.sort((a, b) => bucketCounts[b] - bucketCounts[a]);

  const finalCount = Math.min(numBuckets, Math.max(1, maxLobes));
  const remap = new Int32Array(numBuckets);
  const finalCounts = new Int32Array(finalCount);
  for (let i = 0; i < numBuckets; i++) {
    const target = i < finalCount ? i : finalCount - 1;
    remap[order[i]] = target;
    finalCounts[target] += bucketCounts[order[i]];
  }

  const posArrays: Float32Array[] = new Array(finalCount);
  const normArrays: Float32Array[] = new Array(finalCount);
  const cursors = new Int32Array(finalCount);
  const minX = new Float64Array(finalCount).fill(Infinity);
  const minY = new Float64Array(finalCount).fill(Infinity);
  const minZ = new Float64Array(finalCount).fill(Infinity);
  const maxX = new Float64Array(finalCount).fill(-Infinity);
  const maxY = new Float64Array(finalCount).fill(-Infinity);
  const maxZ = new Float64Array(finalCount).fill(-Infinity);

  for (let i = 0; i < finalCount; i++) {
    posArrays[i] = new Float32Array(finalCounts[i] * 9);
    normArrays[i] = new Float32Array(finalCounts[i] * 9);
  }

  for (let t = 0; t < triCount; t++) {
    const dst = remap[triBucket[t]];
    const srcBase = t * 9;
    const dstBase = cursors[dst];
    const pArr = posArrays[dst];
    const nArr = normArrays[dst];
    for (let v = 0; v < 3; v++) {
      const s = srcBase + v * 3;
      const d = dstBase + v * 3;
      const x = positions[s];
      const y = positions[s + 1];
      const z = positions[s + 2];
      pArr[d] = x;
      pArr[d + 1] = y;
      pArr[d + 2] = z;
      nArr[d] = normals[s];
      nArr[d + 1] = normals[s + 1];
      nArr[d + 2] = normals[s + 2];
      if (x < minX[dst]) minX[dst] = x;
      if (x > maxX[dst]) maxX[dst] = x;
      if (y < minY[dst]) minY[dst] = y;
      if (y > maxY[dst]) maxY[dst] = y;
      if (z < minZ[dst]) minZ[dst] = z;
      if (z > maxZ[dst]) maxZ[dst] = z;
    }
    cursors[dst] = dstBase + 9;
  }

  const lobes: OrbitalLobe[] = new Array(finalCount);
  for (let i = 0; i < finalCount; i++) {
    const cx = (minX[i] + maxX[i]) * 0.5;
    const cy = (minY[i] + maxY[i]) * 0.5;
    const cz = (minZ[i] + maxZ[i]) * 0.5;
    const pArr = posArrays[i];
    for (let k = 0; k < pArr.length; k += 3) {
      pArr[k] -= cx;
      pArr[k + 1] -= cy;
      pArr[k + 2] -= cz;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normArrays[i], 3));
    geometry.computeBoundingSphere();
    lobes[i] = { geometry, center: [cx, cy, cz] };
  }

  return lobes;
}

/**
 * Extracts watertight, smooth-shaded positive (+iso) and negative (-iso)
 * orbital isosurfaces in a single pass using Marching Tetrahedra with
 * exact trilinear central-difference gradient normals.
 */
export function extractOrbitalIsosurfaces(
  grid: VolumetricGrid,
  isovalue: number
): IsosurfacePair {
  const t0 = performance.now();
  const iso = Math.max(1e-5, Math.abs(isovalue));
  const { nx, ny, nz, origin, stepX, stepY, stepZ, values } = grid;
  const nyz = ny * nz;

  const posPositions: number[] = [];
  const posNormals: number[] = [];
  const negPositions: number[] = [];
  const negNormals: number[] = [];

  const ox = origin[0], oy = origin[1], oz = origin[2];
  const sx0 = stepX[0], sx1 = stepX[1], sx2 = stepX[2];
  const sy0 = stepY[0], sy1 = stepY[1], sy2 = stepY[2];
  const sz0 = stepZ[0], sz1 = stepZ[1], sz2 = stepZ[2];

  // Reusable per-voxel arrays to avoid GC churn
  const cv = new Float32Array(8);
  const cx = new Float32Array(8);
  const cy = new Float32Array(8);
  const cz = new Float32Array(8);
  const cgx = new Float32Array(8);
  const cgy = new Float32Array(8);
  const cgz = new Float32Array(8);

  const gradAt = (ix: number, iy: number, iz: number, outIdx: number) => {
    const xm = ix > 0 ? ix - 1 : 0;
    const xp = ix < nx - 1 ? ix + 1 : nx - 1;
    const ym = iy > 0 ? iy - 1 : 0;
    const yp = iy < ny - 1 ? iy + 1 : ny - 1;
    const zm = iz > 0 ? iz - 1 : 0;
    const zp = iz < nz - 1 ? iz + 1 : nz - 1;
    const gx = (values[xp * nyz + iy * nz + iz] - values[xm * nyz + iy * nz + iz]) / Math.max(1, xp - xm);
    const gy = (values[ix * nyz + yp * nz + iz] - values[ix * nyz + ym * nz + iz]) / Math.max(1, yp - ym);
    const gz = (values[ix * nyz + iy * nz + zp] - values[ix * nyz + iy * nz + zm]) / Math.max(1, zp - zm);
    cgx[outIdx] = gx;
    cgy[outIdx] = gy;
    cgz[outIdx] = gz;
  };

  const emitTri = (
    pOut: number[],
    nOut: number[],
    signFlip: number,
    ax: number, ay: number, az: number, anx: number, any: number, anz: number,
    bx: number, by: number, bz: number, bnx: number, bny: number, bnz: number,
    px: number, py: number, pz: number, pnx: number, pny: number, pnz: number
  ) => {
    // Outward normal: for +iso, outward points toward decreasing psi (-grad); for -iso, (+grad)
    const naX = anx * signFlip, naY = any * signFlip, naZ = anz * signFlip;
    const nbX = bnx * signFlip, nbY = bny * signFlip, nbZ = bnz * signFlip;
    const npX = pnx * signFlip, npY = pny * signFlip, npZ = pnz * signFlip;

    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = px - ax, e2y = py - ay, e2z = pz - az;
    const fX = e1y * e2z - e1z * e2y;
    const fY = e1z * e2x - e1x * e2z;
    const fZ = e1x * e2y - e1y * e2x;

    const avgNX = naX + nbX + npX;
    const avgNY = naY + nbY + npY;
    const avgNZ = naZ + nbZ + npZ;

    const norm = (x: number, y: number, z: number): [number, number, number] => {
      const len = Math.hypot(x, y, z);
      if (len < 1e-12) return [0, 1, 0];
      return [x / len, y / len, z / len];
    };

    const [u0, u1, u2] = norm(naX, naY, naZ);
    const [v0, v1, v2] = norm(nbX, nbY, nbZ);
    const [w0, w1, w2] = norm(npX, npY, npZ);

    if (fX * avgNX + fY * avgNY + fZ * avgNZ >= 0) {
      pOut.push(ax, ay, az, bx, by, bz, px, py, pz);
      nOut.push(u0, u1, u2, v0, v1, v2, w0, w1, w2);
    } else {
      pOut.push(ax, ay, az, px, py, pz, bx, by, bz);
      nOut.push(u0, u1, u2, w0, w1, w2, v0, v1, v2);
    }
  };

  const ixBuf = new Float32Array(4);
  const iyBuf = new Float32Array(4);
  const izBuf = new Float32Array(4);
  const inxBuf = new Float32Array(4);
  const inyBuf = new Float32Array(4);
  const inzBuf = new Float32Array(4);

  const interpEdge = (slot: number, i0: number, i1: number, level: number) => {
    const v0 = cv[i0];
    const v1 = cv[i1];
    const denom = v1 - v0;
    const t = Math.abs(denom) < 1e-12 ? 0.5 : (level - v0) / denom;
    ixBuf[slot] = cx[i0] + t * (cx[i1] - cx[i0]);
    iyBuf[slot] = cy[i0] + t * (cy[i1] - cy[i0]);
    izBuf[slot] = cz[i0] + t * (cz[i1] - cz[i0]);
    inxBuf[slot] = cgx[i0] + t * (cgx[i1] - cgx[i0]);
    inyBuf[slot] = cgy[i0] + t * (cgy[i1] - cgy[i0]);
    inzBuf[slot] = cgz[i0] + t * (cgz[i1] - cgz[i0]);
  };

  const insideIdx = [0, 0, 0, 0];
  const outsideIdx = [0, 0, 0, 0];

  const polygonizeTet = (
    a: number, b: number, c: number, d: number,
    level: number,
    signFlip: number,
    pOut: number[],
    nOut: number[]
  ) => {
    let nIn = 0;
    let nOutC = 0;
    if (cv[a] >= level) insideIdx[nIn++] = a; else outsideIdx[nOutC++] = a;
    if (cv[b] >= level) insideIdx[nIn++] = b; else outsideIdx[nOutC++] = b;
    if (cv[c] >= level) insideIdx[nIn++] = c; else outsideIdx[nOutC++] = c;
    if (cv[d] >= level) insideIdx[nIn++] = d; else outsideIdx[nOutC++] = d;

    if (nIn === 0 || nIn === 4) return;

    if (nIn === 1) {
      const i0 = insideIdx[0];
      interpEdge(0, i0, outsideIdx[0], level);
      interpEdge(1, i0, outsideIdx[1], level);
      interpEdge(2, i0, outsideIdx[2], level);
      emitTri(
        pOut, nOut, signFlip,
        ixBuf[0], iyBuf[0], izBuf[0], inxBuf[0], inyBuf[0], inzBuf[0],
        ixBuf[1], iyBuf[1], izBuf[1], inxBuf[1], inyBuf[1], inzBuf[1],
        ixBuf[2], iyBuf[2], izBuf[2], inxBuf[2], inyBuf[2], inzBuf[2]
      );
    } else if (nIn === 3) {
      const o0 = outsideIdx[0];
      interpEdge(0, insideIdx[0], o0, level);
      interpEdge(1, insideIdx[1], o0, level);
      interpEdge(2, insideIdx[2], o0, level);
      emitTri(
        pOut, nOut, signFlip,
        ixBuf[0], iyBuf[0], izBuf[0], inxBuf[0], inyBuf[0], inzBuf[0],
        ixBuf[1], iyBuf[1], izBuf[1], inxBuf[1], inyBuf[1], inzBuf[1],
        ixBuf[2], iyBuf[2], izBuf[2], inxBuf[2], inyBuf[2], inzBuf[2]
      );
    } else {
      // nIn === 2, nOut === 2 -> quad split into 2 triangles
      const i0 = insideIdx[0], i1 = insideIdx[1];
      const o0 = outsideIdx[0], o1 = outsideIdx[1];
      interpEdge(0, i0, o0, level);
      interpEdge(1, i0, o1, level);
      interpEdge(2, i1, o1, level);
      interpEdge(3, i1, o0, level);
      emitTri(
        pOut, nOut, signFlip,
        ixBuf[0], iyBuf[0], izBuf[0], inxBuf[0], inyBuf[0], inzBuf[0],
        ixBuf[1], iyBuf[1], izBuf[1], inxBuf[1], inyBuf[1], inzBuf[1],
        ixBuf[2], iyBuf[2], izBuf[2], inxBuf[2], inyBuf[2], inzBuf[2]
      );
      emitTri(
        pOut, nOut, signFlip,
        ixBuf[0], iyBuf[0], izBuf[0], inxBuf[0], inyBuf[0], inzBuf[0],
        ixBuf[2], iyBuf[2], izBuf[2], inxBuf[2], inyBuf[2], inzBuf[2],
        ixBuf[3], iyBuf[3], izBuf[3], inxBuf[3], inyBuf[3], inzBuf[3]
      );
    }
  };

  const canHavePos = grid.max >= iso;
  const canHaveNeg = grid.min <= -iso;

  for (let ix = 0; ix < nx - 1; ix++) {
    const x0 = ix * nyz;
    const x1 = (ix + 1) * nyz;
    for (let iy = 0; iy < ny - 1; iy++) {
      const y0 = iy * nz;
      const y1 = (iy + 1) * nz;
      for (let iz = 0; iz < nz - 1; iz++) {
        const v0 = values[x0 + y0 + iz];
        const v1 = values[x1 + y0 + iz];
        const v2 = values[x1 + y1 + iz];
        const v3 = values[x0 + y1 + iz];
        const v4 = values[x0 + y0 + iz + 1];
        const v5 = values[x1 + y0 + iz + 1];
        const v6 = values[x1 + y1 + iz + 1];
        const v7 = values[x0 + y1 + iz + 1];

        let vmin = v0, vmax = v0;
        if (v1 < vmin) vmin = v1; else if (v1 > vmax) vmax = v1;
        if (v2 < vmin) vmin = v2; else if (v2 > vmax) vmax = v2;
        if (v3 < vmin) vmin = v3; else if (v3 > vmax) vmax = v3;
        if (v4 < vmin) vmin = v4; else if (v4 > vmax) vmax = v4;
        if (v5 < vmin) vmin = v5; else if (v5 > vmax) vmax = v5;
        if (v6 < vmin) vmin = v6; else if (v6 > vmax) vmax = v6;
        if (v7 < vmin) vmin = v7; else if (v7 > vmax) vmax = v7;

        const hitPos = canHavePos && vmin < iso && vmax >= iso;
        const hitNeg = canHaveNeg && vmin <= -iso && vmax > -iso;
        if (!hitPos && !hitNeg) continue;

        cv[0] = v0; cv[1] = v1; cv[2] = v2; cv[3] = v3;
        cv[4] = v4; cv[5] = v5; cv[6] = v6; cv[7] = v7;

        for (let k = 0; k < 8; k++) {
          const [dx, dy, dz] = CORNER_OFFSETS[k];
          const gx = ix + dx, gy = iy + dy, gz = iz + dz;
          cx[k] = ox + gx * sx0 + gy * sy0 + gz * sz0;
          cy[k] = oy + gx * sx1 + gy * sy1 + gz * sz1;
          cz[k] = oz + gx * sx2 + gy * sy2 + gz * sz2;
          gradAt(gx, gy, gz, k);
        }

        if (hitPos) {
          for (let t = 0; t < 6; t++) {
            const [a, b, c, d] = TETRAHEDRA[t];
            polygonizeTet(a, b, c, d, iso, -1, posPositions, posNormals);
          }
        }
        if (hitNeg) {
          for (let t = 0; t < 6; t++) {
            const [a, b, c, d] = TETRAHEDRA[t];
            polygonizeTet(a, b, c, d, -iso, 1, negPositions, negNormals);
          }
        }
      }
    }
  }

  const posLobes = splitGeometryIntoLobes(posPositions, posNormals);
  const negLobes = splitGeometryIntoLobes(negPositions, negNormals);

  return {
    posLobes,
    negLobes,
    triangleCount: (posPositions.length + negPositions.length) / 9,
    extractMs: Math.round(performance.now() - t0),
  };
}
