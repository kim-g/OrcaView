import { Atom, BasisSet, VolumetricGrid } from '../types/quantum';
import { buildGridSpec, compileOrbitalShells, evaluateGtoSlice } from './gtoEval';
import type { GtoWorkerRequest, GtoWorkerResponse } from './gtoWorker';

/**
 * High-performance Web Worker pool + LRU cache for multi-threaded
 * 3D molecular orbital wavefunction evaluation across all CPU cores.
 */
class OrbitalComputeEngine {
  private workers: Worker[] = [];
  private cache = new Map<string, VolumetricGrid>();
  private maxCacheEntries = 12;
  private nextJobId = 1;
  private activeJobId = 0;

  setCacheLimit(limit: number) {
    this.maxCacheEntries = Math.max(1, limit);
    this.trimCache();
  }

  clearCache() {
    this.cache.clear();
  }

  evictCacheByPrefix(prefix: string) {
    for (const key of Array.from(this.cache.keys())) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  getCacheSize(): number {
    return this.cache.size;
  }

  private trimCache() {
    while (this.cache.size > this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      this.cache.delete(oldestKey);
    }
  }

  private ensureWorkers(desiredCount: number): Worker[] {
    const target = Math.max(1, Math.min(desiredCount, 16));
    if (typeof Worker === 'undefined') return [];

    while (this.workers.length < target) {
      try {
        const w = new Worker(new URL('./gtoWorker.ts', import.meta.url), {
          type: 'module',
        });
        this.workers.push(w);
      } catch {
        break;
      }
    }
    while (this.workers.length > target) {
      const w = this.workers.pop();
      w?.terminate();
    }
    return this.workers;
  }

  async computeOrbitalGrid(params: {
    cacheKey: string;
    atoms: Atom[];
    basis: BasisSet;
    moCoeffs: Float32Array;
    resolution: number;
    workerThreads: number;
  }): Promise<VolumetricGrid | null> {
    const { cacheKey, atoms, basis, moCoeffs, resolution, workerThreads } = params;

    // LRU hit check
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached;
    }

    const jobId = this.nextJobId++;
    this.activeJobId = jobId;
    const t0 = performance.now();

    const spec = buildGridSpec(atoms, resolution);
    const shells = compileOrbitalShells(atoms, basis, moCoeffs);
    const totalVoxels = spec.nx * spec.ny * spec.nz;
    const workers = workerThreads > 1 ? this.ensureWorkers(workerThreads) : [];

    // Fallback synchronous evaluation if Web Workers unavailable or single-threaded
    if (workers.length <= 1) {
      const res = evaluateGtoSlice(shells, spec, 0, spec.nx);
      if (this.activeJobId !== jobId) return null;
      const grid: VolumetricGrid = {
        ...spec,
        values: res.values,
        min: res.min,
        max: res.max,
        computeMs: Math.round(performance.now() - t0),
        threadsUsed: 1,
      };
      this.cache.set(cacheKey, grid);
      this.trimCache();
      return grid;
    }

    // Partition X axis evenly across all active workers
    const activeWorkers = Math.min(workers.length, spec.nx);
    const chunk = Math.ceil(spec.nx / activeWorkers);
    const combined = new Float32Array(totalVoxels);

    const promises: Promise<{ min: number; max: number }>[] = [];

    for (let i = 0; i < activeWorkers; i++) {
      const xStart = i * chunk;
      const xEnd = Math.min(spec.nx, xStart + chunk);
      if (xStart >= xEnd) continue;
      const worker = workers[i];

      const p = new Promise<{ min: number; max: number }>((resolve, reject) => {
        const onMsg = (ev: MessageEvent<GtoWorkerResponse>) => {
          if (ev.data.jobId !== jobId) return;
          worker.removeEventListener('message', onMsg);
          worker.removeEventListener('error', onErr);
          const offset = ev.data.xStart * spec.ny * spec.nz;
          combined.set(ev.data.values, offset);
          resolve({ min: ev.data.min, max: ev.data.max });
        };
        const onErr = (err: ErrorEvent) => {
          worker.removeEventListener('message', onMsg);
          worker.removeEventListener('error', onErr);
          reject(err);
        };
        worker.addEventListener('message', onMsg);
        worker.addEventListener('error', onErr);
        const req: GtoWorkerRequest = { jobId, shells, spec, xStart, xEnd };
        worker.postMessage(req);
      });
      promises.push(p);
    }

    const parts = await Promise.all(promises);
    if (this.activeJobId !== jobId) {
      return null; // Superseded by a newer orbital selection
    }

    let min = Infinity;
    let max = -Infinity;
    for (const part of parts) {
      if (part.min < min) min = part.min;
      if (part.max > max) max = part.max;
    }

    const grid: VolumetricGrid = {
      ...spec,
      values: combined,
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) ? max : 0,
      computeMs: Math.round(performance.now() - t0),
      threadsUsed: activeWorkers,
    };

    this.cache.set(cacheKey, grid);
    this.trimCache();
    return grid;
  }

  dispose() {
    for (const w of this.workers) {
      w.terminate();
    }
    this.workers = [];
    this.cache.clear();
  }
}

export const orbitalEngine = new OrbitalComputeEngine();
