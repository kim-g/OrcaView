import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import {
  AppSettings,
  CameraProjection,
  DecimalSeparator,
  DipoleConvention,
  GeometryQuality,
  GridResolution,
  MoleculeStyle,
  ORBITAL_PALETTES,
  OrbitalRenderMode,
  ScreenshotBackground,
  SecondaryEnergyUnit,
  StartupMode,
  UvVisBroadeningUnit,
  UvVisXAxis,
  UvVisYAxis,
} from '../types/quantum';
import { getFactorySettings } from '../utils/settings';

interface SettingsModalProps {
  open: boolean;
  savedSettings: AppSettings;
  currentLiveSettings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings, applyImmediately: boolean) => void;
}

type SettingsTab = 'startup' | 'scene' | 'orbitals' | 'export';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  savedSettings,
  currentLiveSettings,
  onClose,
  onSave,
}) => {
  const [tab, setTab] = useState<SettingsTab>('startup');
  const [draft, setDraft] = useState<AppSettings>(savedSettings);
  const [applyNow, setApplyNow] = useState(true);
  const importRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) setDraft(savedSettings);
  }, [open, savedSettings]);

  if (!open) return null;

  const maxCores =
    typeof navigator !== 'undefined' && navigator.hardwareConcurrency
      ? Math.max(4, Math.min(navigator.hardwareConcurrency, 16))
      : 16;

  const patch = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'orcaview-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AppSettings>;
      setDraft({ ...getFactorySettings(), ...parsed, version: 1 });
    } catch {
      // ignore invalid json silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Настройки визуализации по умолчанию
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Сохраняются локально и применяются при каждом запуске и открытии нового файла.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Закрыть настройки"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 pb-2 border-b border-slate-100 bg-[#F8FAFC]">
          {(
            [
              { id: 'startup', label: 'Старт' },
              { id: 'scene', label: '3D и диполь' },
              { id: 'orbitals', label: 'Орбитали и CPU' },
              { id: 'export', label: 'Скриншоты и единицы' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm">
          {tab === 'startup' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  Что открывать при запуске программы
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'empty', title: 'Пустой холст', desc: 'Чистая область для перетаскивания ваших файлов' },
                      { id: 'demo-formaldehyde', title: 'Демо: Формальдегид (CH₂O)', desc: 'Орбитали n / π* и диполь 2.37 D' },
                      { id: 'demo-benzene', title: 'Демо: Бензол (C₆H₆)', desc: 'Сопряжённые π-орбитали D₆h' },
                      { id: 'demo-water', title: 'Демо: Вода (H₂O)', desc: 'Компактная молекула C₂v, μ = 1.85 D' },
                    ] as { id: StartupMode; title: string; desc: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch('startupMode', opt.id)}
                      className={`text-left rounded-md border p-3 transition-colors cursor-pointer ${
                        draft.startupMode === opt.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-100 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Автоматически строить HOMO при открытии файла
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Если в файле есть базис GTO или сетка .cube, сразу вычисляет 3D-изоповерхность.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.autoRenderHomo}
                  onChange={(e) => patch('autoRenderHomo', e.target.checked)}
                  className="h-4 w-4 accent-[#1D4ED8] cursor-pointer"
                />
              </label>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft({ ...currentLiveSettings, startupMode: draft.startupMode, autoRenderHomo: draft.autoRenderHomo })}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Взять параметры с текущей сцены
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Экспорт JSON
                </button>
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Импорт JSON
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportJson(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          )}

          {tab === 'scene' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Стиль молекулы
                  </label>
                  <select
                    value={draft.moleculeStyle}
                    onChange={(e) => patch('moleculeStyle', e.target.value as MoleculeStyle)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="ball-and-stick">Шаростержневая (Ball-and-Stick)</option>
                    <option value="stick">Стержневая (Stick)</option>
                    <option value="cpk">Ван-дер-Ваальсова (CPK)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Проекция камеры
                  </label>
                  <select
                    value={draft.cameraProjection}
                    onChange={(e) => patch('cameraProjection', e.target.value as CameraProjection)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="perspective">Перспективная</option>
                    <option value="orthographic">Ортографическая (для статей)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Детализация 3D-геометрии
                  </label>
                  <select
                    value={draft.geometryQuality}
                    onChange={(e) => patch('geometryQuality', e.target.value as GeometryQuality)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="standard">Стандарт (22 сегм.)</option>
                    <option value="high">Высокое (36 сегм.)</option>
                    <option value="ultra">Ультра (56 сегм., максимум полигонов)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Конвенция дипольного момента
                  </label>
                  <select
                    value={draft.dipoleConvention}
                    onChange={(e) => patch('dipoleConvention', e.target.value as DipoleConvention)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="chemistry">Химическая (δ+ → δ−)</option>
                    <option value="physics">Физическая (− → +)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">Масштаб стрелки диполя</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {draft.dipoleScale.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.4}
                  step={0.1}
                  value={draft.dipoleScale}
                  onChange={(e) => patch('dipoleScale', Number.parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">Показывать вектор дипольного момента</span>
                  <input
                    type="checkbox"
                    checked={draft.showDipole}
                    onChange={(e) => patch('showDipole', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">Показывать оси координат XYZ</span>
                  <input
                    type="checkbox"
                    checked={draft.showAxes}
                    onChange={(e) => patch('showAxes', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-slate-700">Показывать подписи атомов (C1, O2…)</span>
                  <input
                    type="checkbox"
                    checked={draft.showAtomLabels}
                    onChange={(e) => patch('showAtomLabels', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <div>
                    <div className="text-slate-700">Размер подписей независим от масштаба</div>
                    <div className="text-[11px] text-slate-500">
                      Сохраняет постоянный экранный размер при приближении/отдалении камеры.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.labelFixedSize}
                    onChange={(e) => patch('labelFixedSize', e.target.checked)}
                    className="h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">Базовый размер подписей</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {draft.labelScale.toFixed(1)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.1}
                    value={draft.labelScale}
                    onChange={(e) => patch('labelScale', Number.parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'orbitals' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Режим изоповерхности
                  </label>
                  <select
                    value={draft.orbitalMode}
                    onChange={(e) => patch('orbitalMode', e.target.value as OrbitalRenderMode)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="translucent">Полупрозрачная (стекло)</option>
                    <option value="solid">Сплошная (сатин)</option>
                    <option value="wireframe">Каркасная (wireframe)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Разрешение 3D-сетки по умолчанию
                  </label>
                  <select
                    value={draft.gridResolution}
                    onChange={(e) =>
                      patch('gridResolution', Number.parseInt(e.target.value, 10) as GridResolution)
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-800"
                  >
                    <option value={40}>40³ (64 000 вокселей — мгновенно)</option>
                    <option value={56}>56³ (175 616 вокселей — баланс)</option>
                    <option value={72}>72³ (373 248 вокселей — высокое)</option>
                    <option value={96}>96³ (884 736 вокселей — ультра)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Цветовая палитра фаз (+ / −)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ORBITAL_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => patch('paletteId', pal.id)}
                      className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-xs cursor-pointer ${
                        draft.paletteId === pal.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-slate-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex h-4 w-7 overflow-hidden rounded border border-slate-300 shrink-0">
                        <span className="w-1/2 h-full" style={{ backgroundColor: pal.positive }} />
                        <span className="w-1/2 h-full" style={{ backgroundColor: pal.negative }} />
                      </span>
                      <span className="truncate">{pal.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">Isovalue по умолчанию</span>
                    <span className="font-mono tabular-nums">±{draft.isovalue.toFixed(3)} a.u.</span>
                  </div>
                  <input
                    type="range"
                    min={0.005}
                    max={0.18}
                    step={0.002}
                    value={draft.isovalue}
                    onChange={(e) => patch('isovalue', Number.parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">Непрозрачность</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(draft.orbitalOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={0.95}
                    step={0.05}
                    value={draft.orbitalOpacity}
                    onChange={(e) => patch('orbitalOpacity', Number.parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">Потоки CPU (Web Workers)</span>
                    <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">
                      {draft.workerThreads} / {maxCores}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={maxCores}
                    step={1}
                    value={Math.min(draft.workerThreads, maxCores)}
                    onChange={(e) => patch('workerThreads', Number.parseInt(e.target.value, 10))}
                    className="w-full"
                  />
                  <div className="text-[11px] text-slate-500">
                    Параллельный расчёт ψ(x,y,z) без блокировки интерфейса.
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">LRU-кеш орбиталей (ОЗУ)</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {draft.gridCacheLimit} шт.
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={32}
                    step={2}
                    value={draft.gridCacheLimit}
                    onChange={(e) => patch('gridCacheLimit', Number.parseInt(e.target.value, 10))}
                    className="w-full"
                  />
                  <div className="text-[11px] text-slate-500">
                    Мгновенное переключение между ранее открытыми орбиталями.
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Дополнительная единица для щели ΔE (помимо эВ и a.u.)
                </label>
                <select
                  value={draft.secondaryEnergyUnit}
                  onChange={(e) =>
                    patch('secondaryEnergyUnit', e.target.value as SecondaryEnergyUnit)
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                >
                  <option value="kjmol">кДж/моль (1 Eh = 2625.50 кДж/моль)</option>
                  <option value="kcalmol">ккал/моль (1 Eh = 627.51 ккал/моль)</option>
                  <option value="cm1">см⁻¹ (1 Eh = 219 474.6 см⁻¹)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Фон скриншота по умолчанию
                  </label>
                  <select
                    value={draft.screenshotBg}
                    onChange={(e) =>
                      patch('screenshotBg', e.target.value as ScreenshotBackground)
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="white">Чистый белый (#FFFFFF)</option>
                    <option value="slate">Светлый сланец (#F8FAFC)</option>
                    <option value="transparent">Прозрачный альфа-канал (PNG)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Масштаб разрешения PNG
                  </label>
                  <select
                    value={draft.screenshotScale}
                    onChange={(e) =>
                      patch(
                        'screenshotScale',
                        Number.parseInt(e.target.value, 10) as 1 | 2 | 3 | 4
                      )
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-800"
                  >
                    <option value={1}>1× (экранное)</option>
                    <option value={2}>2× (HiDPI для презентаций)</option>
                    <option value={3}>3× (для статей, до 4K)</option>
                    <option value={4}>4× (максимальное, ограничено 4096 px)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Разделитель дробей (Excel / CSV)
                  </label>
                  <select
                    value={draft.decimalSeparator}
                    onChange={(e) => patch('decimalSeparator', e.target.value as DecimalSeparator)}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800"
                  >
                    <option value=",">Запятая (1,23 · CSV с «;» — русский Excel)</option>
                    <option value=".">Точка (1.23 · CSV с «,» — международный)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-800">
                    <span>Ширина гауссиана ИК (FWHM)</span>
                    <span className="font-mono tabular-nums text-[#1D4ED8]">{draft.irFwhm} см⁻¹</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={150}
                    step={2}
                    value={draft.irFwhm}
                    onChange={(e) => patch('irFwhm', Number.parseInt(e.target.value, 10))}
                    className="w-full mt-2"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-800">
                  Спектр UV-Vis (TD-DFT) по умолчанию
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Единицы FWHM
                    </label>
                    <select
                      value={draft.uvVisBroadeningUnit}
                      onChange={(e) =>
                        patch('uvVisBroadeningUnit', e.target.value as UvVisBroadeningUnit)
                      }
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="ev">эВ (энергия)</option>
                      <option value="nm">нм (длина волны)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Ось X
                    </label>
                    <select
                      value={draft.uvVisXAxis}
                      onChange={(e) => patch('uvVisXAxis', e.target.value as UvVisXAxis)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="nm">Длина волны (нм)</option>
                      <option value="ev">Энергия (эВ)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Шкала Y
                    </label>
                    <select
                      value={draft.uvVisYAxis}
                      onChange={(e) => patch('uvVisYAxis', e.target.value as UvVisYAxis)}
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="eps">ε, л/(моль·см)</option>
                      <option value="fosc">f_osc</option>
                      <option value="norm">Норм. (0…1)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>FWHM UV-Vis (эВ)</span>
                      <span className="font-mono tabular-nums text-[#1D4ED8]">
                        {draft.uvVisFwhmEv.toFixed(2)} эВ
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1.5}
                      step={0.01}
                      value={draft.uvVisFwhmEv}
                      onChange={(e) => patch('uvVisFwhmEv', Number.parseFloat(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>FWHM UV-Vis (нм)</span>
                      <span className="font-mono tabular-nums text-[#1D4ED8]">
                        {draft.uvVisFwhmNm} нм
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={100}
                      step={1}
                      value={draft.uvVisFwhmNm}
                      onChange={(e) => patch('uvVisFwhmNm', Number.parseInt(e.target.value, 10))}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC]">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDraft(getFactorySettings())}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Сбросить
            </button>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={applyNow}
                onChange={(e) => setApplyNow(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#1D4ED8]"
              />
              Применить сейчас
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft, applyNow);
                onClose();
              }}
              className="rounded-md bg-[#1D4ED8] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Сохранить настройки
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
