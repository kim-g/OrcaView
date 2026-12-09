import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  FreeTrackballControls,
  applyScreenOrbitDelta,
  computeScreenBasis,
} from '../utils/freeTrackballControls';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Upload, FileCode2, Atom as AtomIcon } from 'lucide-react';
import {
  Atom,
  AtomicPopulations,
  AtomOverlayMode,
  Bond,
  CameraProjection,
  DipoleConvention,
  DipoleMoment,
  GeometryQuality,
  MoleculeStyle,
  ORBITAL_PALETTES,
  OrbitalRenderMode,
  ScreenshotBackground,
  VibrationalMode,
  VibrationAmplitudeMode,
  VolumetricGrid,
} from '../types/quantum';
import { computeCenterOfMass, getElementBySymbol } from '../quantum/elements';
import { extractOrbitalIsosurfaces } from '../quantum/marchingCubes';
import { computeModeDisplacements } from '../quantum/vibrations';
import { DEMO_CATALOG } from '../quantum/demos';
import { localizeDemoName, useI18n } from '../i18n';

export type CameraPreset = 'iso' | 'x' | 'y' | 'z' | 'reset';

export interface NumberedSnapshotResult {
  base64: string;
  width: number;
  height: number;
}

export interface ViewportHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  /** Shifts molecule visually on screen: +dx = right, +dy = up (in world Å scaled to view) */
  panMolecule: (dx: number, dy: number) => void;
  /** Centers molecule in the viewport preserving current rotation & roll */
  centerMolecule: () => void;
  /** Rotates molecule relative to screen axes: +yawDeg = right, +pitchDeg = up */
  rotateMolecule: (yawDeg: number, pitchDeg: number) => void;
  /** Rotates molecule in screen plane: +deg = clockwise, -deg = counter-clockwise */
  rollMolecule: (deg: number) => void;
  captureScreenshot: (opts: {
    bg: ScreenshotBackground;
    scale: 1 | 2 | 3 | 4;
  }) => Promise<Blob>;
  captureNumberedSnapshot: () => Promise<NumberedSnapshotResult>;
}

interface MoleculeViewportProps {
  atoms: Atom[];
  bonds: Bond[];
  dipole?: DipoleMoment;
  atomicCharges?: AtomicPopulations;
  atomicSpins?: AtomicPopulations;
  atomOverlayMode?: AtomOverlayMode;
  atomOverlayColorMap?: boolean;
  orbitalGrid: VolumetricGrid | null;
  showOrbital: boolean;
  isComputingOrbital: boolean;
  moleculeStyle: MoleculeStyle;
  showAtomLabels: boolean;
  labelFixedSize: boolean;
  labelScale: number;
  showAxes: boolean;
  cameraProjection: CameraProjection;
  geometryQuality: GeometryQuality;
  showDipole: boolean;
  dipoleConvention: DipoleConvention;
  dipoleScale: number;
  orbitalMode: OrbitalRenderMode;
  isovalue: number;
  orbitalOpacity: number;
  paletteId: string;
  measureMode: boolean;
  selectedAtoms: number[];
  onToggleAtomSelect: (atomIndex: number) => void;
  onIsosurfaceStats?: (stats: { triangles: number; extractMs: number } | null) => void;
  onDropFiles: (files: FileList) => void;
  onOpenFilePicker: () => void;
  onLoadDemo: (demoId: string) => void;
  hasDataset: boolean;
  /** Subtle title overlay inside canvas corner when HUD is visible */
  viewportCaption?: string;
  /** Active Hessian vibrational mode animation & static vector arrows */
  vibMode?: VibrationalMode | null;
  vibPlaying?: boolean;
  vibAmplitudeMode?: VibrationAmplitudeMode;
  vibScale?: number;
  vibStaticArrows?: boolean;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _perp = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _pointer = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createTextSprite(
  text: string,
  color = '#0F172A',
  bg = 'rgba(255,255,255,0.92)',
  scale = 0.42
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 36;
  ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
  const metrics = ctx.measureText(text);
  const padX = 18;
  const padY = 10;
  canvas.width = Math.ceil(metrics.width + padX * 2);
  canvas.height = fontSize + padY * 2;

  ctx.fillStyle = bg;
  ctx.strokeStyle = 'rgba(148,163,184,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = `600 ${fontSize}px "IBM Plex Mono", monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / canvas.height;
  sprite.scale.set(scale * aspect, scale, 1);
  sprite.userData = {
    isTextLabel: true,
    baseHeight: scale,
    aspect,
    screenPx: Math.max(16, Math.round(scale * 64)),
  };
  sprite.renderOrder = 20;
  return sprite;
}

const _spriteWorldPos = new THREE.Vector3();

function updateAllLabelScales(
  groups: THREE.Group[],
  cam: THREE.PerspectiveCamera | THREE.OrthographicCamera,
  viewportHeightPx: number,
  fixedSize: boolean,
  labelScale: number
) {
  const safeH = Math.max(viewportHeightPx, 200);
  const isPersp = cam instanceof THREE.PerspectiveCamera;
  const tanHalfFov = isPersp ? Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5)) : 0;
  const orthoVisH = !isPersp ? Math.abs(cam.top - cam.bottom) / Math.max(cam.zoom, 1e-4) : 1;

  for (const grp of groups) {
    if (!grp.visible) continue;
    for (const child of grp.children) {
      if (!(child instanceof THREE.Sprite) || !child.userData?.isTextLabel) continue;
      const { baseHeight, aspect, screenPx } = child.userData as {
        baseHeight: number;
        aspect: number;
        screenPx: number;
      };
      let h: number;
      if (!fixedSize) {
        h = baseHeight * labelScale;
      } else if (isPersp) {
        child.getWorldPosition(_spriteWorldPos);
        const dist = Math.max(0.25, cam.position.distanceTo(_spriteWorldPos));
        const visH = 2 * dist * tanHalfFov;
        h = ((screenPx * labelScale) / safeH) * visH;
      } else {
        h = ((screenPx * labelScale) / safeH) * orthoVisH;
      }
      child.scale.set(h * aspect, h, 1);
    }
  }
}

function disposeGroup(group: THREE.Group) {
  const disposedGeoms = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Sprite) {
      if ('geometry' in obj && obj.geometry && !disposedGeoms.has(obj.geometry)) {
        disposedGeoms.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || disposedMats.has(m)) continue;
        disposedMats.add(m);
        if ('map' in m && m.map instanceof THREE.Texture) {
          m.map.dispose();
        }
        m.dispose();
      }
    }
  });
  group.clear();
}

function buildOrbitalMaterials(
  hex: string,
  mode: OrbitalRenderMode,
  opacity: number
): { front: THREE.Material; back: THREE.Material } {
  const color = new THREE.Color(hex);
  const back = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.35,
    metalness: 0.02,
    clearcoat: 0,
    transparent: true,
    opacity: opacity * 0.28,
    depthWrite: false,
    side: THREE.BackSide,
  });

  if (mode === 'wireframe') {
    return {
      front: new THREE.MeshBasicMaterial({
        color,
        wireframe: true,
        transparent: true,
        opacity: 0.78,
      }),
      back,
    };
  }

  const isTrans = mode === 'translucent';
  return {
    front: new THREE.MeshPhysicalMaterial({
      color,
      roughness: isTrans ? 0.22 : 0.34,
      metalness: 0.04,
      clearcoat: isTrans ? 0.45 : 0.25,
      clearcoatRoughness: 0.2,
      transparent: isTrans,
      opacity: isTrans ? opacity : 1.0,
      depthWrite: !isTrans,
      side: isTrans ? THREE.FrontSide : THREE.DoubleSide,
    }),
    back,
  };
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const a = new THREE.Color(hexA);
  const b = new THREE.Color(hexB);
  a.lerp(b, c);
  return `#${a.getHexString()}`;
}

function resolveOverlayData(
  mode: AtomOverlayMode | undefined,
  atomCount: number,
  atomicCharges?: AtomicPopulations,
  atomicSpins?: AtomicPopulations
): {
  values: number[];
  isSpin: boolean;
  scheme: 'Mulliken' | 'Loewdin';
  min: number;
  max: number;
  maxAbs: number;
} | null {
  if (!mode || mode === 'none' || atomCount === 0) return null;
  let values: number[] | undefined;
  let isSpin = false;
  let scheme: 'Mulliken' | 'Loewdin' = 'Mulliken';

  if (mode === 'charge-mulliken') {
    values = atomicCharges?.mulliken;
    scheme = 'Mulliken';
  } else if (mode === 'charge-loewdin') {
    values = atomicCharges?.loewdin;
    scheme = 'Loewdin';
  } else if (mode === 'spin-mulliken') {
    values = atomicSpins?.mulliken;
    isSpin = true;
    scheme = 'Mulliken';
  } else if (mode === 'spin-loewdin') {
    values = atomicSpins?.loewdin;
    isSpin = true;
    scheme = 'Loewdin';
  }

  if (!values || values.length !== atomCount) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const maxAbs = Math.max(Math.abs(min), Math.abs(max));
  return { values, isSpin, scheme, min, max, maxAbs };
}

function overlayValueToHex(val: number, maxAbs: number, isSpin: boolean): string {
  const neutral = '#F1F5F9';
  if (maxAbs < 1e-6) return neutral;
  const t = Math.min(1, Math.abs(val) / maxAbs);
  if (isSpin) {
    return val >= 0 ? lerpHex(neutral, '#0D9488', t) : lerpHex(neutral, '#D97706', t);
  }
  return val >= 0 ? lerpHex(neutral, '#2563EB', t) : lerpHex(neutral, '#DC2626', t);
}

export const MoleculeViewport = forwardRef<ViewportHandle, MoleculeViewportProps>(
  function MoleculeViewport(props, ref) {
    const {
      atoms,
      bonds,
      dipole,
      atomicCharges,
      atomicSpins,
      atomOverlayMode = 'none',
      atomOverlayColorMap = false,
      orbitalGrid,
      showOrbital,
      isComputingOrbital,
      moleculeStyle,
      showAtomLabels,
      labelFixedSize,
      labelScale,
      showAxes,
      cameraProjection,
      geometryQuality,
      showDipole,
      dipoleConvention,
      dipoleScale,
      orbitalMode,
      isovalue,
      orbitalOpacity,
      paletteId,
      measureMode,
      selectedAtoms,
      onToggleAtomSelect,
      onIsosurfaceStats,
      onDropFiles,
      onOpenFilePicker,
      onLoadDemo,
      hasDataset,
      viewportCaption,
      vibMode = null,
      vibPlaying = false,
      vibAmplitudeMode = 'normalized',
      vibScale = 1.0,
      vibStaticArrows = false,
    } = props;

    const mountRef = useRef<HTMLDivElement | null>(null);
    const { t, locale } = useI18n();
    const [isDragging, setIsDragging] = useState(false);
    const [contextLost, setContextLost] = useState(false);

    // Persistent mutable Three.js references (never recreated on React prop changes)
    const threeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      perspCam: THREE.PerspectiveCamera;
      orthoCam: THREE.OrthographicCamera;
      activeCam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
      controls: FreeTrackballControls;
      moleculeGroup: THREE.Group;
      labelGroup: THREE.Group;
      dipoleGroup: THREE.Group;
      orbitalGroup: THREE.Group;
      axesGroup: THREE.Group;
      measureGroup: THREE.Group;
      vibArrowsGroup: THREE.Group;
      atomMeshes: THREE.Mesh[];
      atomEntries: {
        mesh: THREE.Mesh;
        halo: THREE.Mesh | null;
        label: THREE.Sprite | null;
        baseX: number;
        baseY: number;
        baseZ: number;
        radius: number;
      }[];
      bondSegments: {
        fromIdx: number;
        toIdx: number;
        shift: number;
        r: number;
        half1: THREE.Mesh;
        half2: THREE.Mesh;
      }[];
      center: THREE.Vector3;
      boundingRadius: number;
      isSoftwareGl: boolean;
      requestRender: () => void;
      animTargetPos: THREE.Vector3 | null;
      animTargetLook: THREE.Vector3 | null;
      animTargetUp: THREE.Vector3 | null;
      posFrontMat: THREE.Material | null;
      posBackMat: THREE.Material | null;
      negFrontMat: THREE.Material | null;
      negBackMat: THREE.Material | null;
      posFrontMeshes: THREE.Mesh[];
      posBackMeshes: THREE.Mesh[];
      negFrontMeshes: THREE.Mesh[];
      negBackMeshes: THREE.Mesh[];
      projection: CameraProjection;
    } | null>(null);

    const vibAnimRef = useRef<{
      active: boolean;
      displacements: [number, number, number][];
      phase: number;
    }>({
      active: false,
      displacements: [],
      phase: 0,
    });

    const measureModeRef = useRef(measureMode);
    measureModeRef.current = measureMode;
    const onToggleAtomRef = useRef(onToggleAtomSelect);
    onToggleAtomRef.current = onToggleAtomSelect;
    const onIsoStatsRef = useRef(onIsosurfaceStats);
    onIsoStatsRef.current = onIsosurfaceStats;
    const labelFixedRef = useRef(labelFixedSize);
    labelFixedRef.current = labelFixedSize;
    const labelScaleRef = useRef(labelScale);
    labelScaleRef.current = labelScale;

    // 1. Initialize WebGLRenderer & Scene ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0xffffff, 1);

      const width = Math.max(container.clientWidth, 300);
      const height = Math.max(container.clientHeight, 300);
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xffffff);

      // Procedural studio environment map (RoomEnvironment)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.55;
      pmrem.dispose();

      // Balanced 3-point warm/cool academic lighting rig
      const hemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.75);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
      keyLight.position.set(8, 12, 10);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
      fillLight.position.set(-10, -4, 6);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
      rimLight.position.set(0, 6, -12);
      scene.add(rimLight);

      const aspect = width / height;
      const perspCam = new THREE.PerspectiveCamera(38, aspect, 0.05, 500);
      perspCam.position.set(4.5, 3.2, 6.2);

      const frustum = 6.5;
      const orthoCam = new THREE.OrthographicCamera(
        (-frustum * aspect) / 2,
        (frustum * aspect) / 2,
        frustum / 2,
        -frustum / 2,
        -200,
        500
      );
      orthoCam.position.copy(perspCam.position);

      const controls = new FreeTrackballControls(perspCam, renderer.domElement, {
        enableDamping: !isSoftwareGl,
        damping: 7.5,
        rotateSpeed: 1.05,
        panSpeed: 1.0,
        zoomSpeed: 1.1,
        minDistance: 0.5,
        maxDistance: 120,
      });

      const moleculeGroup = new THREE.Group();
      const labelGroup = new THREE.Group();
      const dipoleGroup = new THREE.Group();
      const orbitalGroup = new THREE.Group();
      const axesGroup = new THREE.Group();
      const measureGroup = new THREE.Group();
      const vibArrowsGroup = new THREE.Group();
      scene.add(
        moleculeGroup,
        dipoleGroup,
        vibArrowsGroup,
        orbitalGroup,
        axesGroup,
        measureGroup,
        labelGroup
      );

      // Build clean XYZ axes triad
      const buildAxes = () => {
        const len = 1.6;
        const defs: { dir: THREE.Vector3; color: number; label: string }[] = [
          { dir: new THREE.Vector3(1, 0, 0), color: 0xdc2626, label: 'X' },
          { dir: new THREE.Vector3(0, 1, 0), color: 0x16a34a, label: 'Y' },
          { dir: new THREE.Vector3(0, 0, 1), color: 0x2563eb, label: 'Z' },
        ];
        for (const d of defs) {
          const arrow = new THREE.ArrowHelper(d.dir, new THREE.Vector3(0, 0, 0), len, d.color, 0.24, 0.11);
          axesGroup.add(arrow);
          const sp = createTextSprite(d.label, `#${d.color.toString(16).padStart(6, '0')}`, 'rgba(255,255,255,0.85)', 0.28);
          sp.position.copy(d.dir).multiplyScalar(len + 0.28);
          axesGroup.add(sp);
        }
      };
      buildAxes();

      // Coalesced render-on-demand loop with software WebGL afterDraw pacing
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();
      let disposed = false;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;
          const dt = Math.min((now - lastTime) / 1000, 0.05);
          lastTime = now;

          const ctx = threeRef.current;
          let needsAnotherFrame = false;

          if (ctx && ctx.animTargetPos && ctx.animTargetLook) {
            if (isSoftwareGl) {
              ctx.activeCam.position.copy(ctx.animTargetPos);
              ctx.controls.target.copy(ctx.animTargetLook);
              if (ctx.animTargetUp) ctx.activeCam.up.copy(ctx.animTargetUp);
              ctx.animTargetPos = null;
              ctx.animTargetLook = null;
              ctx.animTargetUp = null;
            } else {
              const lambda = 10;
              ctx.activeCam.position.x = THREE.MathUtils.damp(ctx.activeCam.position.x, ctx.animTargetPos.x, lambda, dt);
              ctx.activeCam.position.y = THREE.MathUtils.damp(ctx.activeCam.position.y, ctx.animTargetPos.y, lambda, dt);
              ctx.activeCam.position.z = THREE.MathUtils.damp(ctx.activeCam.position.z, ctx.animTargetPos.z, lambda, dt);
              ctx.controls.target.x = THREE.MathUtils.damp(ctx.controls.target.x, ctx.animTargetLook.x, lambda, dt);
              ctx.controls.target.y = THREE.MathUtils.damp(ctx.controls.target.y, ctx.animTargetLook.y, lambda, dt);
              ctx.controls.target.z = THREE.MathUtils.damp(ctx.controls.target.z, ctx.animTargetLook.z, lambda, dt);

              let upDone = true;
              if (ctx.animTargetUp) {
                const upAngle = ctx.activeCam.up.angleTo(ctx.animTargetUp);
                if (upAngle > 0.005) {
                  const alpha = 1 - Math.exp(-lambda * dt);
                  const qFull = new THREE.Quaternion().setFromUnitVectors(
                    ctx.activeCam.up.clone().normalize(),
                    ctx.animTargetUp.clone().normalize()
                  );
                  const qStep = new THREE.Quaternion().slerp(qFull, alpha);
                  ctx.activeCam.up.applyQuaternion(qStep).normalize();
                  upDone = false;
                } else {
                  ctx.activeCam.up.copy(ctx.animTargetUp);
                }
              }

              if (
                upDone &&
                ctx.activeCam.position.distanceTo(ctx.animTargetPos) < 0.01 &&
                ctx.controls.target.distanceTo(ctx.animTargetLook) < 0.01
              ) {
                ctx.activeCam.position.copy(ctx.animTargetPos);
                ctx.controls.target.copy(ctx.animTargetLook);
                if (ctx.animTargetUp) ctx.activeCam.up.copy(ctx.animTargetUp);
                ctx.animTargetPos = null;
                ctx.animTargetLook = null;
                ctx.animTargetUp = null;
              } else {
                needsAnotherFrame = true;
              }
            }
          }

          if (controls.update(dt)) {
            needsAnotherFrame = true;
          }

          // Advance harmonic normal-mode oscillation in-place
          const vib = vibAnimRef.current;
          if (ctx && vib.active && vib.displacements.length === ctx.atomEntries.length) {
            const stepPhase = isSoftwareGl ? 0.35 : dt * (2 * Math.PI * 1.65);
            vib.phase = (vib.phase + stepPhase) % (Math.PI * 2);
            const sinPhase = Math.sin(vib.phase);

            for (let i = 0; i < ctx.atomEntries.length; i++) {
              const entry = ctx.atomEntries[i];
              const d = vib.displacements[i];
              const nx = entry.baseX + d[0] * sinPhase;
              const ny = entry.baseY + d[1] * sinPhase;
              const nz = entry.baseZ + d[2] * sinPhase;
              entry.mesh.position.set(nx, ny, nz);
              if (entry.halo) entry.halo.position.set(nx, ny, nz);
              if (entry.label) entry.label.position.set(nx, ny + entry.radius + 0.24, nz);
            }

            for (let k = 0; k < ctx.bondSegments.length; k++) {
              const seg = ctx.bondSegments[k];
              const ea = ctx.atomEntries[seg.fromIdx];
              const ec = ctx.atomEntries[seg.toIdx];
              if (!ea || !ec) continue;
              _vecA.copy(ea.mesh.position);
              _vecB.copy(ec.mesh.position);
              _dir.subVectors(_vecB, _vecA);
              const len = _dir.length();
              if (len < 1e-4) continue;
              _dir.divideScalar(len);
              _quat.setFromUnitVectors(_up, _dir);
              _perp.set(0, 0, 1).cross(_dir);
              if (_perp.lengthSq() < 1e-4) _perp.set(1, 0, 0).cross(_dir);
              _perp.normalize();
              const halfLen = len * 0.5;
              _mid.copy(_vecA).addScaledVector(_dir, halfLen * 0.5).addScaledVector(_perp, seg.shift);
              seg.half1.position.copy(_mid);
              seg.half1.quaternion.copy(_quat);
              seg.half1.scale.set(seg.r, halfLen, seg.r);

              _mid.copy(_vecA).addScaledVector(_dir, halfLen * 1.5).addScaledVector(_perp, seg.shift);
              seg.half2.position.copy(_mid);
              seg.half2.quaternion.copy(_quat);
              seg.half2.scale.set(seg.r, halfLen, seg.r);
            }
            needsAnotherFrame = true;
          }

          const cam = ctx ? ctx.activeCam : perspCam;
          if (ctx) {
            updateAllLabelScales(
              [ctx.labelGroup, ctx.dipoleGroup, ctx.axesGroup, ctx.measureGroup],
              cam,
              container.clientHeight,
              labelFixedRef.current,
              labelScaleRef.current
            );
          }
          renderer.render(scene, cam);

          const finish = () => {
            renderBusy = false;
            if (renderDirty || needsAnotherFrame) requestRender();
          };
          if (isSoftwareGl) afterDraw(finish);
          else finish();
        });
      };

      const onControlStart = () => {
        if (threeRef.current) {
          threeRef.current.animTargetPos = null;
          threeRef.current.animTargetLook = null;
          threeRef.current.animTargetUp = null;
        }
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('change', requestRender);

      // Raycasting click for atom measurement
      const raycaster = new THREE.Raycaster();
      let pointerDownPos = { x: 0, y: 0 };
      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };
      const onPointerUp = (e: PointerEvent) => {
        if (!measureModeRef.current || !threeRef.current) return;
        const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (moved > 5) return; // Ignore orbit drags
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointer, threeRef.current.activeCam);
        const hits = raycaster.intersectObjects(threeRef.current.atomMeshes, false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData.atomIndex;
          if (typeof idx === 'number') {
            onToggleAtomRef.current(idx);
          }
        }
      };
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // WebGL context loss resilience
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // ResizeObserver for responsive split-pane resizing
      const resizeObserver = new ResizeObserver(() => {
        if (!container || !threeRef.current) return;
        const w = Math.max(container.clientWidth, 1);
        const h = Math.max(container.clientHeight, 1);
        const a = w / h;
        perspCam.aspect = a;
        perspCam.updateProjectionMatrix();

        const r = threeRef.current.boundingRadius * 2.9;
        orthoCam.left = (-r * a) / 2;
        orthoCam.right = (r * a) / 2;
        orthoCam.top = r / 2;
        orthoCam.bottom = -r / 2;
        orthoCam.updateProjectionMatrix();

        renderer.setSize(w, h, false);
        requestRender();
      });
      resizeObserver.observe(container);

      threeRef.current = {
        renderer,
        scene,
        perspCam,
        orthoCam,
        activeCam: perspCam,
        controls,
        moleculeGroup,
        labelGroup,
        dipoleGroup,
        orbitalGroup,
        axesGroup,
        measureGroup,
        vibArrowsGroup,
        atomMeshes: [],
        atomEntries: [],
        bondSegments: [],
        center: new THREE.Vector3(),
        boundingRadius: 2.5,
        isSoftwareGl,
        requestRender,
        animTargetPos: null,
        animTargetLook: null,
        animTargetUp: null,
        posFrontMat: null,
        posBackMat: null,
        negFrontMat: null,
        negBackMat: null,
        posFrontMeshes: [],
        posBackMeshes: [],
        negFrontMeshes: [],
        negBackMeshes: [],
        projection: 'perspective',
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, perspCam);
      }
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', requestRender);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        disposeGroup(moleculeGroup);
        disposeGroup(labelGroup);
        disposeGroup(dipoleGroup);
        disposeGroup(orbitalGroup);
        disposeGroup(axesGroup);
        disposeGroup(measureGroup);
        disposeGroup(vibArrowsGroup);
        envTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        threeRef.current = null;
      };
    }, []);

    // 2. Imperative camera presets & HiDPI screenshot export
    useImperativeHandle(ref, () => ({
      setCameraPreset(preset: CameraPreset) {
        const ctx = threeRef.current;
        if (!ctx) return;
        ctx.controls.stopInertia();
        const dist = Math.max(ctx.boundingRadius * 3.1, 4.2);
        const c = ctx.center;
        const target = new THREE.Vector3();
        const targetUp = new THREE.Vector3(0, 1, 0);
        if (preset === 'x') {
          target.set(c.x + dist, c.y, c.z);
        } else if (preset === 'y') {
          target.set(c.x, c.y + dist, c.z);
          targetUp.set(0, 0, -1);
        } else if (preset === 'z') {
          target.set(c.x, c.y, c.z + dist);
        } else {
          target.set(c.x + dist * 0.62, c.y + dist * 0.44, c.z + dist * 0.72);
        }

        ctx.animTargetPos = target;
        ctx.animTargetLook = c.clone();
        ctx.animTargetUp = targetUp;
        if (ctx.activeCam instanceof THREE.OrthographicCamera) {
          ctx.activeCam.zoom = 1;
          ctx.activeCam.updateProjectionMatrix();
        }
        ctx.requestRender();
      },
      panMolecule(dx: number, dy: number) {
        const ctx = threeRef.current;
        if (!ctx) return;
        ctx.animTargetPos = null;
        ctx.animTargetLook = null;
        ctx.animTargetUp = null;
        ctx.controls.stopInertia();
        const cam = ctx.activeCam;
        const dist = Math.max(cam.position.distanceTo(ctx.controls.target), 1);
        const scale =
          cam instanceof THREE.OrthographicCamera
            ? ((cam.top - cam.bottom) / Math.max(cam.zoom, 0.05)) * 0.06
            : dist * 0.055;

        const forward = new THREE.Vector3();
        const right = new THREE.Vector3();
        const screenUp = new THREE.Vector3();
        if (!computeScreenBasis(cam.position, ctx.controls.target, cam.up, forward, right, screenUp)) {
          return;
        }

        // Moving molecule visually right (+dx) / up (+dy) shifts camera left / down
        const shift = new THREE.Vector3()
          .addScaledVector(right, -dx * scale)
          .addScaledVector(screenUp, -dy * scale);
        cam.position.add(shift);
        ctx.controls.target.add(shift);
        cam.lookAt(ctx.controls.target);
        ctx.requestRender();
      },
      centerMolecule() {
        const ctx = threeRef.current;
        if (!ctx) return;
        ctx.animTargetPos = null;
        ctx.animTargetLook = null;
        ctx.animTargetUp = null;
        ctx.controls.stopInertia();
        const cam = ctx.activeCam;
        const offset = new THREE.Vector3().subVectors(cam.position, ctx.controls.target);
        ctx.controls.target.copy(ctx.center);
        cam.position.copy(ctx.center).add(offset);
        cam.lookAt(ctx.controls.target);
        ctx.requestRender();
      },
      rotateMolecule(yawDeg: number, pitchDeg: number) {
        const ctx = threeRef.current;
        if (!ctx) return;
        ctx.animTargetPos = null;
        ctx.animTargetLook = null;
        ctx.animTargetUp = null;
        ctx.controls.stopInertia();
        const cam = ctx.activeCam;
        applyScreenOrbitDelta(
          cam.position,
          ctx.controls.target,
          cam.up,
          THREE.MathUtils.degToRad(yawDeg),
          THREE.MathUtils.degToRad(pitchDeg)
        );
        cam.lookAt(ctx.controls.target);
        ctx.requestRender();
      },
      rollMolecule(deg: number) {
        const ctx = threeRef.current;
        if (!ctx) return;
        ctx.animTargetPos = null;
        ctx.animTargetLook = null;
        ctx.animTargetUp = null;
        ctx.controls.stopInertia();
        const cam = ctx.activeCam;
        const camBack = new THREE.Vector3()
          .subVectors(cam.position, ctx.controls.target)
          .normalize();
        // +deg rotates molecule clockwise on screen => rotate camera.up by +deg around camBack (+Z_screen)
        const qRoll = new THREE.Quaternion().setFromAxisAngle(
          camBack,
          THREE.MathUtils.degToRad(deg)
        );
        cam.up.applyQuaternion(qRoll).normalize();
        cam.lookAt(ctx.controls.target);
        ctx.requestRender();
      },
      async captureScreenshot({ bg, scale }) {
        const ctx = threeRef.current;
        const container = mountRef.current;
        if (!ctx || !container) throw new Error(t('viewport.notInit'));

        const { renderer, scene, activeCam } = ctx;
        const prevBg = scene.background;
        const prevPixelRatio = renderer.getPixelRatio();
        const prevClearAlpha = renderer.getClearAlpha();
        const prevClearColor = new THREE.Color();
        renderer.getClearColor(prevClearColor);

        const w = Math.max(container.clientWidth, 1);
        const h = Math.max(container.clientHeight, 1);

        try {
          if (bg === 'transparent') {
            scene.background = null;
            renderer.setClearColor(0x000000, 0);
          } else if (bg === 'slate') {
            scene.background = new THREE.Color(0xf8fafc);
            renderer.setClearColor(0xf8fafc, 1);
          } else {
            scene.background = new THREE.Color(0xffffff);
            renderer.setClearColor(0xffffff, 1);
          }

          // Cap max canvas dimension to 4096px for WebGL safety across GPUs
          const maxDim = Math.max(w, h);
          const safeScale = Math.min(scale, 4096 / maxDim);
          renderer.setPixelRatio(safeScale);
          renderer.setSize(w, h, false);
          updateAllLabelScales(
            [ctx.labelGroup, ctx.dipoleGroup, ctx.axesGroup, ctx.measureGroup],
            activeCam,
            h,
            labelFixedRef.current,
            labelScaleRef.current
          );
          renderer.render(scene, activeCam);

          const blob = await new Promise<Blob>((resolve, reject) => {
            renderer.domElement.toBlob(
              (b) => (b ? resolve(b) : reject(new Error(t('viewport.pngFailed')))),
              'image/png',
              1.0
            );
          });
          return blob;
        } finally {
          scene.background = prevBg;
          renderer.setClearColor(prevClearColor, prevClearAlpha);
          renderer.setPixelRatio(prevPixelRatio);
          renderer.setSize(w, h, false);
          renderer.render(scene, activeCam);
        }
      },
      async captureNumberedSnapshot() {
        const ctx = threeRef.current;
        const container = mountRef.current;
        if (!ctx || !container) throw new Error(t('viewport.notInit'));

        const { renderer, scene, activeCam } = ctx;
        const prevBg = scene.background;
        const prevPixelRatio = renderer.getPixelRatio();
        const prevClearAlpha = renderer.getClearAlpha();
        const prevClearColor = new THREE.Color();
        renderer.getClearColor(prevClearColor);

        const prevVis = {
          label: ctx.labelGroup.visible,
          dipole: ctx.dipoleGroup.visible,
          orbital: ctx.orbitalGroup.visible,
          axes: ctx.axesGroup.visible,
          measure: ctx.measureGroup.visible,
          vibArrows: ctx.vibArrowsGroup.visible,
        };

        const w = Math.max(container.clientWidth, 1);
        const h = Math.max(container.clientHeight, 1);
        const maxDim = Math.max(w, h);
        const safeScale = Math.min(2, 2200 / maxDim);
        const pw = Math.max(1, Math.round(w * safeScale));
        const ph = Math.max(1, Math.round(h * safeScale));

        try {
          scene.background = new THREE.Color(0xffffff);
          renderer.setClearColor(0xffffff, 1);
          ctx.labelGroup.visible = false;
          ctx.dipoleGroup.visible = false;
          ctx.orbitalGroup.visible = false;
          ctx.axesGroup.visible = false;
          ctx.measureGroup.visible = false;
          ctx.vibArrowsGroup.visible = false;

          renderer.setPixelRatio(safeScale);
          renderer.setSize(w, h, false);
          activeCam.updateMatrixWorld();
          renderer.render(scene, activeCam);

          // Composite WebGL frame onto 2D canvas and overlay crisp 1-based atom numbers
          const full = document.createElement('canvas');
          full.width = pw;
          full.height = ph;
          const fctx = full.getContext('2d')!;
          fctx.fillStyle = '#FFFFFF';
          fctx.fillRect(0, 0, pw, ph);
          fctx.drawImage(renderer.domElement, 0, 0, pw, ph);

          const projected = ctx.atomMeshes
            .map((mesh) => {
              const p = mesh.position.clone().project(activeCam);
              const idx = Number(mesh.userData.atomIndex ?? 0);
              return {
                num: idx + 1,
                x: (p.x * 0.5 + 0.5) * pw,
                y: (-p.y * 0.5 + 0.5) * ph,
                z: p.z,
              };
            })
            .sort((a, b) => b.z - a.z);

          const nAtoms = projected.length;
          const fontPx = Math.round(
            (nAtoms > 70 ? 11 : nAtoms > 35 ? 13 : nAtoms > 15 ? 15 : 18) * safeScale
          );
          fctx.font = `700 ${fontPx}px "Inter", "Segoe UI", Arial, sans-serif`;
          fctx.textAlign = 'center';
          fctx.textBaseline = 'middle';
          fctx.lineJoin = 'round';
          fctx.lineWidth = Math.max(2.5, fontPx * 0.24);

          let minX = pw;
          let minY = ph;
          let maxX = 0;
          let maxY = 0;

          // Scan rendered pixels to find tight bounding box of the molecule
          const imgData = fctx.getImageData(0, 0, pw, ph).data;
          const step = Math.max(1, Math.floor(Math.min(pw, ph) / 360));
          for (let y = 0; y < ph; y += step) {
            const rowOff = y * pw * 4;
            for (let x = 0; x < pw; x += step) {
              const o = rowOff + x * 4;
              if (imgData[o] < 248 || imgData[o + 1] < 248 || imgData[o + 2] < 248) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          for (const item of projected) {
            const label = String(item.num);
            fctx.strokeStyle = 'rgba(255,255,255,0.92)';
            fctx.strokeText(label, item.x, item.y);
            fctx.fillStyle = '#0F172A';
            fctx.fillText(label, item.x, item.y);

            const halfW = fctx.measureText(label).width * 0.6 + 6;
            const halfH = fontPx * 0.7 + 6;
            if (item.x - halfW < minX) minX = item.x - halfW;
            if (item.x + halfW > maxX) maxX = item.x + halfW;
            if (item.y - halfH < minY) minY = item.y - halfH;
            if (item.y + halfH > maxY) maxY = item.y + halfH;
          }

          // Fallback if molecule was outside frame
          if (maxX <= minX || maxY <= minY) {
            minX = 0;
            minY = 0;
            maxX = pw;
            maxY = ph;
          }

          const pad = Math.round(28 * safeScale);
          const cropX = Math.max(0, Math.floor(minX - pad));
          const cropY = Math.max(0, Math.floor(minY - pad));
          const cropR = Math.min(pw, Math.ceil(maxX + pad));
          const cropB = Math.min(ph, Math.ceil(maxY + pad));
          const cw = Math.max(64, cropR - cropX);
          const ch = Math.max(64, cropB - cropY);

          const out = document.createElement('canvas');
          out.width = cw;
          out.height = ch;
          const octx = out.getContext('2d')!;
          octx.fillStyle = '#FFFFFF';
          octx.fillRect(0, 0, cw, ch);
          octx.drawImage(full, cropX, cropY, cw, ch, 0, 0, cw, ch);

          // Thin crisp black border matching reference screenshot
          const bw = Math.max(2, Math.round(1.5 * safeScale));
          octx.strokeStyle = '#0F172A';
          octx.lineWidth = bw;
          octx.strokeRect(bw / 2, bw / 2, cw - bw, ch - bw);

          const dataUrl = out.toDataURL('image/png', 1.0);
          const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
          return { base64, width: cw, height: ch };
        } finally {
          ctx.labelGroup.visible = prevVis.label;
          ctx.dipoleGroup.visible = prevVis.dipole;
          ctx.orbitalGroup.visible = prevVis.orbital;
          ctx.axesGroup.visible = prevVis.axes;
          ctx.measureGroup.visible = prevVis.measure;
          ctx.vibArrowsGroup.visible = prevVis.vibArrows;
          scene.background = prevBg;
          renderer.setClearColor(prevClearColor, prevClearAlpha);
          renderer.setPixelRatio(prevPixelRatio);
          renderer.setSize(w, h, false);
          renderer.render(scene, activeCam);
        }
      },
    }));

    // 3. Camera projection switch (Perspective <-> Orthographic)
    useEffect(() => {
      const ctx = threeRef.current;
      const container = mountRef.current;
      if (!ctx || !container || ctx.projection === cameraProjection) return;

      const oldCam = ctx.activeCam;
      const newCam = cameraProjection === 'orthographic' ? ctx.orthoCam : ctx.perspCam;
      newCam.position.copy(oldCam.position);
      newCam.up.copy(oldCam.up);
      newCam.quaternion.copy(oldCam.quaternion);

      if (newCam instanceof THREE.OrthographicCamera) {
        const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
        const dist = oldCam.position.distanceTo(ctx.controls.target);
        const frustum = 2 * dist * Math.tan(THREE.MathUtils.degToRad(ctx.perspCam.fov * 0.5));
        newCam.left = (-frustum * aspect) / 2;
        newCam.right = (frustum * aspect) / 2;
        newCam.top = frustum / 2;
        newCam.bottom = -frustum / 2;
        newCam.zoom = 1;
        newCam.updateProjectionMatrix();
      } else {
        newCam.updateProjectionMatrix();
      }

      ctx.activeCam = newCam;
      ctx.controls.object = newCam;
      ctx.controls.stopInertia();
      ctx.controls.update(0);
      ctx.projection = cameraProjection;
      ctx.requestRender();
    }, [cameraProjection]);

    // 4. Rebuild molecule geometry (atoms, split-color bonds, labels)
    const prevAtomCountRef = useRef<number>(-1);
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;

      disposeGroup(ctx.moleculeGroup);
      disposeGroup(ctx.labelGroup);
      ctx.atomMeshes = [];
      ctx.atomEntries = [];
      ctx.bondSegments = [];

      if (atoms.length === 0) {
        prevAtomCountRef.current = 0;
        ctx.requestRender();
        return;
      }

      const sphereSegs =
        geometryQuality === 'ultra' ? 56 : geometryQuality === 'high' ? 36 : 22;
      const cylSegs =
        geometryQuality === 'ultra' ? 28 : geometryQuality === 'high' ? 18 : 12;

      const unitSphere = new THREE.SphereGeometry(1, sphereSegs, Math.round(sphereSegs * 0.75));
      const unitCyl = new THREE.CylinderGeometry(1, 1, 1, cylSegs, 1);

      const matCache = new Map<string, THREE.MeshPhysicalMaterial>();
      const getAtomMat = (hex: string, isSelected: boolean) => {
        const key = `${hex}-${isSelected ? 'sel' : 'n'}`;
        let m = matCache.get(key);
        if (!m) {
          m = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(hex),
            roughness: 0.28,
            metalness: 0.06,
            clearcoat: 0.35,
            clearcoatRoughness: 0.25,
            emissive: isSelected ? new THREE.Color(0x1d4ed8) : new THREE.Color(0x000000),
            emissiveIntensity: isSelected ? 0.35 : 0,
          });
          matCache.set(key, m);
        }
        return m;
      };

      const overlay = resolveOverlayData(
        atomOverlayMode,
        atoms.length,
        atomicCharges,
        atomicSpins
      );
      const getAtomColorHex = (atom: Atom): string => {
        if (overlay && atomOverlayColorMap) {
          return overlayValueToHex(overlay.values[atom.index] ?? 0, overlay.maxAbs, overlay.isSpin);
        }
        return getElementBySymbol(atom.symbol).cpkColor;
      };

      const minB = new THREE.Vector3(Infinity, Infinity, Infinity);
      const maxB = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

      for (const a of atoms) {
        const el = getElementBySymbol(a.symbol);
        const radius =
          moleculeStyle === 'cpk'
            ? el.vdwRadius * 0.85
            : moleculeStyle === 'stick'
            ? 0.135
            : Math.max(0.22, el.covalentRadius * 0.52);

        const isSel = selectedAtoms.includes(a.index);
        const mesh = new THREE.Mesh(unitSphere, getAtomMat(getAtomColorHex(a), isSel));
        mesh.position.set(a.x, a.y, a.z);
        mesh.scale.setScalar(radius);
        mesh.userData.atomIndex = a.index;
        if (!ctx.isSoftwareGl) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        ctx.moleculeGroup.add(mesh);
        ctx.atomMeshes.push(mesh);

        // Subtle selection halo ring
        let halo: THREE.Mesh | null = null;
        if (isSel) {
          halo = new THREE.Mesh(
            new THREE.SphereGeometry(radius * 1.24, 24, 18),
            new THREE.MeshBasicMaterial({
              color: 0x1d4ed8,
              wireframe: true,
              transparent: true,
              opacity: 0.55,
            })
          );
          halo.position.set(a.x, a.y, a.z);
          ctx.moleculeGroup.add(halo);
        }

        let labelSprite: THREE.Sprite | null = null;
        if (overlay) {
          const val = overlay.values[a.index] ?? 0;
          const signStr = val > 0.0004 ? '+' : '';
          const valStr = `${signStr}${val.toFixed(3)}`;
          const txt = showAtomLabels ? `${a.symbol}${a.index + 1} ${valStr}` : valStr;
          const txtColor = overlay.isSpin
            ? val > 0.005
              ? '#0F766E'
              : val < -0.005
              ? '#B45309'
              : '#475569'
            : val > 0.005
            ? '#1D4ED8'
            : val < -0.005
            ? '#B91C1C'
            : '#475569';
          const bgColor = overlay.isSpin
            ? val > 0.005
              ? 'rgba(240,253,250,0.95)'
              : val < -0.005
              ? 'rgba(255,251,235,0.95)'
              : 'rgba(255,255,255,0.92)'
            : val > 0.005
            ? 'rgba(239,246,255,0.95)'
            : val < -0.005
            ? 'rgba(254,242,242,0.95)'
            : 'rgba(255,255,255,0.92)';
          labelSprite = createTextSprite(txt, txtColor, bgColor, 0.31);
          labelSprite.position.set(a.x, a.y + radius + 0.25, a.z);
          ctx.labelGroup.add(labelSprite);
        } else if (showAtomLabels) {
          labelSprite = createTextSprite(`${a.symbol}${a.index + 1}`, '#0F172A', 'rgba(255,255,255,0.9)', 0.3);
          labelSprite.position.set(a.x, a.y + radius + 0.24, a.z);
          ctx.labelGroup.add(labelSprite);
        }

        ctx.atomEntries.push({
          mesh,
          halo,
          label: labelSprite,
          baseX: a.x,
          baseY: a.y,
          baseZ: a.z,
          radius,
        });

        minB.x = Math.min(minB.x, a.x);
        minB.y = Math.min(minB.y, a.y);
        minB.z = Math.min(minB.z, a.z);
        maxB.x = Math.max(maxB.x, a.x);
        maxB.y = Math.max(maxB.y, a.y);
        maxB.z = Math.max(maxB.z, a.z);
      }

      // Split-color covalent bonds (skip in CPK mode)
      if (moleculeStyle !== 'cpk') {
        const baseBondR = moleculeStyle === 'stick' ? 0.125 : 0.088;

        for (const b of bonds) {
          const a = atoms[b.from];
          const c = atoms[b.to];
          if (!a || !c) continue;
          const matA = getAtomMat(getAtomColorHex(a), false);
          const matC = getAtomMat(getAtomColorHex(c), false);

          _vecA.set(a.x, a.y, a.z);
          _vecB.set(c.x, c.y, c.z);
          _dir.subVectors(_vecB, _vecA);
          const len = _dir.length();
          if (len < 1e-4) continue;
          _dir.divideScalar(len);
          _quat.setFromUnitVectors(_up, _dir);

          // Perpendicular offset vector for double / triple bonds
          _perp.set(0, 0, 1).cross(_dir);
          if (_perp.lengthSq() < 1e-4) _perp.set(1, 0, 0).cross(_dir);
          _perp.normalize();

          const offsets: { shift: number; r: number }[] =
            b.order >= 2.5
              ? [
                  { shift: -0.095, r: baseBondR * 0.62 },
                  { shift: 0, r: baseBondR * 0.62 },
                  { shift: 0.095, r: baseBondR * 0.62 },
                ]
              : b.order >= 1.5
              ? [
                  { shift: -0.068, r: baseBondR * (b.order === 2 ? 0.72 : 0.68) },
                  { shift: 0.068, r: baseBondR * (b.order === 2 ? 0.72 : 0.52) },
                ]
              : [{ shift: 0, r: baseBondR }];

          for (const off of offsets) {
            const halfLen = len * 0.5;
            // Half 1: atom A -> midpoint
            _mid.copy(_vecA).addScaledVector(_dir, halfLen * 0.5).addScaledVector(_perp, off.shift);
            const m1 = new THREE.Mesh(unitCyl, matA);
            m1.position.copy(_mid);
            m1.quaternion.copy(_quat);
            m1.scale.set(off.r, halfLen, off.r);
            ctx.moleculeGroup.add(m1);

            // Half 2: midpoint -> atom C
            _mid.copy(_vecA).addScaledVector(_dir, halfLen * 1.5).addScaledVector(_perp, off.shift);
            const m2 = new THREE.Mesh(unitCyl, matC);
            m2.position.copy(_mid);
            m2.quaternion.copy(_quat);
            m2.scale.set(off.r, halfLen, off.r);
            ctx.moleculeGroup.add(m2);

            ctx.bondSegments.push({
              fromIdx: b.from,
              toIdx: b.to,
              shift: off.shift,
              r: off.r,
              half1: m1,
              half2: m2,
            });
          }
        }
      }

      // Compute center & bounding radius
      ctx.center.addVectors(minB, maxB).multiplyScalar(0.5);
      const radius = Math.max(maxB.distanceTo(minB) * 0.5 + 1.2, 2.0);
      ctx.boundingRadius = radius;

      // Recenter camera only when a new molecule is loaded (atom count changed or was empty)
      if (prevAtomCountRef.current !== atoms.length) {
        prevAtomCountRef.current = atoms.length;
        ctx.animTargetPos = null;
        ctx.animTargetLook = null;
        ctx.animTargetUp = null;
        ctx.controls.stopInertia();
        const dist = Math.max(radius * 2.8, 4.4);
        ctx.activeCam.up.set(0, 1, 0);
        ctx.perspCam.up.set(0, 1, 0);
        ctx.orthoCam.up.set(0, 1, 0);
        ctx.controls.target.copy(ctx.center);
        ctx.activeCam.position.set(
          ctx.center.x + dist * 0.56,
          ctx.center.y + dist * 0.42,
          ctx.center.z + dist * 0.72
        );
        if (ctx.activeCam instanceof THREE.OrthographicCamera && mountRef.current) {
          const aspect = Math.max(mountRef.current.clientWidth, 1) / Math.max(mountRef.current.clientHeight, 1);
          const f = radius * 2.9;
          ctx.activeCam.left = (-f * aspect) / 2;
          ctx.activeCam.right = (f * aspect) / 2;
          ctx.activeCam.top = f / 2;
          ctx.activeCam.bottom = -f / 2;
          ctx.activeCam.updateProjectionMatrix();
        }
        ctx.controls.update(0);
      }

      ctx.requestRender();
    }, [
      atoms,
      bonds,
      moleculeStyle,
      showAtomLabels,
      geometryQuality,
      selectedAtoms,
      atomOverlayMode,
      atomOverlayColorMap,
      atomicCharges,
      atomicSpins,
    ]);

    // 5. Axes visibility & label scale refresh
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      ctx.axesGroup.visible = showAxes && atoms.length > 0;
      ctx.requestRender();
    }, [showAxes, atoms.length, labelFixedSize, labelScale]);

    // 6. Composite 3D Dipole Moment vector
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      disposeGroup(ctx.dipoleGroup);

      if (!showDipole || !dipole || dipole.magnitudeDebye < 1e-3 || atoms.length === 0) {
        ctx.requestRender();
        return;
      }

      const [cx, cy, cz] = computeCenterOfMass(atoms);
      // ORCA outputs physical dipole vector (- -> +). Chemistry arrow points (+ -> -) = reversed.
      const sign = dipoleConvention === 'chemistry' ? -1 : 1;
      const dir = new THREE.Vector3(
        dipole.debye[0] * sign,
        dipole.debye[1] * sign,
        dipole.debye[2] * sign
      ).normalize();

      const totalLen = Math.max(1.2, Math.min(dipole.magnitudeDebye * 1.15, 5.2)) * dipoleScale;
      const headLen = Math.min(0.55, totalLen * 0.28);
      const shaftLen = Math.max(0.4, totalLen - headLen);

      const arrowGroup = new THREE.Group();
      const goldMat = new THREE.MeshPhysicalMaterial({
        color: 0xd97706,
        roughness: 0.24,
        metalness: 0.45,
        clearcoat: 0.5,
      });
      const collarMat = new THREE.MeshPhysicalMaterial({
        color: 0x92400e,
        roughness: 0.35,
        metalness: 0.65,
      });

      // Shaft centered along +Y from -totalLen/2 to +totalLen/2 - headLen
      const tailY = -totalLen * 0.45;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, shaftLen, 20), goldMat);
      shaft.position.y = tailY + shaftLen * 0.5;
      arrowGroup.add(shaft);

      // Machined collar ring before arrowhead
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 20), collarMat);
      collar.position.y = tailY + shaftLen;
      arrowGroup.add(collar);

      // Tapered cone head
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.165, headLen, 24), goldMat);
      head.position.y = tailY + shaftLen + headLen * 0.5;
      arrowGroup.add(head);

      // Chemistry convention tail crossbar (+ symbol on δ+ side)
      if (dipoleConvention === 'chemistry') {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 14), collarMat);
        bar.rotation.z = Math.PI / 2;
        bar.position.y = tailY + 0.16;
        arrowGroup.add(bar);
      }

      // Tail cap sphere
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), collarMat);
      cap.position.y = tailY;
      arrowGroup.add(cap);

      arrowGroup.position.set(cx, cy, cz);
      arrowGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      ctx.dipoleGroup.add(arrowGroup);

      // Clean floating label near tip
      const labelPos = new THREE.Vector3(cx, cy, cz).addScaledVector(dir, tailY + totalLen + 0.4);
      const sp = createTextSprite(
        `μ = ${dipole.magnitudeDebye.toFixed(2)} D`,
        '#B45309',
        'rgba(255,251,235,0.95)',
        0.34
      );
      sp.position.copy(labelPos);
      ctx.dipoleGroup.add(sp);

      ctx.requestRender();
    }, [dipole, showDipole, dipoleConvention, dipoleScale, atoms]);

    // 7. Measurement overlay lines (2 atoms = distance, 3 atoms = angle)
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      disposeGroup(ctx.measureGroup);

      if (selectedAtoms.length >= 2) {
        const pts: THREE.Vector3[] = [];
        for (const idx of selectedAtoms) {
          const a = atoms[idx];
          if (a) pts.push(new THREE.Vector3(a.x, a.y, a.z));
        }
        if (pts.length >= 2) {
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineDashedMaterial({
            color: 0x1d4ed8,
            dashSize: 0.12,
            gapSize: 0.08,
            depthTest: false,
          });
          const line = new THREE.Line(geo, mat);
          line.computeLineDistances();
          line.renderOrder = 15;
          ctx.measureGroup.add(line);

          // Segment distance labels
          for (let i = 0; i < pts.length - 1; i++) {
            const d = pts[i].distanceTo(pts[i + 1]);
            const mid = new THREE.Vector3().addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5);
            const sp = createTextSprite(`${d.toFixed(3)} Å`, '#1D4ED8', 'rgba(239,246,255,0.96)', 0.3);
            sp.position.copy(mid);
            ctx.measureGroup.add(sp);
          }

          // Valence angle label when 3 atoms selected
          if (pts.length === 3) {
            const v1 = new THREE.Vector3().subVectors(pts[0], pts[1]).normalize();
            const v2 = new THREE.Vector3().subVectors(pts[2], pts[1]).normalize();
            const deg = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1)));
            const bis = new THREE.Vector3().addVectors(v1, v2).normalize();
            const sp = createTextSprite(`${deg.toFixed(1)}°`, '#0F172A', 'rgba(241,245,249,0.96)', 0.32);
            sp.position.copy(pts[1]).addScaledVector(bis, 0.55);
            ctx.measureGroup.add(sp);
          }
        }
      }
      ctx.requestRender();
    }, [selectedAtoms, atoms]);

    // 8. Extract Marching Tetrahedra isosurfaces when grid or isovalue changes
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;

      disposeGroup(ctx.orbitalGroup);
      ctx.posFrontMeshes = [];
      ctx.posBackMeshes = [];
      ctx.negFrontMeshes = [];
      ctx.negBackMeshes = [];
      ctx.posFrontMat = null;
      ctx.posBackMat = null;
      ctx.negFrontMat = null;
      ctx.negBackMat = null;

      if (!showOrbital || !orbitalGrid) {
        onIsoStatsRef.current?.(null);
        ctx.requestRender();
        return;
      }

      const palette = ORBITAL_PALETTES.find((p) => p.id === paletteId) ?? ORBITAL_PALETTES[0];
      const { posLobes, negLobes, triangleCount, extractMs } = extractOrbitalIsosurfaces(
        orbitalGrid,
        isovalue
      );

      const posMats = buildOrbitalMaterials(palette.positive, orbitalMode, orbitalOpacity);
      const negMats = buildOrbitalMaterials(palette.negative, orbitalMode, orbitalOpacity);
      const showBack = orbitalMode === 'translucent';

      const posFrontMeshes: THREE.Mesh[] = [];
      const posBackMeshes: THREE.Mesh[] = [];
      for (const lobe of posLobes) {
        const backMesh = new THREE.Mesh(lobe.geometry, posMats.back);
        backMesh.position.set(lobe.center[0], lobe.center[1], lobe.center[2]);
        backMesh.renderOrder = 5;
        backMesh.visible = showBack;

        const frontMesh = new THREE.Mesh(lobe.geometry, posMats.front);
        frontMesh.position.set(lobe.center[0], lobe.center[1], lobe.center[2]);
        frontMesh.renderOrder = 6;

        ctx.orbitalGroup.add(backMesh, frontMesh);
        posBackMeshes.push(backMesh);
        posFrontMeshes.push(frontMesh);
      }

      const negFrontMeshes: THREE.Mesh[] = [];
      const negBackMeshes: THREE.Mesh[] = [];
      for (const lobe of negLobes) {
        const backMesh = new THREE.Mesh(lobe.geometry, negMats.back);
        backMesh.position.set(lobe.center[0], lobe.center[1], lobe.center[2]);
        backMesh.renderOrder = 5;
        backMesh.visible = showBack;

        const frontMesh = new THREE.Mesh(lobe.geometry, negMats.front);
        frontMesh.position.set(lobe.center[0], lobe.center[1], lobe.center[2]);
        frontMesh.renderOrder = 6;

        ctx.orbitalGroup.add(backMesh, frontMesh);
        negBackMeshes.push(backMesh);
        negFrontMeshes.push(frontMesh);
      }

      ctx.posFrontMeshes = posFrontMeshes;
      ctx.posBackMeshes = posBackMeshes;
      ctx.negFrontMeshes = negFrontMeshes;
      ctx.negBackMeshes = negBackMeshes;
      ctx.posFrontMat = posMats.front;
      ctx.posBackMat = posMats.back;
      ctx.negFrontMat = negMats.front;
      ctx.negBackMat = negMats.back;

      onIsoStatsRef.current?.({ triangles: triangleCount, extractMs });
      ctx.requestRender();
      // Only re-extract geometry when grid, showOrbital, or isovalue changes!
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orbitalGrid, showOrbital, isovalue]);

    // 9. Fast material-only update when mode, opacity, or palette changes (zero re-meshing!)
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      if (ctx.posFrontMeshes.length === 0 && ctx.negFrontMeshes.length === 0) return;

      const palette = ORBITAL_PALETTES.find((p) => p.id === paletteId) ?? ORBITAL_PALETTES[0];
      const posMats = buildOrbitalMaterials(palette.positive, orbitalMode, orbitalOpacity);
      const negMats = buildOrbitalMaterials(palette.negative, orbitalMode, orbitalOpacity);
      const showBack = orbitalMode === 'translucent';

      ctx.posFrontMat?.dispose();
      ctx.posBackMat?.dispose();
      ctx.negFrontMat?.dispose();
      ctx.negBackMat?.dispose();

      for (const m of ctx.posFrontMeshes) m.material = posMats.front;
      for (const m of ctx.posBackMeshes) {
        m.material = posMats.back;
        m.visible = showBack;
      }
      for (const m of ctx.negFrontMeshes) m.material = negMats.front;
      for (const m of ctx.negBackMeshes) {
        m.material = negMats.back;
        m.visible = showBack;
      }

      ctx.posFrontMat = posMats.front;
      ctx.posBackMat = posMats.back;
      ctx.negFrontMat = negMats.front;
      ctx.negBackMat = negMats.back;
      ctx.requestRender();
    }, [orbitalMode, orbitalOpacity, paletteId]);

    // 10. Normal-mode vibrational animation & static publication displacement vectors
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;

      disposeGroup(ctx.vibArrowsGroup);

      const hasVecs =
        !!vibMode?.displacements && vibMode.displacements.length === atoms.length && atoms.length > 0;

      if (!hasVecs || !vibMode) {
        vibAnimRef.current.active = false;
        vibAnimRef.current.displacements = [];
        vibAnimRef.current.phase = 0;
        // Snap molecule back to equilibrium geometry
        for (const entry of ctx.atomEntries) {
          entry.mesh.position.set(entry.baseX, entry.baseY, entry.baseZ);
          if (entry.halo) entry.halo.position.set(entry.baseX, entry.baseY, entry.baseZ);
          if (entry.label) entry.label.position.set(entry.baseX, entry.baseY + entry.radius + 0.24, entry.baseZ);
        }
        for (const seg of ctx.bondSegments) {
          const ea = ctx.atomEntries[seg.fromIdx];
          const ec = ctx.atomEntries[seg.toIdx];
          if (!ea || !ec) continue;
          _vecA.set(ea.baseX, ea.baseY, ea.baseZ);
          _vecB.set(ec.baseX, ec.baseY, ec.baseZ);
          _dir.subVectors(_vecB, _vecA);
          const len = _dir.length();
          if (len < 1e-4) continue;
          _dir.divideScalar(len);
          _quat.setFromUnitVectors(_up, _dir);
          _perp.set(0, 0, 1).cross(_dir);
          if (_perp.lengthSq() < 1e-4) _perp.set(1, 0, 0).cross(_dir);
          _perp.normalize();
          const halfLen = len * 0.5;
          _mid.copy(_vecA).addScaledVector(_dir, halfLen * 0.5).addScaledVector(_perp, seg.shift);
          seg.half1.position.copy(_mid);
          seg.half1.quaternion.copy(_quat);
          seg.half1.scale.set(seg.r, halfLen, seg.r);
          _mid.copy(_vecA).addScaledVector(_dir, halfLen * 1.5).addScaledVector(_perp, seg.shift);
          seg.half2.position.copy(_mid);
          seg.half2.quaternion.copy(_quat);
          seg.half2.scale.set(seg.r, halfLen, seg.r);
        }
        ctx.requestRender();
        return;
      }

      const scaledDisps = computeModeDisplacements(vibMode, vibAmplitudeMode, vibScale);
      vibAnimRef.current.displacements = scaledDisps;

      const shouldAnimate = vibPlaying && !vibStaticArrows;
      vibAnimRef.current.active = shouldAnimate;

      if (!shouldAnimate) {
        vibAnimRef.current.phase = 0;
        // Restore exact equilibrium coordinates when paused or showing static publication vectors
        for (const entry of ctx.atomEntries) {
          entry.mesh.position.set(entry.baseX, entry.baseY, entry.baseZ);
          if (entry.halo) entry.halo.position.set(entry.baseX, entry.baseY, entry.baseZ);
          if (entry.label) entry.label.position.set(entry.baseX, entry.baseY + entry.radius + 0.24, entry.baseZ);
        }
        for (const seg of ctx.bondSegments) {
          const ea = ctx.atomEntries[seg.fromIdx];
          const ec = ctx.atomEntries[seg.toIdx];
          if (!ea || !ec) continue;
          _vecA.set(ea.baseX, ea.baseY, ea.baseZ);
          _vecB.set(ec.baseX, ec.baseY, ec.baseZ);
          _dir.subVectors(_vecB, _vecA);
          const len = _dir.length();
          if (len < 1e-4) continue;
          _dir.divideScalar(len);
          _quat.setFromUnitVectors(_up, _dir);
          _perp.set(0, 0, 1).cross(_dir);
          if (_perp.lengthSq() < 1e-4) _perp.set(1, 0, 0).cross(_dir);
          _perp.normalize();
          const halfLen = len * 0.5;
          _mid.copy(_vecA).addScaledVector(_dir, halfLen * 0.5).addScaledVector(_perp, seg.shift);
          seg.half1.position.copy(_mid);
          seg.half1.quaternion.copy(_quat);
          seg.half1.scale.set(seg.r, halfLen, seg.r);
          _mid.copy(_vecA).addScaledVector(_dir, halfLen * 1.5).addScaledVector(_perp, seg.shift);
          seg.half2.position.copy(_mid);
          seg.half2.quaternion.copy(_quat);
          seg.half2.scale.set(seg.r, halfLen, seg.r);
        }
      }

      if (vibStaticArrows) {
        const isImag = vibMode.freqCm1 < -0.01;
        const arrowColor = isImag ? 0xdc2626 : 0x1d4ed8;
        const shaftMat = new THREE.MeshPhysicalMaterial({
          color: arrowColor,
          roughness: 0.25,
          metalness: 0.2,
          clearcoat: 0.3,
        });
        const shaftGeo = new THREE.CylinderGeometry(0.038, 0.038, 1, 14);
        const headGeo = new THREE.ConeGeometry(0.095, 1, 18);

        for (let i = 0; i < atoms.length; i++) {
          const entry = ctx.atomEntries[i];
          const d = scaledDisps[i];
          if (!entry || !d) continue;
          const amp = Math.hypot(d[0], d[1], d[2]);
          if (amp < 0.015) continue;

          const dir = new THREE.Vector3(d[0], d[1], d[2]).divideScalar(amp);
          const arrowLen = Math.max(0.24, amp * 2.25);
          const headLen = Math.min(0.26, Math.max(0.14, arrowLen * 0.36));
          const shaftLen = Math.max(0.1, arrowLen - headLen * 0.35);

          // Anchor inside outer edge of atom sphere so vector cleanly emerges for publication shots
          const startDist = entry.radius * 0.72;
          const grp = new THREE.Group();
          const shaft = new THREE.Mesh(shaftGeo, shaftMat);
          shaft.scale.set(1, shaftLen, 1);
          shaft.position.y = startDist + shaftLen * 0.5;
          grp.add(shaft);

          const head = new THREE.Mesh(headGeo, shaftMat);
          head.scale.set(1, headLen, 1);
          head.position.y = startDist + shaftLen + headLen * 0.5;
          grp.add(head);

          grp.position.set(entry.baseX, entry.baseY, entry.baseZ);
          grp.quaternion.setFromUnitVectors(_up, dir);
          ctx.vibArrowsGroup.add(grp);
        }
      }

      ctx.requestRender();
    }, [vibMode, vibPlaying, vibAmplitudeMode, vibScale, vibStaticArrows, atoms, bonds, moleculeStyle, geometryQuality, selectedAtoms, atomOverlayMode, atomOverlayColorMap]);

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDragging) setIsDragging(true);
    };
    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.currentTarget.contains(e.relatedTarget as Node)) return;
      setIsDragging(false);
    };
    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        onDropFiles(e.dataTransfer.files);
      }
    };

    return (
      <div
        className={`relative flex-1 h-full w-full bg-white overflow-hidden select-none ${
          measureMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Isolated empty mount container for WebGL canvas */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {/* Subtle academic top-left caption when dataset is loaded */}
        {hasDataset && viewportCaption && (
          <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-md bg-white/90 border border-slate-200 px-3 py-1.5 rounded-md text-xs text-slate-600 font-mono tabular-nums truncate">
            {viewportCaption}
          </div>
        )}

        {/* Orbital computation progress banner (no backdrop-blur over WebGL) */}
        {isComputingOrbital && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-md text-xs font-medium text-slate-700 shadow-sm">
            <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-[#1D4ED8] border-t-transparent animate-spin" />
            <span>{t('viewport.computingMo')}</span>
          </div>
        )}

        {/* Atomic charge / spin density heatmap legend */}
        {hasDataset && atomOverlayColorMap && (() => {
          const ov = resolveOverlayData(atomOverlayMode, atoms.length, atomicCharges, atomicSpins);
          if (!ov) return null;
          const grad = ov.isSpin
            ? 'bg-gradient-to-r from-[#D97706] via-[#F1F5F9] to-[#0D9488]'
            : 'bg-gradient-to-r from-[#DC2626] via-[#F1F5F9] to-[#2563EB]';
          const title = ov.isSpin
            ? `${t('pop.spinsShort')} (${ov.scheme})`
            : `${t('pop.chargesShort')} (${ov.scheme})`;
          return (
            <div className="pointer-events-none absolute bottom-4 left-4 z-10 w-52 rounded-md border border-slate-200 bg-white/95 px-3 py-2 shadow-sm">
              <div className="flex items-center justify-between text-[10px] font-medium text-slate-700 mb-1">
                <span>{title}</span>
                <span className="font-mono text-slate-400">e</span>
              </div>
              <div className={`h-2 w-full rounded-sm border border-slate-200 ${grad}`} />
              <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-600">
                <span>-{ov.maxAbs.toFixed(3)}</span>
                <span>0</span>
                <span>+{ov.maxAbs.toFixed(3)}</span>
              </div>
            </div>
          );
        })()}

        {/* Empty Canvas State (configurable startup mode or after clearing canvas) */}
        {!hasDataset && !contextLost && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F8FAFC] p-6">
            <div className="w-full max-w-lg rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <AtomIcon className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                {t('viewport.emptyTitle')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {t('viewport.emptyDesc')}{' '}
                <span className="font-mono text-xs text-slate-800">.out</span>,{' '}
                <span className="font-mono text-xs text-slate-800">.hess</span>,{' '}
                <span className="font-mono text-xs text-slate-800">.gbw</span>,{' '}
                <span className="font-mono text-xs text-slate-800">.json</span>{' '}
                (orca_2json),{' '}
                <span className="font-mono text-xs text-slate-800">.molden</span>,{' '}
                <span className="font-mono text-xs text-slate-800">.cube</span>{' '}
                {t('viewport.emptyAnd')}{' '}
                <span className="font-mono text-xs text-slate-800">.xyz</span>.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenFilePicker}
                  className="inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  {t('viewport.openFileBtn')}
                </button>
              </div>

              <div className="mt-6 pt-5 border-t border-slate-100">
                <div className="text-xs text-slate-500 mb-2.5">
                  {t('viewport.orLoadDemo')}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {DEMO_CATALOG.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onLoadDemo(d.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-slate-500" />
                      {localizeDemoName(d.id, locale)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Drag & Drop Active Overlay */}
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#1D4ED8]/8 border-2 border-dashed border-[#1D4ED8] m-3 rounded-lg">
            <div className="bg-white border border-slate-200 px-6 py-4 rounded-lg shadow-sm text-center">
              <Upload className="h-6 w-6 text-[#1D4ED8] mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-900">
                {t('viewport.dropHere')}
              </div>
              <div className="text-xs text-slate-500 font-mono mt-1">
                .out · .hess · .gbw · .json · .molden · .cube · .xyz
              </div>
            </div>
          </div>
        )}

        {/* WebGL Context Lost Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-50 p-6 text-center">
            <div className="max-w-sm rounded-lg border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-slate-900">
                {t('viewport.webglLostTitle')}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {t('viewport.webglLostDesc')}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
