import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Move,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import { useI18n } from '../i18n';

interface MoleculeNavPadProps {
  visible: boolean;
  onPan: (dx: number, dy: number) => void;
  onCenter: () => void;
  onRotate: (yawDeg: number, pitchDeg: number) => void;
  onRoll: (deg: number) => void;
  onResetView: () => void;
}

interface HoldButtonProps {
  title: string;
  ariaLabel: string;
  onAction: () => void;
  className?: string;
  children: React.ReactNode;
}

const HoldButton: React.FC<HoldButtonProps> = ({
  title,
  ariaLabel,
  onAction,
  className = '',
  children,
}) => {
  const actionRef = useRef(onAction);
  actionRef.current = onAction;
  const timeoutRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  const stop = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => stop, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    actionRef.current();
    stop();
    timeoutRef.current = window.setTimeout(() => {
      intervalRef.current = window.setInterval(() => {
        actionRef.current();
      }, 45);
    }, 220);
  };

  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      className={`flex items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:bg-[#1D4ED8] active:text-white active:border-[#1D4ED8] transition-colors cursor-pointer select-none ${className}`}
    >
      {children}
    </button>
  );
};

/**
 * Right-side collapsible panel (collapsed by default) with two D-pads
 * (screen-space pan + screen-space orbit rotation) and two clockwise /
 * counter-clockwise roll buttons underneath.
 */
export const MoleculeNavPad: React.FC<MoleculeNavPadProps> = ({
  visible,
  onPan,
  onCenter,
  onRotate,
  onRoll,
  onResetView,
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [fineStep, setFineStep] = useState(false);

  if (!visible) return null;

  const panUnit = fineStep ? 0.25 : 1.0;
  const rotDeg = fineStep ? 1.5 : 7.5;
  const rollDeg = fineStep ? 1.5 : 7.5;

  if (!open) {
    return (
      <div className="absolute right-0 top-1/2 -translate-y-1/2 z-20">
        <button
          type="button"
          onClick={() => setOpen(true)}
          title={t('nav.openPanel')}
          aria-label={t('nav.openPanel')}
          className="flex flex-col items-center gap-1 rounded-l-md border border-r-0 border-slate-200 bg-white/95 px-1.5 py-2.5 text-slate-600 shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <Move className="h-3.5 w-3.5 text-slate-700" />
        </button>
      </div>
    );
  }

  return (
    <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-[144px] rounded-lg border border-slate-200 bg-white/95 p-2.5 shadow-md">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
        <span className="text-[11px] font-semibold text-slate-700 truncate">
          {t('nav.title')}
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          title={t('nav.collapsePanel')}
          aria-label={t('nav.collapsePanel')}
          className="flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* D-pad 1: Pan (Move molecule) */}
      <div className="mb-2.5">
        <div className="text-[10px] font-medium text-slate-500 text-center mb-1">
          {t('nav.pan')}
        </div>
        <div className="grid grid-cols-3 gap-1 w-[104px] mx-auto">
          <div />
          <HoldButton
            title={t('nav.panUp')}
            ariaLabel={t('nav.panUp')}
            onAction={() => onPan(0, panUnit)}
            className="h-7 w-8"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </HoldButton>
          <div />
          <HoldButton
            title={t('nav.panLeft')}
            ariaLabel={t('nav.panLeft')}
            onAction={() => onPan(-panUnit, 0)}
            className="h-7 w-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </HoldButton>
          <button
            type="button"
            onClick={onCenter}
            title={t('nav.center')}
            aria-label={t('nav.center')}
            className="flex h-7 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <Crosshair className="h-3 w-3" />
          </button>
          <HoldButton
            title={t('nav.panRight')}
            ariaLabel={t('nav.panRight')}
            onAction={() => onPan(panUnit, 0)}
            className="h-7 w-8"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </HoldButton>
          <div />
          <HoldButton
            title={t('nav.panDown')}
            ariaLabel={t('nav.panDown')}
            onAction={() => onPan(0, -panUnit)}
            className="h-7 w-8"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </HoldButton>
          <div />
        </div>
      </div>

      {/* D-pad 2: Rotate (Orbit molecule) */}
      <div className="mb-2.5">
        <div className="text-[10px] font-medium text-slate-500 text-center mb-1">
          {t('nav.rotate')}
        </div>
        <div className="grid grid-cols-3 gap-1 w-[104px] mx-auto">
          <div />
          <HoldButton
            title={t('nav.rotUp')}
            ariaLabel={t('nav.rotUp')}
            onAction={() => onRotate(0, rotDeg)}
            className="h-7 w-8"
          >
            <ChevronUp className="h-4 w-4" />
          </HoldButton>
          <div />
          <HoldButton
            title={t('nav.rotLeft')}
            ariaLabel={t('nav.rotLeft')}
            onAction={() => onRotate(-rotDeg, 0)}
            className="h-7 w-8"
          >
            <ChevronLeft className="h-4 w-4" />
          </HoldButton>
          <button
            type="button"
            onClick={onResetView}
            title={t('nav.resetView')}
            aria-label={t('nav.resetView')}
            className="flex h-7 w-8 items-center justify-center rounded border border-slate-200 bg-white text-[9px] font-mono font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            0°
          </button>
          <HoldButton
            title={t('nav.rotRight')}
            ariaLabel={t('nav.rotRight')}
            onAction={() => onRotate(rotDeg, 0)}
            className="h-7 w-8"
          >
            <ChevronRight className="h-4 w-4" />
          </HoldButton>
          <div />
          <HoldButton
            title={t('nav.rotDown')}
            ariaLabel={t('nav.rotDown')}
            onAction={() => onRotate(0, -rotDeg)}
            className="h-7 w-8"
          >
            <ChevronDown className="h-4 w-4" />
          </HoldButton>
          <div />
        </div>
      </div>

      {/* Two buttons underneath: Roll counter-clockwise / clockwise */}
      <div className="mb-2">
        <div className="text-[10px] font-medium text-slate-500 text-center mb-1">
          {t('nav.roll')}
        </div>
        <div className="grid grid-cols-2 gap-1.5 w-[104px] mx-auto">
          <HoldButton
            title={t('nav.rollCcw')}
            ariaLabel={t('nav.rollCcw')}
            onAction={() => onRoll(-rollDeg)}
            className="h-8 gap-1 text-[10px] font-mono"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </HoldButton>
          <HoldButton
            title={t('nav.rollCw')}
            ariaLabel={t('nav.rollCw')}
            onAction={() => onRoll(rollDeg)}
            className="h-8 gap-1 text-[10px] font-mono"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </HoldButton>
        </div>
      </div>

      {/* Step size toggle: normal vs fine */}
      <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setFineStep(true)}
          className={`flex-1 rounded py-1 text-[10px] font-medium transition-colors cursor-pointer ${
            fineStep
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t('nav.stepFine')}
        </button>
        <button
          type="button"
          onClick={() => setFineStep(false)}
          className={`flex-1 rounded py-1 text-[10px] font-medium transition-colors cursor-pointer ${
            !fineStep
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t('nav.stepNormal')}
        </button>
      </div>
    </div>
  );
};
