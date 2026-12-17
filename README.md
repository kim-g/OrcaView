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
[![i18n](https://img.shields.io/badge/Languages-EN%20%7C%20RU%20%7C%20DE%20%7C%20FR%20%7C%20ZH-6366F1?style=flat-square)](#-english)
[![PWA](https://img.shields.io/badge/PWA-Offline%20Ready-059669?style=flat-square)](https://orca.kim-g.ru/)
[![License](https://img.shields.io/badge/License-BSD_3--Clause-1D4ED8?style=flat-square)](LICENSE)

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
- 🌍 **5 interface languages** (**English, Русский, Deutsch, Français, 中文**) with automatic browser detection + one-click **`EN pub.`** switch to export all figures, tables, and structures in English for international journals
- ⚡ **Multi-threaded Web Worker engine** for on-the-fly GTO molecular orbital evaluation (up to `96³` grid resolution with LRU caching)

---

### Key Features

| Module | Capabilities |
| :--- | :--- |
| **3D Structure Viewer & Controls** | Interactive Three.js WebGL viewport with **unlimited 360° all-axis quaternion mouse rotation and smooth inertia** (no polar-angle ceiling), **Ball-and-Stick**, **Stick**, and **CPK** styles, perspective/orthographic camera, zoom-invariant 3D atom labels (`fixed size` & scale control), automatic bond-order perception, **collapsible right-side position panel** (collapsed by default) with **Move (pan) D-pad**, **Rotate (orbit) D-pad**, **clockwise / counter-clockwise in-plane roll buttons**, press-and-hold repeat, and **Fine / Normal** step toggle, plus HiDPI PNG screenshots to file or clipboard. |
| **Adaptive Inspector & Overview** | Scalable **multi-row tab bar** (1 row for ≤3 tabs, 2 balanced rows for 4–8 tabs, expanding automatically to 3+ rows as new tools are added). **Overview** opens first by default, **Tools** is always last, **Orbitals** is always visible, and data-driven tabs (**Charges**, **Spins**, **IR**, **UV-Vis**) appear only when present in the file. Displays **solvent & solvation model** (`CPCM`, `CPCMC`, `SMD`, `COSMO`, `DRACO`, custom `ε`) or **Gas phase**. |
| **Molecular Orbitals (MO)** | On-the-fly Gaussian Type Orbital (GTO) volumetric grid calculation in a parallel Web Worker pool + Marching Tetrahedra isosurface extraction (**translucent**, **solid**, and **wireframe** modes), plus a dedicated **Select & Compute Any MO** panel (`#0..#N` selector, step arrows, and exact 3D geometry rendering). Uses **per-lobe 3D centroid splitting & two-pass BackSide/FrontSide rendering** so front translucent lobes always appear cleanly in front of back lobes from every camera angle. Direct `.out` support via `!PrintBasis !PrintMOs` (including ORCA 6.0.0+ `NewGTO ... end;`), plus `.json`, `.molden`, and `.cube`. |
| **Atomic Charges & Spin Populations** | Dedicated **Charges** and **Spins** tabs parsing final converged **Mulliken** and **Loewdin** atomic charges (RHF/RKS & UHF/UKS) and spin populations (UHF/UKS/ROHF). 3D **numeric labels on atoms** + optional **bipolar heatmap atom coloring** (red/blue for charges, amber/teal for spins) with floating legend, scrollable preview table with sum (`Σ`), and **separate Excel `.xlsx` exports** containing an **embedded framed PNG snapshot** of the molecule in its exact current screen orientation with 1-based atom numbers (`1..N`). |
| **Frontier Orbitals & Dipole** | Interactive **HOMO–LUMO energy diagram** with gap reported directly in **eV** (`1 Eh = 27.211386245988 eV`), orbital occupancy overview, 3D **dipole moment vector** overlay (chemistry/physics convention), and Cartesian/magnitude table (`D` and `a.u.`). |
| **TD-DFT UV-Vis Spectra** | Automatic parsing of ORCA 6 (`0-1A -> 1-1A`) and ORCA 5 TD-DFT outputs (electric dipole with velocity dipole fallback), singlet/triplet `STATE N:` blocks, HOMO/LUMO orbital contribution matching (RKS & UKS), spin and `f_osc >= 0.001` filters, and interactive Gaussian-broadened spectrum viewer. |
| **IR Frequencies & Hessian 3D Modes** | Vibrational frequency and `NORMAL MODES` / `.hess` parser with automatic **imaginary frequency alerts** (`< -50 cm⁻¹`), zero-mode tagging (`T/R`), **interactive 3D harmonic mode animation** (toggleable **Normalized** vs **Absolute `~1/√|ν|`** physical amplitude with scale slider), **static displacement arrows without animation** for publication figures, Gaussian IR spectrum plot, and publication export. |
| **Geometry Optimization & ΔG** | Step-by-step optimization trajectory playback (**Play / Pause**, speed selector, scrubber), interactive SVG energy convergence chart, single-step or multi-frame export, plus a **Gibbs Free Energy Difference (`ΔG`)** tool in **Tools** that persists a `G₀ = 0` reference molecule in `localStorage` and reports `ΔG` in both **`Eh`** and **`eV`**. |
| **Multi-Molecule Tabs & Weak-System Mode** | Dedicated tab bar below the header keeps every opened compound accessible side-by-side (remembering each tab's MO, optimization step, and Hessian vibration state) while automatically merging compatible `.json`/`.molden`/`.hess` files into the active tab. Includes a **Disable molecule tabs (for weak systems)** option in **Settings** for low-RAM devices. |
| **i18n, Guide & Settings** | Full 5-language UI (`en`, `ru`, `de`, `fr`, `zh`), built-in **structured 8-chapter User Guide & About Author** modal in all 5 languages, **`EN pub.`** publication export toggle, and persistent `localStorage` defaults. |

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

### Atomic Charges, Spin Populations & Excel Export with Molecule Image

- **Separate inspector tabs:** **Charges** and **Spins** appear automatically whenever `MULLIKEN` or `LOEWDIN` tables are present (for geometry optimizations, the final converged block is extracted).
- **3D visualization:** toggle numeric labels (`Off` / `Mulliken` / `Loewdin`) and optional **atom color mapping** (negative red → neutral → positive blue for charges; β-spin amber → neutral → α-spin teal for spin densities) with a symmetric `[-max, 0, +max]` legend.
- **Publication-ready Excel (`.xlsx`) via ExcelJS:**
  - Merged phase / solvent header above the active columns (`Gas phase`, `Acetonitrile (CPCMC)`, `Water (SMD)`, etc.)
  - Columns: **1-based index** (`1, 2, 3…`), **element symbol** (`Atom`), `Mulliken`, `Loewdin` (numeric `0.000000` format), plus a live `=SUM(...)` row (`Σ`)
  - **Embedded framed PNG snapshot** captured in the exact current viewport orientation (including any pan/rotate/roll applied with the right-side control panel), auto-cropped on a white background, with crisp **1-based atom numbers** directly on every atom matching the table

---

### Supported File Formats

| Extension | Content Parsed |
| :--- | :--- |
| `.out` / `.log` | ORCA 4, 5 & 6.0+ text output: geometry, optimization steps & energies, **solvent & solvation model** (`CPCM`/`CPCMC`/`SMD`/`COSMO`), dipole moment, **Mulliken & Loewdin atomic charges & spin populations**, orbital energies (HOMO/LUMO), direct basis & MO coefficients (`!PrintBasis !PrintMOs`), `Freq`/`NumFreq` IR table & `NORMAL MODES` displacements, TD-DFT UV-Vis transitions & `STATE N:` orbital weights |
| `.hess` | ORCA Hessian file (`$atoms`, `$vibrational_frequencies`, `$normal_modes`, `$ir_spectrum`); automatically merges displacement vectors into an open `.out` or loads standalone |
| `.json` | `orca_2json` output with full basis set, MO coefficients, and optional Mulliken/Loewdin charges & spins |
| `.molden` / `.molden.input` | Molden basis set & MO coefficients (`orca_2mkl basename -molden`) for 3D orbitals |
| `.cube` / `.cub` | Precomputed Gaussian Cube volumetric orbital/density grids |
| `.xyz` | Single-frame or multi-frame molecular coordinates |
| `.gbw` | Binary header inspector + built-in copyable CLI commands to convert via `orca_2json` or `orca_2mkl` |

> **Tip for 3D orbital rendering:**
> ```bash
> # Option 1: Print directly into .out during ORCA calculation
> !PrintBasis !PrintMOs
>
> # Option 2: Convert .gbw (ORCA 6.0+)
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
│   │   ├── MoleculeViewport.tsx  # Three.js 3D viewer, per-lobe MOs, charge/spin overlays, roll & numbered PNG capture
│   │   ├── MoleculeTabBar.tsx    # Multi-compound tab bar below header (+ open, close, active state sync)
│   │   ├── MoleculeNavPad.tsx    # Collapsible right-side control panel (2 D-pads + CW/CCW roll)
│   │   ├── InspectorPanel.tsx    # Adaptive multi-row conditional tab inspector (Overview → … → Tools)
│   │   ├── PopulationsTab.tsx    # Mulliken / Loewdin charges & spins tabs with 3D overlay & XLSX export
│   │   ├── LanguageSwitcher.tsx  # 5-language UI selector & EN pub. export language toggle chip
│   │   ├── BottomDock.tsx        # Optimization playback controls & quick viewport actions
│   │   ├── HomoLumoDiagram.tsx   # Frontier MO diagram (eV)
│   │   ├── OptConvergenceChart.tsx # Interactive SVG optimization energy chart
│   │   ├── FrequenciesTab.tsx    # IR modes table, 3D vibration/arrow controls & TSV/CSV/XLSX export
│   │   ├── VibOverlayControls.tsx # Floating 3D scene mini-panel for normal-mode playback & vectors
│   │   ├── IrSpectrumModal.tsx   # Broadened IR spectrum viewer & exporter
│   │   ├── UvVisTab.tsx          # TD-DFT transitions table, filters & export
│   │   ├── UvVisSpectrumModal.tsx # UV-Vis Gaussian spectrum viewer, peak maxima & export
│   │   ├── SettingsModal.tsx     # Persistent default preferences & language settings
│   │   ├── GbwHelperModal.tsx    # .gbw header inspector & conversion helper
│   │   ├── GuideAboutModal.tsx   # Structured 5-language User Guide, About Author & BSD-3 notice
│   │   └── PWAInstallButton.tsx  # Native PWA install prompt
│   ├── i18n/                     # Localization provider, dictionaries & guideContent.ts (en, ru, de, fr, zh)
│   ├── quantum/
│   │   ├── parsers.ts            # ORCA .out/.hess/.json/.molden/.cube/.xyz/.gbw parsers
│   │   ├── vibrations.ts         # Normal-mode displacement scaling (~1/√|ν|) & Gibbs ΔG helpers
│   │   ├── gtoEval.ts            # Analytic GTO basis evaluation
│   │   ├── gtoWorker.ts          # Web Worker volumetric slice evaluator
│   │   ├── workerPool.ts         # Parallel worker pool + LRU grid cache
│   │   ├── marchingCubes.ts      # Marching Tetrahedra + Union-Find per-lobe centroid splitter
│   │   ├── analysis.ts           # Bond inference, geometry metrics, dipole helpers
│   │   ├── elements.ts           # Periodic table CPK colors & covalent radii
│   │   └── demos.ts              # Built-in sample molecules with orbitals, charges, IR & TD-DFT
│   ├── types/quantum.ts          # Shared TypeScript domain interfaces
│   ├── utils/
│   │   ├── exporters.ts          # XYZ, MOL V2000, TSV, CSV (BOM), XLSX (write-excel-file)
│   │   ├── freeTrackballControls.ts # Unlimited 360° quaternion camera controller with smooth inertia
│   │   ├── populationXlsx.ts     # ExcelJS .xlsx exporter with embedded numbered molecule PNG
│   │   └── settings.ts           # localStorage persistence (preferences & Gibbs ΔG reference)
│   └── hooks/usePWAInstall.ts    # PWA install lifecycle hook
├── LICENSE                       # BSD 3-Clause License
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
- **3D Engine:** Three.js (WebGL) + custom Web Worker GTO engine, Marching Tetrahedra & per-lobe transparent depth sorting
- **Export:** `exceljs` (OOXML `.xlsx` with embedded PNG snapshots), `write-excel-file` (OOXML `.xlsx` spectra tables)
- **Build & Offline PWA:** Vite 8, `vite-plugin-pwa` (Workbox auto-update service worker)

---

### About Author & License

- **Author:** Grigory A. Kim — Junior Researcher, I. Ya. Postovsky Institute of Organic Synthesis, Ural Branch of the Russian Academy of Sciences
- **ORCID:** [0000-0001-8814-5180](https://orcid.org/0000-0001-8814-5180)
- **Contact:** [mail@kim-g.ru](mailto:mail@kim-g.ru)
- **License:** [BSD 3-Clause License](LICENSE) (`BSD-3-Clause`)

---
---

## 🇷🇺 Русский

### Описание

**OrcaView** — быстрый браузерный и устанавливаемый **Desktop PWA** визуализатор квантово-химических расчётов **ORCA 6.0.0+** (и ORCA 5) со светлой академической темой, ориентированной на подготовку иллюстраций и таблиц для научных статей, диссертаций и презентаций. Все расчёты и парсинг выполняются **полностью локально на вашем компьютере** — файлы не отправляются на сервер, а после установки как PWA приложение работает без интернета.

- 🌐 **Рабочая версия:** [https://orca.kim-g.ru/](https://orca.kim-g.ru/)
- 🎨 **Светлая публикационная тема** с высокой читаемостью графиков и 3D-структур
- 🌍 **5 языков интерфейса** (**English, Русский, Deutsch, Français, 中文**) с автоопределением по браузеру + отдельный переключатель **`EN pub.`** для быстрого экспорта всех графиков, таблиц и структур на английском языке для зарубежных журналов
- ⚡ **Многопоточный движок на Web Workers** для расчёта молекулярных орбиталей (GTO) в реальном времени (сетка до `96³` с LRU-кешированием)

---

### Основные возможности

| Раздел | Возможности |
| :--- | :--- |
| **3D-просмотр и управление положением** | Интерактивная сцена Three.js WebGL со **свободным бесконечным 360°-вращением мышкой по всем осям и плавной инерцией** (без упора в вид сверху/снизу), режимами **Ball-and-Stick**, **Stick** и **CPK**, перспективной и ортографической камерой, 3D-подписями атомов с фиксированным экранным размером, автоматическим определением кратности связей, **правой сворачиваемой панелью управления** (свёрнута по умолчанию) с двумя D-pad (**сдвиг** и **вращение**), двумя кнопками **поворота против / по часовой стрелке** в плоскости экрана, поддержкой удержания и переключателем шага (**Точно / Обычно**), а также скриншотами HiDPI PNG в файл и буфер обмена. |
| **Адаптивное меню и «Обзор»** | **Многострочная панель вкладок** (1 строка до 3 вкладок, 2 ровные строки для 4–8 и автоматическое расширение до 3 и более строк в будущем). **«Обзор»** всегда первый (открывается по умолчанию), **«Инструменты»** — последний, **«Орбитали»** видны всегда, а **«Заряды»**, **«Спины»**, **«ИК»** и **«UV-Vis»** показываются только при наличии данных в файле. В «Обзоре» отображаются **растворитель и метод его учёта** (`CPCM`, `CPCMC`, `SMD`, `COSMO`, `DRACO`, пользовательское `ε`) либо **«Газовая фаза»**. |
| **Молекулярные орбитали (МО)** | Расчёт 3D-сеток гауссовых орбиталей (GTO) в пуле Web Workers + построение изоповерхностей методом Marching Tetrahedra (**полупрозрачный**, **сплошной** и **каркасный** режимы), а также блок **прямого выбора и расчёта 3D-геометрии любой МО** (`#0..#N`, переключение `←`/`→`). **Разбиение на отдельные лепестки с 3D-центрами и двухпроходная отрисовка** (`BackSide`/`FrontSide`) гарантируют корректную видимость переднего полупрозрачного облака с любого ракурса. Точное чтение из `.out` при наличии `!PrintBasis !PrintMOs` (включая синтаксис ORCA 6.0.0+ `NewGTO ... end;`), а также `.json`, `.molden` и `.cube`. |
| **Заряды и спиновые значения** | Отдельные вкладки **«Заряды»** и **«Спины»** с разбором финальных таблиц **Mulliken** и **Loewdin** (заряды для RHF/RKS и UHF/UKS, спиновые плотности для UHF/UKS/ROHF). **Числовые подписи на 3D-молекуле** + опция **цветовой раскраски атомов** (красно-синяя для зарядов, янтарно-бирюзовая для спинов) с легендой, таблица с итоговой суммой (`Σ`) и **отдельные кнопки экспорта в Excel `.xlsx`** со **встроенным снимком молекулы в рамке** в текущем ракурсе и номерами всех атомов (`1..N`). |
| **Граничные орбитали и диполь** | Интерактивная диаграмма **HOMO–LUMO** с отображением щели в **эВ** (`1 Eh = 27.211386245988 eV`), 3D-вектор **дипольного момента** (химическое и физическое направление) и таблица компонент (`D` и `a.u.`). |
| **UV-Vis спектры (TD-DFT)** | Парсер TD-DFT расчётов ORCA 6 (`0-1A -> 1-1A`) и ORCA 5 (электрический диполь с резервным переходом на скоростной), блоки `STATE N:` для синглетов и триплетов, сопоставление главных орбитальных вкладов HOMO/LUMO (RKS и UKS), фильтры по спину и `f_osc >= 0.001`, интерактивный график с гауссовым уширением. |
| **ИК-частоты и 3D-колебания Гессиана** | Разбор колебательных частот и матрицы `NORMAL MODES` / `.hess` с **предупреждением о мнимых частотах** (`< -50 см⁻¹`), выделением нулевых мод (`T/R`), **интерактивной 3D-анимацией колебаний** по клику на частоту (переключатель **нормализованной** и **абсолютной физической `~1/√|ν|`** амплитуды с регулятором масштаба), **статическими 3D-стрелками смещения без анимации** для публикаций, ИК-спектром и экспортом таблиц. |
| **Оптимизация геометрии и ΔG** | Покадровый просмотр траектории (**Play / Pause**, выбор скорости, ползунок шагов), интерактивный SVG-график сходимости энергии, экспорт отдельного шага или всей траектории, а также инструмент **разницы энергии Гиббса (`ΔG`)** во вкладке **«Инструменты»** (сохранение эталонной молекулы за `0` в браузере и расчёт `ΔG` в **`Eh`** и **`eV`** при загрузке следующих структур). |
| **Система вкладок и режим для слабых систем** | Панель вкладок под верхней шапкой позволяет открывать несколько соединений одновременно без закрытия предыдущих (сохраняя для каждой вкладки выбранную МО, шаг оптимизации и колебания Гессиана), при этом совместимые `.json`, `.molden` и `.hess` автоматически дополняют активную вкладку. В настройках предусмотрена опция **«Отключить вкладки (для слабых систем)»** для экономии оперативной памяти. |
| **Языки, инструкция и настройки** | Поддержка 5 языков (`en`, `ru`, `de`, `fr`, `zh`), встроенная **подробная инструкция по 8 разделам и окно «Об авторе»** на всех пяти языках, переключатель публикационного экспорта **`EN pub.`** и сохранение настроек по умолчанию в `localStorage`. |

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

### Заряды, спиновые значения и экспорт в Excel с картинкой

- **Отдельные вкладки:** **«Заряды»** и **«Спины»** появляются автоматически, если в файле найдены таблицы `MULLIKEN` или `LOEWDIN` (при оптимизации геометрии берётся последний финальный блок).
- **3D-отображение:** числовые подписи на атомах (`Выкл` / `Mulliken` / `Loewdin`) и опциональная **раскраска атомов** по значению (красный → нейтральный → синий для зарядов; янтарный β → нейтральный → бирюзовый α для спинов) с симметричной шкалой-легендой.
- **Экспорт в Excel (`.xlsx`) через ExcelJS (без ошибок восстановления):**
  - Объединённый заголовок среды/растворителя над столбцами (`Газовая фаза`, `Acetonitrile (CPCMC)`, `Water (SMD)` и т.д., с учётом **`EN pub.`**)
  - Столбцы: **номер с 1** (`1, 2, 3…`), **символ элемента** (`Атом`), `Mulliken`, `Loewdin` (числовой формат `0.000000`) и строка суммы `=SUM(...)` (`Σ`)
  - **Встроенный PNG-снимок молекулы в рамке**, снятый ровно в текущем экранном положении (включая сдвиг и поворот по/против часовой стрелки с правой панели), автоматически обрезанный на белом фоне, с чёткими **номерами `1..N`** на каждом атоме, строго совпадающими с таблицей

---

### Поддерживаемые форматы файлов

| Расширение | Что считывается |
| :--- | :--- |
| `.out` / `.log` | Выдача ORCA 4, 5 и 6.0+: геометрия, шаги оптимизации и энергии, **растворитель и модель учёта** (`CPCM`/`CPCMC`/`SMD`/`COSMO`), дипольный момент, **заряды и спиновые значения Mulliken и Loewdin**, энергии орбиталей (HOMO/LUMO), базис и матрица МО (`!PrintBasis !PrintMOs`), таблица ИК-частот (`Freq`/`NumFreq`) и матрица смещений `NORMAL MODES`, переходы TD-DFT (UV-Vis) и орбитальные вклады `STATE N:` |
| `.hess` | Файл Гессиана ORCA (`$atoms`, `$vibrational_frequencies`, `$normal_modes`, `$ir_spectrum`) — автоматически дополняет открытый `.out` или открывается отдельно |
| `.json` | Выгрузка `orca_2json` с базисом, коэффициентами МО и (при наличии) зарядами/спинами Mulliken и Loewdin |
| `.molden` / `.molden.input` | Файл Molden (`orca_2mkl имя -molden`) с базисом и МО для 3D-орбиталей |
| `.cube` / `.cub` | Готовые объёмные сетки Gaussian Cube (орбитали / электронная плотность) |
| `.xyz` | Одиночные структуры и многокадровые траектории |
| `.gbw` | Инспектор бинарного заголовка + готовые команды конвертации через `orca_2json` и `orca_2mkl` |

> **Как подготовить файл для 3D-орбиталей:**
> ```bash
> # Вариант 1: печатать базис и МО прямо в .out при расчёте ORCA
> !PrintBasis !PrintMOs
>
> # Вариант 2: конвертировать .gbw (ORCA 6.0+)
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

### Об авторе и лицензия

- **Автор:** Ким Григорий Андреевич, младший сотрудник Института органического синтеза им. И.Я.Постовского Уральского отделения Российской Академии Наук
- **ORCID:** [0000-0001-8814-5180](https://orcid.org/0000-0001-8814-5180)
- **E-mail для связи:** [mail@kim-g.ru](mailto:mail@kim-g.ru)
- **Лицензия:** [BSD 3-Clause License](LICENSE) (`BSD-3-Clause`)

---

<div align="center">
  <sub>Built for computational chemists working with ORCA 6.0+ · <a href="https://orca.kim-g.ru/">orca.kim-g.ru</a> · BSD 3-Clause</sub>
</div>
