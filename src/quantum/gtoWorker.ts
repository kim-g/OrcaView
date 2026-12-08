/// <reference lib="webworker" />
import { CompiledShell, evaluateGtoSlice, GridSpec } from './gtoEval';

export interface GtoWorkerRequest {
  jobId: number;
  shells: CompiledShell[];
  spec: GridSpec;
  xStart: number;
  xEnd: number;
}

export interface GtoWorkerResponse {
  jobId: number;
  xStart: number;
  xEnd: number;
  values: Float32Array;
  min: number;
  max: number;
}

self.onmessage = (event: MessageEvent<GtoWorkerRequest>) => {
  const { jobId, shells, spec, xStart, xEnd } = event.data;
  const { values, min, max } = evaluateGtoSlice(shells, spec, xStart, xEnd);
  const response: GtoWorkerResponse = { jobId, xStart, xEnd, values, min, max };
  self.postMessage(response, [values.buffer]);
};
