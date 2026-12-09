import * as THREE from 'three';

type ControlEventType = 'start' | 'change';

export interface FreeTrackballOptions {
  enableDamping?: boolean;
  /** Exponential damping decay rate (1/s) for inertia after release */
  damping?: number;
  rotateSpeed?: number;
  panSpeed?: number;
  zoomSpeed?: number;
  minDistance?: number;
  maxDistance?: number;
  minZoom?: number;
  maxZoom?: number;
}

type InteractionMode = 'none' | 'rotate' | 'pan' | 'touch-pan-zoom';

const _offset = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _screenUp = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _shift = new THREE.Vector3();

/**
 * Computes an orthonormal camera basis from the current view vector and `up` vector,
 * guaranteeing stability even after arbitrary continuous rotations across poles.
 */
export function computeScreenBasis(
  position: THREE.Vector3,
  target: THREE.Vector3,
  up: THREE.Vector3,
  outForward: THREE.Vector3,
  outRight: THREE.Vector3,
  outScreenUp: THREE.Vector3
): boolean {
  outForward.subVectors(target, position);
  if (outForward.lengthSq() < 1e-14) return false;
  outForward.normalize();

  outRight.crossVectors(outForward, up);
  if (outRight.lengthSq() < 1e-10) {
    outRight.set(1, 0, 0).cross(outForward);
    if (outRight.lengthSq() < 1e-10) {
      outRight.set(0, 0, 1).cross(outForward);
    }
  }
  outRight.normalize();
  outScreenUp.crossVectors(outRight, outForward).normalize();
  return true;
}

/**
 * Pure quaternion rotation of `(position, up)` around `target` using screen-plane angular deltas.
 * - `dYawRad > 0` orbits camera left (visually rotating object right around `screenUp`).
 * - `dPitchRad > 0` orbits camera down (visually rotating object up around `right`).
 * Never uses Euler or spherical polar coordinates, allowing infinite 360° rotation across all axes.
 */
export function applyScreenOrbitDelta(
  position: THREE.Vector3,
  target: THREE.Vector3,
  up: THREE.Vector3,
  dYawRad: number,
  dPitchRad: number
): void {
  _offset.subVectors(position, target);
  if (_offset.lengthSq() < 1e-14) return;
  if (!computeScreenBasis(position, target, up, _forward, _right, _screenUp)) return;

  // Geodesic single-axis rotation in the screen plane (zero unintended view-axis roll)
  _axis
    .set(0, 0, 0)
    .addScaledVector(_screenUp, -dYawRad)
    .addScaledVector(_right, dPitchRad);

  const angle = _axis.length();
  if (angle < 1e-12) return;
  _axis.divideScalar(angle);

  _quat.setFromAxisAngle(_axis, angle);
  _offset.applyQuaternion(_quat);
  up.applyQuaternion(_quat);

  // Re-orthogonalize `up` against new view direction to prevent floating-point drift
  position.copy(target).add(_offset);
  _forward.copy(_offset).negate().normalize();
  _right.crossVectors(_forward, up);
  if (_right.lengthSq() > 1e-12) {
    _right.normalize();
    up.crossVectors(_right, _forward).normalize();
  } else {
    up.normalize();
  }
}

/**
 * Free 3D quaternion trackball camera controller with smooth inertia,
 * unified Perspective + Orthographic pan/zoom, and multi-touch support.
 */
export class FreeTrackballControls {
  public object: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  public domElement: HTMLElement;
  public target = new THREE.Vector3();

  public enableDamping: boolean;
  public damping: number;
  public rotateSpeed: number;
  public panSpeed: number;
  public zoomSpeed: number;
  public minDistance: number;
  public maxDistance: number;
  public minZoom: number;
  public maxZoom: number;

  private listeners: Record<ControlEventType, Set<() => void>> = {
    start: new Set(),
    change: new Set(),
  };

  private pointers = new Map<number, { x: number; y: number }>();
  private mode: InteractionMode = 'none';
  private dragStartPos = { x: 0, y: 0 };
  private dragMoved = false;
  private lastTouchDist = 0;
  private lastTouchMid = { x: 0, y: 0 };

  // Angular inertia velocities (rad/s in screen plane)
  private velYaw = 0;
  private velPitch = 0;
  private lastMoveTime = 0;

  // Smooth zoom inertia velocity (log-scale / s)
  private velZoom = 0;

  // Coalesced pointer/wheel flags
  private isDisposed = false;

  constructor(
    object: THREE.PerspectiveCamera | THREE.OrthographicCamera,
    domElement: HTMLElement,
    opts: FreeTrackballOptions = {}
  ) {
    this.object = object;
    this.domElement = domElement;
    this.enableDamping = opts.enableDamping ?? true;
    this.damping = opts.damping ?? 7.5;
    this.rotateSpeed = opts.rotateSpeed ?? 1.05;
    this.panSpeed = opts.panSpeed ?? 1.0;
    this.zoomSpeed = opts.zoomSpeed ?? 1.1;
    this.minDistance = opts.minDistance ?? 0.5;
    this.maxDistance = opts.maxDistance ?? 120;
    this.minZoom = opts.minZoom ?? 0.08;
    this.maxZoom = opts.maxZoom ?? 25;

    this.domElement.style.touchAction = 'none';
    this.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.domElement.addEventListener('pointermove', this.onPointerMove);
    this.domElement.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('pointercancel', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
  }

  public addEventListener(type: ControlEventType, fn: () => void): void {
    this.listeners[type].add(fn);
  }

  public removeEventListener(type: ControlEventType, fn: () => void): void {
    this.listeners[type].delete(fn);
  }

  private emit(type: ControlEventType): void {
    for (const fn of this.listeners[type]) {
      fn();
    }
  }

  /** Immediately clears any residual rotational or zoom inertia. */
  public stopInertia(): void {
    this.velYaw = 0;
    this.velPitch = 0;
    this.velZoom = 0;
  }

  private getRotRadPerPx(): number {
    const h = Math.max(this.domElement.clientHeight, 240);
    return (Math.PI * 1.45 * this.rotateSpeed) / h;
  }

  private applyPanDelta(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    if (
      !computeScreenBasis(
        this.object.position,
        this.target,
        this.object.up,
        _forward,
        _right,
        _screenUp
      )
    ) {
      return;
    }

    const h = Math.max(this.domElement.clientHeight, 1);
    let worldPerPx: number;
    if (this.object instanceof THREE.OrthographicCamera) {
      const visH = (this.object.top - this.object.bottom) / Math.max(this.object.zoom, 1e-4);
      worldPerPx = visH / h;
    } else {
      const dist = this.object.position.distanceTo(this.target);
      const visH = 2 * Math.tan(THREE.MathUtils.degToRad(this.object.fov * 0.5)) * dist;
      worldPerPx = visH / h;
    }

    _shift
      .set(0, 0, 0)
      .addScaledVector(_right, -dx * worldPerPx * this.panSpeed)
      .addScaledVector(_screenUp, dy * worldPerPx * this.panSpeed);

    this.object.position.add(_shift);
    this.target.add(_shift);
    this.object.lookAt(this.target);
  }

  private applyZoomFactor(scale: number): void {
    if (!Number.isFinite(scale) || scale <= 0) return;
    if (this.object instanceof THREE.OrthographicCamera) {
      const nextZoom = THREE.MathUtils.clamp(
        this.object.zoom / scale,
        this.minZoom,
        this.maxZoom
      );
      if (Math.abs(nextZoom - this.object.zoom) > 1e-6) {
        this.object.zoom = nextZoom;
        this.object.updateProjectionMatrix();
      }
    } else {
      _offset.subVectors(this.object.position, this.target);
      const len = _offset.length();
      if (len < 1e-9) return;
      const nextLen = THREE.MathUtils.clamp(len * scale, this.minDistance, this.maxDistance);
      _offset.multiplyScalar(nextLen / len);
      this.object.position.copy(this.target).add(_offset);
    }
    this.object.lookAt(this.target);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.isDisposed) return;

    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer cannot be captured
    }

    if (this.pointers.size === 1) {
      this.dragStartPos = { x: e.clientX, y: e.clientY };
      this.dragMoved = false;
      this.stopInertia();

      const wantsPan =
        e.button === 2 ||
        e.button === 1 ||
        (e.button === 0 && (e.shiftKey || e.ctrlKey || e.metaKey));

      if (wantsPan) {
        this.mode = 'pan';
      } else if (e.button === 0 || e.pointerType !== 'mouse') {
        this.mode = 'rotate';
      } else {
        this.mode = 'none';
      }

      if (this.mode !== 'none') {
        this.lastMoveTime = performance.now();
        this.emit('start');
      }
    } else if (this.pointers.size === 2) {
      this.stopInertia();
      this.mode = 'touch-pan-zoom';
      const pts = Array.from(this.pointers.values());
      this.lastTouchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.lastTouchMid = {
        x: (pts[0].x + pts[1].x) * 0.5,
        y: (pts[0].y + pts[1].y) * 0.5,
      };
      this.emit('start');
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.isDisposed) return;
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (!this.dragMoved) {
      const totalMove = Math.hypot(
        e.clientX - this.dragStartPos.x,
        e.clientY - this.dragStartPos.y
      );
      if (totalMove > 2.5) {
        this.dragMoved = true;
      }
    }

    if (this.mode === 'rotate' && this.pointers.size === 1) {
      if (dx === 0 && dy === 0) return;
      const radPerPx = this.getRotRadPerPx();
      const dYaw = dx * radPerPx;
      const dPitch = -dy * radPerPx;

      applyScreenOrbitDelta(
        this.object.position,
        this.target,
        this.object.up,
        dYaw,
        dPitch
      );
      this.object.lookAt(this.target);

      const now = performance.now();
      const dtSec = THREE.MathUtils.clamp((now - this.lastMoveTime) / 1000, 0.004, 0.06);
      this.lastMoveTime = now;

      if (this.enableDamping && this.dragMoved) {
        const instYaw = THREE.MathUtils.clamp(dYaw / dtSec, -18, 18);
        const instPitch = THREE.MathUtils.clamp(dPitch / dtSec, -18, 18);
        // Smooth EMA preserves fling inertia while preventing micro-jitter spikes
        const blend = 0.45;
        this.velYaw = this.velYaw * (1 - blend) + instYaw * blend;
        this.velPitch = this.velPitch * (1 - blend) + instPitch * blend;
      }

      this.emit('change');
    } else if (this.mode === 'pan' && this.pointers.size === 1) {
      this.applyPanDelta(dx, dy);
      this.emit('change');
    } else if (this.mode === 'touch-pan-zoom' && this.pointers.size === 2) {
      const pts = Array.from(this.pointers.values());
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);

      this.applyPanDelta(midX - this.lastTouchMid.x, midY - this.lastTouchMid.y);
      if (this.lastTouchDist > 4 && dist > 4) {
        const ratio = Math.pow(this.lastTouchDist / dist, this.zoomSpeed);
        this.applyZoomFactor(ratio);
      }
      this.lastTouchMid = { x: midX, y: midY };
      this.lastTouchDist = dist;
      this.emit('change');
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.isDisposed) return;
    this.pointers.delete(e.pointerId);
    try {
      if (this.domElement.hasPointerCapture(e.pointerId)) {
        this.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (this.mode === 'rotate') {
      const idleMs = performance.now() - this.lastMoveTime;
      // If user held still before releasing or clicked without dragging, do not coast
      if (!this.enableDamping || !this.dragMoved || idleMs > 55) {
        this.velYaw = 0;
        this.velPitch = 0;
      } else if (Math.hypot(this.velYaw, this.velPitch) > 0.01) {
        this.emit('change');
      }
    }

    if (this.pointers.size === 1 && this.mode === 'touch-pan-zoom') {
      // Wait for user to lift remaining finger instead of sudden jump
      this.mode = 'none';
    } else if (this.pointers.size === 0) {
      this.mode = 'none';
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.isDisposed) return;
    e.preventDefault();
    this.emit('start');

    let dy = e.deltaY;
    if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) dy *= 24;
    else if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) dy *= 240;
    dy = THREE.MathUtils.clamp(dy, -320, 320);

    const logDelta = (dy * 0.0016) * this.zoomSpeed;
    if (this.enableDamping) {
      this.velZoom = THREE.MathUtils.clamp(this.velZoom + logDelta * 12, -8, 8);
      this.emit('change');
    } else {
      this.applyZoomFactor(Math.exp(logDelta));
      this.emit('change');
    }
  };

  /**
   * Advances inertial coasting when idle after pointer release or wheel input.
   * Returns `true` if the camera moved and another animation frame is required.
   */
  public update(dtSeconds = 1 / 60): boolean {
    const dt = THREE.MathUtils.clamp(dtSeconds, 0.001, 0.05);
    let moved = false;

    // While actively holding pointer still, decay stored fling velocity so pause cancels fling
    if (this.mode === 'rotate') {
      const idleMs = performance.now() - this.lastMoveTime;
      if (idleMs > 30) {
        const holdDecay = Math.exp(-22 * dt);
        this.velYaw *= holdDecay;
        this.velPitch *= holdDecay;
      }
    } else if (this.enableDamping) {
      const angSpeed = Math.hypot(this.velYaw, this.velPitch);
      if (angSpeed > 1e-3) {
        applyScreenOrbitDelta(
          this.object.position,
          this.target,
          this.object.up,
          this.velYaw * dt,
          this.velPitch * dt
        );
        const decay = Math.exp(-this.damping * dt);
        this.velYaw *= decay;
        this.velPitch *= decay;
        if (Math.hypot(this.velYaw, this.velPitch) <= 1e-3) {
          this.velYaw = 0;
          this.velPitch = 0;
        }
        moved = true;
      } else {
        this.velYaw = 0;
        this.velPitch = 0;
      }
    } else {
      this.velYaw = 0;
      this.velPitch = 0;
    }

    if (this.enableDamping && Math.abs(this.velZoom) > 1e-3) {
      this.applyZoomFactor(Math.exp(this.velZoom * dt));
      this.velZoom *= Math.exp(-14 * dt);
      if (Math.abs(this.velZoom) <= 1e-3) {
        this.velZoom = 0;
      }
      moved = true;
    }

    this.object.lookAt(this.target);
    return moved;
  }

  public dispose(): void {
    this.isDisposed = true;
    this.pointers.clear();
    this.listeners.start.clear();
    this.listeners.change.clear();
    this.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.domElement.removeEventListener('pointercancel', this.onPointerUp);
    this.domElement.removeEventListener('wheel', this.onWheel);
  }
}
