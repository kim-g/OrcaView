<div align="center">

<img src="public/icon.svg" alt="OrcaView Logo" width="76" height="76" />

# OrcaView

**Offline-capable Desktop PWA Visualizer for ORCA 6.0.0+ Quantum Chemistry Outputs**
**Офлайн Desktop PWA визуализатор квантово-химических расчётов ORCA 6.0.0+**

[![Live App](https://img.shields.io/badge/Live-orca.kim--g.ru-2563EB?style=flat-square&logo=googlechrome&logoColor=white)](https://orca.kim-g.ru/)
[![React](https://img.shields.io/badge/React-19-0EA5E9?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-0F172A?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-059669?style=flat-square)](https://orca.kim-g.ru/)

**Language / Язык:** [English](#-english) · [Русский](#-русский)

<br />

<img src="docs/images/hero-banner.jpg" alt="OrcaView — 3D Molecular Structure, Orbital Isosurfaces and Dipole Vector" width="100%" />

</div>

---

## 🇬🇧 English

### Overview

**OrcaView** is a fast, browser-based and installable **Desktop PWA** designed for everyday inspection and publication-ready figure export of **ORCA 6.0.0+** (and ORCA 5) quantum chemistry calculations. Everything runs **100% locally in your browser** — no files are ever uploaded to a remote server, and once installed as a PWA, the application works completely offline.

- 🌐 **Live deployment:** [https://orca.kim-g.ru/](https://orca.kim-g.ru/)
- 🎨 **Publication-first light theme** tailored for papers, theses, and presentations
- ⚡ **Multi-threaded Web Worker engine** for on-the-fly GTO molecular orbital evaluation (up to `96³` grid resolution with LRU caching)

---

### Key Features

| Module | Capabilities |
| :--- | :--- |
| **3D Structure Viewer** | Interactive Three.js WebGL viewport with **Ball-and-Stick**, **Stick**, and **CPK** styles, zoom-invariant 3D atom labels (`fixed size` & scale control), automatic bond-order perception, empty-canvas startup option, and HiDPI PNG screenshots to file or clipboard. |
| **Molecular Orbitals (MO)** | On-the-fly Gaussian Type Orbital (GTO) volumetric grid calculation in a parallel Web Worker pool + Marching Tetrahedra isosurface extraction (**translucent**, **solid**, and **wireframe** modes), adjustable isovalue, phase colors, and RKS/UKS orbital list. |
| **Frontier Orbitals & Dipole** | Interactive **HOMO–LUMO energy diagram** with gap reported directly in **eV** (`1 Eh = 27.211386245988 eV`), orbital occupancy overview, 3D **dipole moment vector** overlay, and Cartesian/magnitude table (`D` and `a.u.`). |
| **TD-DFT UV-Vis Spectra** | Automatic parsing of ORCA 6 (`0-1A -> 1-1A`) and ORCA 5 TD-DFT outputs (electric dipole with velocity dipole fallback), singlet/triplet `STATE N:` blocks, HOMO/LUMO orbital contribution matching (RKS & UKS), spin and `f_osc >= 0.001` filters, and interactive Gaussian-broadened spectrum viewer. |
| **IR Frequencies (`Freq`/`NumFreq`)** | Vibrational frequency parser with automatic **imaginary frequency alerts** (`< -50 cm⁻¹`), zero-mode tagging (`T/R`), interactive Gaussian IR spectrum plot, and publication export. |
| **Geometry Optimization** | Step-by-step optimization trajectory playback (**Play / Pause**, scrubber), interactive SVG energy convergence chart, and single-step or full multi-frame trajectory export. |
| **Settings & C# Export** | Persistent `localStorage` user defaults (rendering style, label sizes, decimal separator, UV-Vis/IR defaults) and a built-in **.NET 8 + WPF (C#)** starter project `.zip` exporter. |

---

### TD-DFT UV-Vis Spectrum & Transitions

<div align="center">
  <img src="docs/images/uvvis-spectrum.svg" alt="Simulated TD-DFT UV-Vis Absorption Spectrum with Gaussian Broadening and Curve Maxima" width="100%" />
</div>

- **Exact Gaussian broadening** (`ε` prefactor `1.3062974 × 10⁸`) configurable in **eV** or **nm** (FWHM slider)
- **Flexible axes:** X-axis in `nm` or `eV`; Y-axis in molar absorptivity `ε (L·mol⁻¹·cm⁻¹)`, oscillator strength `f_osc`, or normalized `0…1`, plus optional secondary right `f_osc` axis
- **True summed envelope maxima (`◆`):** sub-grid 3-point parabolic interpolation detects actual curve peaks (accounting for overlapping transitions where `λ_max` shifts away from individual vertical sticks)
- **Independent peak annotations** with automatic collision avoidance: curve maxima, stick wavelengths, electronic transitions (`S0→S1`), and leading orbital contributions (`H→L`)
- **Visible spectrum band** (`380–750 nm`), toggleable vertical stick transitions, interactive crosshair probe
- **Export:** HiDPI **PNG** (`2×`/`3×`), vector **SVG**, **clipboard PNG**, plus transitions table to **clipboard (TSV for Excel)**, **CSV** (UTF-8 BOM, `.`/`,` decimal toggle), and standards-compliant **Excel `.xlsx`** (via `write-excel-file`)

---

### IR Vibrational Spectra & Optimization Trajectories

<div align="center">
  <img src="docs/images/ir-opt-preview.svg" alt="IR Vibrational Spectrum and Geometry Optimization Convergence" width="100%" />
</div>

- **IR table & spectrum:** warns immediately when significant imaginary frequencies (`< -50 cm⁻¹`) are present, distinguishes small numerical noise from true saddle points, and plots broadened IR bands
- **Geometry export:** single step as `.xyz` or **MDL Molfile V2000 (`.mol`)** (compatible with ChemDraw, Avogadro, Chemcraft, Mercury, RDKit, OpenBabel), or entire optimization trajectory as **multi-frame `.xyz`**
- **Table export:** direct **TSV** paste into Excel, **CSV** (UTF-8 BOM with automatic `;`/`,` delimiter), and styled **`.xlsx`** workbook

---

### Supported File Formats

| Extension | Content Parsed |
| :--- | :--- |
| `.out` / `.log` | ORCA 5 & 6.0+ text output: geometry, optimization steps & energies, dipole moment, orbital energies (HOMO/LUMO), `Freq`/`NumFreq` IR table, TD-DFT UV-Vis transitions & `STATE N:` orbital weights |
| `.json` | `orca_2json` output with full basis set & MO coefficients for 3D orbital isosurface rendering |
| `.molden` / `.molden.input` | Molden basis set & MO coefficients (`orca_2mkl basename -molden`) for 3D orbitals |
| `.cube` / `.cub` | Precomputed Gaussian Cube volumetric orbital/density grids |
| `.xyz` | Single-frame or multi-frame molecular coordinates |
| `.gbw` | Binary header inspector + built-in copyable CLI commands to convert via `orca_2json` or `orca_2mkl` |

> **Tip for `.gbw` orbital rendering:**
> ```bash
> # Recommended for ORCA 6.0+
> orca_2json job.gbw -property
> # Or export to Molden format
> orca_2mkl job -molden
> ```

---

### Project Architecture

```text
├── .github/workflows/
│   └── build-and-deploy.yml      # CI build, zip artifact, GitHub Release & lftp deploy
├── deploy/                       # Optional server-side update scripts (Bash, PHP webhook, BAT)
├── docs/images/                  # README visual assets
├── public/                       # PWA icons, manifest assets, Apache .htaccess
├── src/
│   ├── components/
│   │   ├── MoleculeViewport.tsx  # Three.js 3D viewer, orbitals, dipole, zoom-invariant labels
│   │   ├── InspectorPanel.tsx    # 5-tab inspector (Orbitals, Overview, IR, UV-Vis, Tools)
│   │   ├── BottomDock.tsx        # Optimization playback controls & quick actions
│   │   ├── HomoLumoDiagram.tsx   # Frontier MO diagram (eV)
│   │   ├── OptConvergenceChart.tsx # Interactive SVG optimization energy chart
│   │   ├── FrequenciesTab.tsx    # IR modes table, warnings & TSV/CSV/XLSX export
│   │   ├── IrSpectrumModal.tsx   # Broadened IR spectrum viewer & exporter
│   │   ├── UvVisTab.tsx          # TD-DFT transitions table, filters & export
│   │   ├── UvVisSpectrumModal.tsx # UV-Vis Gaussian spectrum viewer, peak maxima & export
│   │   ├── SettingsModal.tsx     # Persistent default preferences
│   │   ├── GbwHelperModal.tsx    # .gbw header inspector & conversion helper
│   │   ├── CSharpExportModal.tsx # .NET 8 + WPF starter project exporter
│   │   └── PWAInstallButton.tsx  # Native PWA install prompt
│   ├── quantum/
│   │   ├── parsers.ts            # ORCA .out/.json/.molden/.cube/.xyz/.gbw parsers
│   │   ├── gtoEval.ts            # Analytic GTO basis evaluation
│   │   ├── gtoWorker.ts          # Web Worker volumetric slice evaluator
│   │   ├── workerPool.ts         # Parallel worker pool + LRU grid cache
│   │   ├── marchingCubes.ts      # Marching Tetrahedra isosurface extractor
│   │   ├── analysis.ts           # Bond inference, geometry metrics, dipole helpers
│   │   ├── elements.ts           # Periodic table CPK colors & covalent radii
│   │   └── demos.ts              # Built-in sample molecules with orbitals, IR & TD-DFT
│   ├── types/quantum.ts          # Shared TypeScript domain interfaces
│   ├── utils/
│   │   ├── exporters.ts          # XYZ, MOL V2000, TSV, CSV (BOM), XLSX (write-excel-file)
│   │   ├── settings.ts           # localStorage persistence
│   │   └── csharpExport.ts       # C# (.NET 8 + WPF) ZIP project generator
│   └── hooks/usePWAInstall.ts    # PWA install lifecycle hook
├── DEPLOY.md                     # Detailed GitHub Actions & hosting deployment guide
├── vite.config.ts                # Vite 8 + Tailwind CSS v4 + vite-plugin-pwa
└── package.json
```

---

### Local Development

**Requirements:** Node.js `>= 20`

```bash
# 1. Install dependencies
npm install

# 2. Start development server (http://localhost:3000)
npm run dev

# 3. Type-check
npm run lint

# 4. Build production bundle (./dist)
npm run build
```

---

### Automated Deployment (No Local Node.js Required)

This repository includes `.github/workflows/build-and-deploy.yml`, which automatically runs on every push to `main`:

1. Installs dependencies, runs `tsc --noEmit`, and builds the static PWA into `./dist`.
2. Publishes `orcaview-dist.zip` as both a **workflow artifact** and a rolling **`latest` GitHub Release**.
3. Deploys `./dist` automatically via **`lftp`** (supports `ftp`, `ftps` with automatic fallback, and `sftp`) when repository secrets are configured, or triggers an optional PHP webhook.

See **[DEPLOY.md](DEPLOY.md)** for full setup instructions.

---

### Tech Stack

- **UI & Framework:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion
- **3D Engine:** Three.js (WebGL) + custom Web Worker GTO engine & Marching Tetrahedra
- **Export & Packaging:** `write-excel-file` (OOXML `.xlsx`), `jszip` (C# starter project `.zip`)
- **Build & Offline PWA:** Vite 8, `vite-plugin-pwa` (Workbox auto-update service worker)

---
---

## 🇷🇺 Русский

### Описание

**OrcaView** — быстрый браузерный и устанавливаемый **Desktop PWA** визуализатор квантово-химических расчётов **ORCA 6.0.0+** (и ORCA 5) со светлой академической темой, ориентированной на подготовку иллюстраций и таблиц для научных статей, диссертаций и презентаций. Все расчёты и парсинг выполняются **полностью локально на вашем компьютере** — файлы не отправляются на сервер, а после установки как PWA приложение работает без интернета.

- 🌐 **Рабочая версия:** [https://orca.kim-g.ru/](https://orca.kim-g.ru/)
- 🎨 **Светлая публикационная тема** с высокой читаемостью графиков и 3D-структур
- ⚡ **Многопоточный движок на Web Workers** для расчёта молекулярных орбиталей (GTO) в реальном времени (сетка до `96³` с LRU-кешированием)

---

### Основные возможности

| Раздел | Возможности |
| :--- | :--- |
| **3D-просмотр структуры** | Интерактивная сцена Three.js WebGL в режимах **Ball-and-Stick**, **Stick** и **CPK**, 3D-подписи атомов с фиксированным экранным размером (не зависят от зума), автоматическое определение кратности связей, опция запуска с пустым холстом, скриншоты HiDPI PNG в файл и буфер обмена. |
| **Молекулярные орбитали (МО)** | Расчёт 3D-сеток гауссовых орбиталей (GTO) в пуле Web Workers + построение изоповерхностей методом Marching Tetrahedra (**полупрозрачный**, **сплошной** и **каркасный** режимы), настройка изозначения и цветов фаз, поддержка RKS и UKS. |
| **Граничные орбитали и диполь** | Интерактивная диаграмма **HOMO–LUMO** с отображением щели в **эВ** (`1 Eh = 27.211386245988 eV`), 3D-вектор **дипольного момента** и таблица компонент (`D` и `a.u.`). |
| **UV-Vis спектры (TD-DFT)** | Парсер TD-DFT расчётов ORCA 6 (`0-1A -> 1-1A`) и ORCA 5 (электрический диполь с резервным переходом на скоростной), блоки `STATE N:` для синглетов и триплетов, сопоставление главных орбитальных вкладов HOMO/LUMO (RKS и UKS), фильтры по спину и `f_osc >= 0.001`, интерактивный график с гауссовым уширением. |
| **ИК-частоты (`Freq`/`NumFreq`)** | Разбор колебательных частот с автоматическим **предупреждением о мнимых частотах** (`< -50 см⁻¹`), выделением нулевых мод (`T/R`), построением уширённого ИК-спектра и экспортом таблиц. |
| **Оптимизация геометрии** | Покадровый просмотр траектории (**Play / Pause**, ползунок шагов), интерактивный SVG-график сходимости энергии, экспорт отдельного шага или всей траектории. |
| **Настройки и экспорт C#** | Сохранение настроек по умолчанию в `localStorage` (стиль отображения, подписи, разделитель дроби, параметры спектров) и генератор стартового проекта **.NET 8 + WPF (C#)** в `.zip`. |

---

### UV-Vis спектры (TD-DFT) и таблица переходов

<div align="center">
  <img src="docs/images/uvvis-spectrum.svg" alt="Моделирование UV-Vis спектра TD-DFT с гауссовым уширением и подписями максимумов кривой" width="100%" />
</div>

- **Точное гауссово уширение** (коэффициент `ε = 1.3062974 × 10⁸`) с регулятором ширины (FWHM) в **эВ** или **нм**
- **Переключаемые оси:** ось X — `нм` или `эВ`; ось Y — коэффициент молярного поглощения `ε (л·моль⁻¹·см⁻¹)`, сила осциллятора `f_osc` или нормировка `0…1`, плюс дополнительная правая ось `f_osc`
- **Подпись истинных максимумов кривой (`◆`):** 3-точечная параболическая интерполяция находит реальные пики суммарного спектра с учётом перекрывания всех переходов (когда `λ_max` не совпадает с отдельными вертикальными линиями)
- **Независимые подписи** с автоматическим разведением от наложений: максимумы кривой, длины волн переходов, метки переходов (`S0→S1`) и главные орбитальные вклады (`H→L`)
- **Полоса видимого спектра** (`380–750 нм`), скрытие/показ вертикальных линий, интерактивное перекрестие (probe)
- **Экспорт:** график в **PNG** (`2×`/`3×`), векторный **SVG** и **буфер обмена**; таблица переходов — в **буфер обмена (TSV для Excel)**, **CSV** (UTF-8 BOM, переключатель `.`/`,`) и стандартный **Excel `.xlsx`** (на базе `write-excel-file`, открывается без предупреждений восстановления)

---

### ИК-спектры и сходимость оптимизации

<div align="center">
  <img src="docs/images/ir-opt-preview.svg" alt="ИК-спектр и график сходимости оптимизации геометрии" width="100%" />
</div>

- **Анализ частот:** выделяет значимые мнимые частоты (`< -50 см⁻¹`), отличает мелкий численный шум от истинных переходных состояний и строит сглаженный ИК-спектр
- **Экспорт геометрии:** текущий шаг в `.xyz` или **MDL Molfile V2000 (`.mol`)** (открывается в ChemDraw, Avogadro, Chemcraft, Mercury, RDKit, OpenBabel), либо вся траектория оптимизации в **multi-`.xyz`**
- **Экспорт таблиц:** прямая вставка **TSV** в Excel, **CSV** (UTF-8 BOM с разделителем `;` или `,`) и оформленная книга **`.xlsx`**

---

### Поддерживаемые форматы файлов

| Расширение | Что считывается |
| :--- | :--- |
| `.out` / `.log` | Выдача ORCA 5 и 6.0+: геометрия, шаги оптимизации и энергии, дипольный момент, энергии орбиталей (HOMO/LUMO), таблица ИК-частот (`Freq`/`NumFreq`), переходы TD-DFT (UV-Vis) и орбитальные вклады `STATE N:` |
| `.json` | Выгрузка `orca_2json` с базисом и коэффициентами МО для 3D-рендера орбиталей |
| `.molden` / `.molden.input` | Файл Molden (`orca_2mkl имя -molden`) с базисом и МО для 3D-орбиталей |
| `.cube` / `.cub` | Готовые объёмные сетки Gaussian Cube (орбитали / электронная плотность) |
| `.xyz` | Одиночные структуры и многокадровые траектории |
| `.gbw` | Инспектор бинарного заголовка + готовые команды конвертации через `orca_2json` и `orca_2mkl` |

> **Как подготовить `.gbw` для 3D-орбиталей:**
> ```bash
> # Рекомендуемый способ для ORCA 6.0+
> orca_2json job.gbw -property
> # Либо экспорт в формат Molden
> orca_2mkl job -molden
> ```

---

### Локальный запуск и сборка

**Требования:** Node.js `>= 20`

```bash
# 1. Установка зависимостей
npm install

# 2. Запуск dev-сервера (http://localhost:3000)
npm run dev

# 3. Проверка типов TypeScript
npm run lint

# 4. Продакшн-сборка в ./dist
npm run build
```

---

### Автоматический деплой (без локального Node.js)

Workflow `.github/workflows/build-and-deploy.yml` запускается автоматически при каждом коммите в ветку `main`:

1. Устанавливает зависимости, проверяет типы (`tsc --noEmit`) и собирает PWA в `./dist`.
2. Сохраняет архив `orcaview-dist.zip` в **артефакты Actions** и обновляет релиз **`latest`** в GitHub Releases.
3. Автоматически выгружает `./dist` на хостинг через **`lftp`** (поддерживает `ftp`, `ftps` с авто-откатом на `ftp` и `sftp`) при заданных секретах репозитория, либо вызывает опциональный PHP-вебхук.

Подробная инструкция по настройке секретов и хостинга приведена в **[DEPLOY.md](DEPLOY.md)**.

---

### Установка как настольного приложения (PWA)

1. Откройте [https://orca.kim-g.ru/](https://orca.kim-g.ru/) в Chrome, Edge или другом Chromium-браузере.
2. Нажмите кнопку **«Установить»** в верхней панели приложения (или значок установки в адресной строке).
3. После установки OrcaView работает в отдельном окне и полностью **офлайн**. Для принудительного обновления кеша после нового деплоя используйте `Ctrl+F5`.

---

<div align="center">
  <sub>Built for computational chemists working with ORCA 6.0+ · <a href="https://orca.kim-g.ru/">orca.kim-g.ru</a></sub>
</div>
