import type { Locale } from '../types/quantum';

export interface GuideKvItem {
  key: string;
  value: string;
}

export interface GuideChapter {
  id: string;
  number: string;
  title: string;
  summary: string;
  paragraphs: string[];
  bullets?: string[];
  commandsTitle?: string;
  commands?: string[];
  tableTitle?: string;
  tableRows?: GuideKvItem[];
}

export interface AuthorProfileContent {
  fullName: string;
  positionAndAffiliation: string;
  orcidLabel: string;
  orcidId: string;
  emailLabel: string;
  email: string;
  openNotice: string;
  licenseTitle: string;
  licenseName: string;
  copyrightLine: string;
  licenseSummary: string;
  licenseClauses: string[];
  licenseDisclaimer: string;
}

export interface GuideLocaleBundle {
  chapters: GuideChapter[];
  author: AuthorProfileContent;
}

const enBundle: GuideLocaleBundle = {
  chapters: [
    {
      id: 'quickstart',
      number: '01',
      title: 'Quick Start & File Formats',
      summary: 'Local browser processing with automatic multi-file merging.',
      paragraphs: [
        'OrcaView parses ORCA 4, 5, and 6.0+ output files 100% locally in your browser. No molecular coordinates or wavefunctions ever leave your computer.',
        'Drag and drop one or several files onto the 3D canvas or click "Open file" in the top bar. Each new compound opens in its own tab below the header without closing previous ones; if you drop a matching .json (orca_2json), .molden, or .hess onto an open .out tab, it merges automatically into the active molecule. You can disable tabs in Settings ("for weak systems") to keep only one molecule in memory.',
      ],
      tableTitle: 'Supported Formats',
      tableRows: [
        { key: '.out / .log', value: 'Geometry, optimization steps, energies, Gibbs G, solvent/model, dipole, Mulliken/Loewdin charges & spins, IR & NORMAL MODES, TD-DFT, !PrintBasis !PrintMOs' },
        { key: '.hess', value: 'ORCA Hessian file ($atoms, $vibrational_frequencies, $normal_modes, $ir_spectrum)' },
        { key: '.json', value: 'orca_2json output with GTO basis set, MO coefficients, and optional populations' },
        { key: '.molden / .mkl', value: 'Molden orbitals exported via orca_2mkl for exact 3D MO rendering' },
        { key: '.cube / .cub', value: 'Precomputed Gaussian Cube volumetric orbital or density grids' },
        { key: '.xyz', value: 'Single-frame structures and multi-frame trajectories' },
        { key: '.gbw', value: 'Binary header inspector with ready-to-copy orca_2json / orca_2mkl commands' },
      ],
    },
    {
      id: 'viewport',
      number: '02',
      title: '3D Viewport, Camera & Measurements',
      summary: 'Unlimited 360° quaternion rotation, precision positioning, and HiDPI PNG capture.',
      paragraphs: [
        'Rotate the molecule freely along all axes using the left mouse button with smooth inertia and zero polar-angle lock. Use the scroll wheel to zoom and right-drag (or the bottom dock presets) to frame your view.',
        'Open the collapsed "Position" panel on the right edge of the 3D canvas for step-by-step panning, camera orbiting, in-plane clockwise/counter-clockwise roll, and a Fine / Normal step toggle.',
      ],
      bullets: [
        'Switch molecular styles between Ball-and-Stick, Stick, and CPK, or toggle Perspective / Orthographic projection in the bottom dock.',
        'Enable Measure mode in the bottom dock or "Tools" tab and click 2 atoms for bond distance r(1–2) or 3 atoms for bond angle ∠(1–2–3).',
        'Press H at any time to hide sidebars and overlays for clean publication screenshots (PNG 1×–4× to file or clipboard).',
      ],
    },
    {
      id: 'orbitals',
      number: '03',
      title: 'Molecular Orbitals (3D GTO & Any MO)',
      summary: 'Exact multi-threaded Web Worker orbital evaluation and interactive HOMO–LUMO diagram.',
      paragraphs: [
        'In the "Orbitals" tab you can inspect frontier HOMO/LUMO energies in eV and a.u., click levels directly on the energy diagram, or use the "Select & Compute Any MO" panel to jump to any orbital #0..#N with the dropdown or ← / → buttons and render its exact 3D shape.',
        'For exact 3D orbitals, OrcaView requires an explicit GTO basis and MO coefficient matrix (!PrintBasis !PrintMOs in .out, orca_2json .json, .molden) or a precomputed .cube grid. No approximate semiempirical guesses are used.',
      ],
      commandsTitle: 'ORCA Input & Conversion Commands',
      commands: [
        '! B3LYP def2-TZVP PrintBasis PrintMOs',
        'orca_2json job.gbw -property',
        'orca_2mkl job -molden',
      ],
      bullets: [
        'Choose Translucent, Solid, or Wireframe surface mode, adjust isovalue (±a.u.), opacity, grid resolution (40³ to 96³), and 5 color palettes.',
        'For open-shell UHF/UKS calculations, switch between Alpha (α) and Beta (β) spin channels.',
      ],
    },
    {
      id: 'populations',
      number: '04',
      title: 'Atomic Charges & Spin Populations',
      summary: 'Dedicated Charges & Spins tabs with 3D atom overlays and Excel export.',
      paragraphs: [
        'When Mulliken or Loewdin tables are present in an .out or .json file, dedicated "Charges" and "Spins" tabs appear automatically (extracting the final converged geometry step).',
        'Toggle numeric labels directly on the 3D atoms and optionally enable bipolar color mapping (red/blue for charges; amber/teal for α/β spin densities) with a symmetric scale legend.',
      ],
      bullets: [
        'Export separate Microsoft Excel (.xlsx) workbooks containing 1-based atom indices, element symbols, Mulliken/Loewdin columns, live =SUM(...) totals, solvent metadata, and an embedded framed PNG snapshot with matching 1..N atom numbers in the exact current camera orientation.',
      ],
    },
    {
      id: 'vibrations',
      number: '05',
      title: 'IR Spectra & Hessian 3D Vibrations',
      summary: 'Interactive mode animation (~1/√|ν| or normalized) and static publication vectors.',
      paragraphs: [
        'The "IR" tab flags significant imaginary frequencies (< −50 cm⁻¹), marks translational/rotational zero modes (T/R), and plots a Gaussian-broadened IR spectrum preview.',
        'When Cartesian normal-mode displacements are present (.out NORMAL MODES block or .hess file), click any frequency row to activate 3D visualization both in the IR tab and in the floating mini-panel on the 3D canvas.',
      ],
      bullets: [
        'Amplitude mode "Normalized": uniform visual displacement across all frequencies for clear comparison.',
        'Amplitude mode "Absolute (~1/√|ν|)": physical harmonic amplitude scaling inversely with the square root of frequency, plus a scale slider.',
        'Static "Arrows": pauses oscillation at equilibrium geometry and draws crisp 3D displacement vectors (cobalt for real modes, crimson for imaginary modes) preserved in PNG screenshots for papers.',
      ],
    },
    {
      id: 'uvvis',
      number: '06',
      title: 'TD-DFT UV-Vis Spectra',
      summary: 'Gaussian broadening, singlet/triplet filters, curve maxima, and orbital contributions.',
      paragraphs: [
        'OrcaView parses ORCA 6 and ORCA 5 TD-DFT absorption spectra (electric dipole with automatic velocity-dipole fallback) and matches excited-state transitions with HOMO/LUMO orbital weights.',
        'Open the interactive UV-Vis spectrum window to switch X-axis (nm or eV), Y-axis (molar absorptivity ε, oscillator strength f_osc, or normalized 0…1), broadening FWHM (in eV or nm), visible band shading (380–750 nm), and automatic non-overlapping peak annotations.',
      ],
    },
    {
      id: 'optAndGibbs',
      number: '07',
      title: 'Geometry Optimization & Gibbs ΔG',
      summary: 'Trajectory playback, structure exports, and persisted Gibbs energy reference calculator.',
      paragraphs: [
        'For multi-step optimization outputs, the "Overview" tab provides Play/Pause controls (1×/2×/4×), a step scrubber, an interactive SVG energy convergence chart, and export of any single step (.xyz, MDL V2000 .mol) or full trajectory (multi-.xyz).',
        'In the "Tools" tab, the "Gibbs Free Energy Difference (ΔG)" calculator lets you set the current molecule’s final Gibbs free energy as zero (G₀), persisted locally in your browser. Opening any other molecule immediately reports ΔG = G − G₀ in both Hartree (Eh) and electronvolts (eV).',
      ],
    },
    {
      id: 'i18nAndPwa',
      number: '08',
      title: 'Languages, EN Pub. Mode & Desktop PWA',
      summary: 'Five UI languages, publication export override, and offline desktop installation.',
      paragraphs: [
        'OrcaView supports English, Russian, German, French, and Simplified Chinese. Use the "EN pub." switch in the language menu or export panels to output charts, tables, and structure comments in English for international journals without changing your UI language.',
        'Install OrcaView as a Desktop PWA from Chromium-based browsers (Install button in the top bar) to launch it in a standalone window with full offline support.',
      ],
      tableTitle: 'Shortcuts & Persistence',
      tableRows: [
        { key: 'H key', value: 'Toggle clean screenshot mode (hides inspector, bottom dock, and vibration overlay)' },
        { key: 'Escape', value: 'Close active modal windows or menus' },
        { key: 'Settings', value: 'Save visual defaults, startup demo/empty canvas, and decimal separator (. or ,) in localStorage' },
      ],
    },
  ],
  author: {
    fullName: 'Grigory A. Kim (Ким Григорий Андреевич)',
    positionAndAffiliation:
      'Junior Researcher, I. Ya. Postovsky Institute of Organic Synthesis, Ural Branch of the Russian Academy of Sciences',
    orcidLabel: 'ORCID',
    orcidId: '0000-0001-8814-5180',
    emailLabel: 'Contact e-mail',
    email: 'mail@kim-g.ru',
    openNotice: 'Open-source local browser and Desktop PWA visualizer for ORCA quantum chemistry outputs.',
    licenseTitle: 'License',
    licenseName: 'BSD 3-Clause License (SPDX: BSD-3-Clause)',
    copyrightLine: 'Copyright (c) 2026, Grigory A. Kim',
    licenseSummary:
      'Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following three conditions are met:',
    licenseClauses: [
      '1. Redistributions of source code must retain the copyright notice, this list of conditions, and the disclaimer below.',
      '2. Redistributions in binary form must reproduce the copyright notice, this list of conditions, and the disclaimer in the documentation or distribution materials.',
      '3. Neither the name of the copyright holder nor the names of contributors may be used to endorse or promote derived products without prior written permission.',
    ],
    licenseDisclaimer:
      'Provided on an "as is" basis without express or implied warranties or liability for damages arising from software use.',
  },
};

const ruBundle: GuideLocaleBundle = {
  chapters: [
    {
      id: 'quickstart',
      number: '01',
      title: 'Быстрый старт и форматы файлов',
      summary: 'Полностью локальная обработка в браузере и автообъединение файлов.',
      paragraphs: [
        'OrcaView разбирает расчёты ORCA 4, 5 и 6.0+ полностью локально в вашем браузере — координаты, орбитали и спектры никогда не отправляются на сервер.',
        'Перетащите один или несколько файлов на 3D-сцену либо нажмите «Открыть файл» в верхней панели. Каждое новое соединение открывается в отдельной вкладке под шапкой, не закрывая предыдущие; если при активной вкладке .out перетащить подходящий .json (orca_2json), .molden или .hess, данные автоматически объединятся. При необходимости вкладки можно отключить в «Настройках» (режим для слабых систем).',
      ],
      tableTitle: 'Поддерживаемые форматы',
      tableRows: [
        { key: '.out / .log', value: 'Геометрия, шаги оптимизации, энергии, Гиббс G, растворитель/модель, диполь, заряды и спины Mulliken/Loewdin, ИК и NORMAL MODES, TD-DFT, !PrintBasis !PrintMOs' },
        { key: '.hess', value: 'Файл Гессиана ORCA ($atoms, $vibrational_frequencies, $normal_modes, $ir_spectrum)' },
        { key: '.json', value: 'Выгрузка orca_2json с полным базисом GTO, матрицей коэффициентов МО и зарядами/спинами' },
        { key: '.molden / .mkl', value: 'Орбитали формата Molden (orca_2mkl) для точного 3D-построения' },
        { key: '.cube / .cub', value: 'Готовые объёмные сетки Gaussian Cube (орбитали / плотность)' },
        { key: '.xyz', value: 'Одиночные структуры и многокадровые траектории оптимизации' },
        { key: '.gbw', value: 'Инспектор бинарного заголовка с готовыми командами конвертации через orca_2json и orca_2mkl' },
      ],
    },
    {
      id: 'viewport',
      number: '02',
      title: '3D-сцена, камера и измерения',
      summary: 'Свободное 360°-вращение без ограничений, точный сдвиг/поворот и HiDPI-скриншоты.',
      paragraphs: [
        'Левая кнопка мыши свободно вращает молекулу по всем осям с плавной инерцией — без упора в вид сверху или снизу. Колёсико изменяет масштаб, правая кнопка смещает камеру.',
        'Справа на 3D-сцене расположена сворачиваемая панель «Положение»: сдвиг и вращение по осям (с удержанием), поворот экрана по и против часовой стрелки, центрирование и переключение шага «Точно / Обычно».',
      ],
      bullets: [
        'В нижней панели переключаются стили молекулы (Ball-and-Stick, Stick, CPK), перспективная/ортографическая проекция, подписи атомов, оси XYZ и вектор диполя.',
        'Режим «Измерение» (в нижней панели или во вкладке «Инструменты») позволяет кликать по 2 или 3 атомам для расчёта расстояния r(1–2) и угла ∠(1–2–3).',
        'Клавиша H скрывает все панели для чистого снимка; кнопки внизу сохраняют PNG (1×–4×) в файл или буфер обмена.',
      ],
    },
    {
      id: 'orbitals',
      number: '03',
      title: 'Молекулярные орбитали (3D и выбор любой МО)',
      summary: 'Многопоточный расчёт GTO в Web Workers, диаграмма HOMO–LUMO и точный рендер любой МО.',
      paragraphs: [
        'Во вкладке «Орбитали» отображаются энергии HOMO/LUMO (эВ и a.u.), энергетическая щель ΔE и интерактивная диаграмма уровней. Блок «Расчёт 3D-геометрии любой МО» позволяет выбрать произвольную орбиталь #0..#N из списка или кнопками ← / → и сразу построить её 3D-изоповерхность.',
        'Для расчёта 3D-формы используются только точные данные: базис и матрица коэффициентов из .out (!PrintBasis !PrintMOs), .json (orca_2json), .molden либо готовая сетка .cube.',
      ],
      commandsTitle: 'Команды ORCA для вывода МО',
      commands: [
        '! B3LYP def2-TZVP PrintBasis PrintMOs',
        'orca_2json job.gbw -property',
        'orca_2mkl job -molden',
      ],
      bullets: [
        'Настраиваются режим поверхности (полупрозрачный, сплошной, каркас), изозначение (±a.u.), прозрачность, разрешение сетки до 96³ и 5 цветовых палитр.',
        'Для открытых оболочек (UHF/UKS) доступен переключатель спин-каналов Alpha (α) и Beta (β).',
      ],
    },
    {
      id: 'populations',
      number: '04',
      title: 'Заряды и спины (Mulliken / Loewdin)',
      summary: 'Отдельные вкладки, числовые подписи на 3D-молекуле, тепловая карта и экспорт в Excel.',
      paragraphs: [
        'При наличии таблиц Mulliken или Loewdin в файле автоматически появляются вкладки «Заряды» и «Спины» (для оптимизации геометрии считывается финальный сошедшийся шаг).',
        'Внутри вкладок можно включить отображение численных значений прямо на атомах 3D-модели и биполярную раскраску атомов со шкалой-легендой.',
      ],
      bullets: [
        'Экспорт в Excel (.xlsx) формирует таблицу с нумерацией 1..N, символами атомов, значениями Mulliken/Loewdin, живой суммой =SUM(...), заголовком среды/растворителя и встроенным снимком молекулы в текущем ракурсе с номерами атомов.',
      ],
    },
    {
      id: 'vibrations',
      number: '05',
      title: 'ИК-спектры и 3D-колебания Гессиана',
      summary: 'Анимация по клику на частоту, амплитуда Норм. / ~1/√|ν| и статические стрелки для статей.',
      paragraphs: [
        'Вкладка «ИК» предупреждает о значимых мнимых частотах (< −50 см⁻¹), отмечает нулевые моды (T/R) и строит превью гауссова ИК-спектра с полным интерактивным графиком по кнопке «Открыть график».',
        'Если в .out (блок NORMAL MODES) или .hess присутствуют векторы смещений, нажатие на любую частоту в таблице включает управление 3D-визуализацией как над таблицей, так и на компактной мини-панели на сцене.',
      ],
      bullets: [
        'Режим «Нормализованная»: единый наглядный размах для удобного сравнения формы любого колебания.',
        'Режим «Абсолютная (~1/√|ν|)»: физически корректное масштабирование амплитуды пропорционально 1/√|ν| с ползунком общего масштаба.',
        'Кнопка «Стрелки»: останавливает анимацию в равновесной геометрии и рисует чёткие 3D-векторы смещения (синие для реальных мод, красные для мнимых), которые попадают на PNG-скриншоты.',
      ],
    },
    {
      id: 'uvvis',
      number: '06',
      title: 'UV-Vis спектры (TD-DFT)',
      summary: 'Гауссово уширение, фильтры по спину и f_osc, поиск истинных максимумов и экспорт.',
      paragraphs: [
        'OrcaView автоматически распознаёт переходы TD-DFT в форматах ORCA 6 и ORCA 5 (электрический диполь с резервным переходом на скоростной) и сопоставляет веса орбитальных переходов HOMO/LUMO.',
        'В интерактивном окне графика переключаются ось X (нм / эВ), ось Y (ε, f_osc или нормировка 0…1), ширина FWHM (в эВ или нм), полоса видимого спектра (380–750 нм) и независимые подписи максимумов кривой (◆) и переходов.',
      ],
    },
    {
      id: 'optAndGibbs',
      number: '07',
      title: 'Оптимизация геометрии и расчёт ΔG',
      summary: 'Просмотр траектории, экспорт структур и сохранённый эталон энергии Гиббса.',
      paragraphs: [
        'Для оптимизаций геометрии во вкладке «Обзор» доступны кнопки Play/Pause (скорость 1×/2×/4×), ползунок шагов, SVG-график сходимости и экспорт выбранного шага в .xyz / MDL .mol или всей траектории в multi-.xyz.',
        'Во вкладке «Инструменты» размещён калькулятор разницы энергии Гиббса (ΔG). Нажмите «Принять за 0», чтобы сохранить энергию текущей молекулы в браузере, и при загрузке любых других расчётов сразу видеть ΔG = G − G₀ в Eh и eV.',
      ],
    },
    {
      id: 'i18nAndPwa',
      number: '08',
      title: 'Языки, «EN публ.» и установка PWA',
      summary: '5 языков интерфейса, английский режим экспорта и офлайн-приложение.',
      paragraphs: [
        'Поддерживаются Русский, English, Deutsch, Français и 简体中文. Переключатель «EN публ.» переводит подписи экспортируемых графиков, таблиц и комментариев структур на английский для зарубежных журналов без смены языка интерфейса.',
        'Кнопка «Установить» в шапке (в браузерах Chromium) устанавливает OrcaView на компьютер как отдельное офлайн-приложение Desktop PWA.',
      ],
      tableTitle: 'Горячие клавиши и настройки',
      tableRows: [
        { key: 'Клавиша H', value: 'Скрыть/показать боковую панель, нижний док и мини-панель колебаний для чистых скриншотов' },
        { key: 'Escape', value: 'Закрыть открытые модальные окна и выпадающие меню' },
        { key: 'Настройки', value: 'Сохранение стиля 3D-сцены, разрешений сеток, стартового экрана и разделителя дроби (, / .) в localStorage' },
      ],
    },
  ],
  author: {
    fullName: 'Ким Григорий Андреевич',
    positionAndAffiliation:
      'Младший сотрудник Института органического синтеза им. И.Я.Постовского Уральского отделения Российской Академии Наук',
    orcidLabel: 'ORCID',
    orcidId: '0000-0001-8814-5180',
    emailLabel: 'E-mail для связи',
    email: 'mail@kim-g.ru',
    openNotice: 'Локальный веб- и Desktop PWA визуализатор квантово-химических расчётов ORCA.',
    licenseTitle: 'Лицензия',
    licenseName: 'BSD 3-Clause License (SPDX: BSD-3-Clause)',
    copyrightLine: 'Copyright (c) 2026, Grigory A. Kim',
    licenseSummary:
      'Разрешается распространение и использование в исходной и бинарной формах, с изменениями или без них, при соблюдении следующих трёх условий:',
    licenseClauses: [
      '1. При распространении исходного кода должно сохраняться указание авторского права, данный список условий и отказ от гарантий.',
      '2. При распространении в бинарной форме указание авторского права, список условий и отказ от гарантий должны воспроизводиться в документации или сопроводительных материалах.',
      '3. Имя правообладателя и имена участников не могут использоваться для рекламы или продвижения производных продуктов без предварительного письменного разрешения.',
    ],
    licenseDisclaimer:
      'Программа предоставляется «как есть» без каких-либо явных или подразумеваемых гарантий и без ответственности за возможный ущерб от её использования.',
  },
};

const deBundle: GuideLocaleBundle = {
  chapters: [
    {
      id: 'quickstart',
      number: '01',
      title: 'Schnellstart & Dateiformate',
      summary: '100 % lokale Verarbeitung im Browser mit automatischer Datenzusammenführung.',
      paragraphs: [
        'OrcaView liest ORCA-4-, 5- und 6.0+-Dateien vollständig lokal im Browser aus — keine Koordinaten oder Wellenfunktionen werden hochgeladen.',
        'Ziehen Sie eine oder mehrere Dateien auf die 3D-Szene oder klicken Sie auf „Datei öffnen“. Jede neue Verbindung öffnet sich in einem eigenen Tab unter der Kopfleiste, ohne vorherige zu schließen; passende .json- (orca_2json), .molden- oder .hess-Dateien werden automatisch in den aktiven Tab integriert. In den Einstellungen lassen sich Tabs für schwache Systeme deaktivieren.',
      ],
      tableTitle: 'Unterstützte Formate',
      tableRows: [
        { key: '.out / .log', value: 'Geometrie, Optimierungsschritte, Energien, Gibbs G, Lösungsmittel/Modell, Dipol, Mulliken/Loewdin-Ladungen & Spins, IR & NORMAL MODES, TD-DFT, !PrintBasis !PrintMOs' },
        { key: '.hess', value: 'ORCA-Hessian-Datei ($atoms, $vibrational_frequencies, $normal_modes, $ir_spectrum)' },
        { key: '.json', value: 'orca_2json-Ausgabe mit GTO-Basissatz, MO-Koeffizienten und Populationen' },
        { key: '.molden / .mkl', value: 'Molden-Orbitale (orca_2mkl) für exakte 3D-Darstellung' },
        { key: '.cube / .cub', value: 'Vorberechnete Gaussian-Cube-Volumengitter' },
        { key: '.xyz', value: 'Einzelstrukturen und mehrstufige Trajektorien' },
        { key: '.gbw', value: 'Binär-Header-Inspektor mit kopierbaren orca_2json- / orca_2mkl-Befehlen' },
      ],
    },
    {
      id: 'viewport',
      number: '02',
      title: '3D-Ansicht, Kamera & Messungen',
      summary: 'Freie 360°-Quaternion-Rotation mit Trägheit, Positionsfeld und HiDPI-PNG-Export.',
      paragraphs: [
        'Drehen Sie das Molekül mit der linken Maustaste unbegrenzt über alle Achsen mit sanfter Trägheit (ohne Polwinkel-Sperre). Scrollen steuert den Zoom; Rechtsklick verschiebt die Ansicht.',
        'Am rechten Rand steht das einklappbare Feld „Position“ für Verschieben, Drehen, Rollen im/gegen den Uhrzeigersinn, Zentrieren und Umschalten zwischen Fein / Normal zur Verfügung.',
      ],
      bullets: [
        'Stile (Ball-and-Stick, Stick, CPK), Perspektive/Orthografie, Atomlabels, XYZ-Achsen und Dipolvektor liegen im unteren Dock.',
        'Aktivieren Sie „Messen“ und klicken Sie 2 Atome für Abstände r(1–2) oder 3 Atome für Winkel ∠(1–2–3).',
        'Taste H blendet Bedienelemente für saubere Publikations-Screenshots (PNG 1×–4×) ein/aus.',
      ],
    },
    {
      id: 'orbitals',
      number: '03',
      title: 'Molekülorbitale (3D-GTO & beliebige MOs)',
      summary: 'Parallele Web-Worker-Berechnung, HOMO–LUMO-Diagramm und Auswahl jedes MOs.',
      paragraphs: [
        'Im Tab „Orbitale“ sehen Sie HOMO/LUMO-Energien in eV und a.u. sowie das interaktive Niveaudiagramm. Über „3D-Geometrie eines beliebigen MOs berechnen“ wählen Sie jedes MO #0..#N per Liste oder ← / → und rendern seine exakte 3D-Isofläche.',
        'Für exaktes 3D-Rendering sind Basissatz und MO-Koeffizienten erforderlich (!PrintBasis !PrintMOs in .out, orca_2json .json, .molden oder .cube).',
      ],
      commandsTitle: 'ORCA-Befehle',
      commands: [
        '! B3LYP def2-TZVP PrintBasis PrintMOs',
        'orca_2json job.gbw -property',
        'orca_2mkl job -molden',
      ],
      bullets: [
        'Modi Transluzent, Solid und Wireframe, Isowert-Regler, Transparenz, Gitter bis 96³ und 5 Farbpaletten.',
        'Bei UHF/UKS-Rechnungen lässt sich zwischen Alpha- (α) und Beta-Kanal (β) wechseln.',
      ],
    },
    {
      id: 'populations',
      number: '04',
      title: 'Atomladungen & Spindichten',
      summary: 'Getrennte Tabs für Mulliken / Loewdin mit 3D-Farbskala und Excel-Export.',
      paragraphs: [
        'Sobald Mulliken- oder Loewdin-Tabellen vorliegen, erscheinen die Tabs „Ladungen“ und „Spins“ automatisch (jeweils vom letzten Optimierungsschritt).',
        'Blenden Sie Zahlenwerte auf Atomen ein und aktivieren Sie bei Bedarf die bipolare Atomfärbung samt symmetrischer Farbskala.',
      ],
      bullets: [
        'Der Excel-Export (.xlsx) enthält Index 1..N, Element, Mulliken/Loewdin, Summenformel =SUM(...), Lösungsmittelinfo und ein eingebettetes nummeriertes PNG der aktuellen 3D-Ansicht.',
      ],
    },
    {
      id: 'vibrations',
      number: '05',
      title: 'IR-Spektren & Hessian-3D-Schwingungen',
      summary: 'Schwingungsanimation (Normalisiert / ~1/√|ν|) und statische Vektorpfeile.',
      paragraphs: [
        'Der IR-Tab warnt vor signifikanten imaginären Frequenzen (< −50 cm⁻¹), markiert T/R-Nullmoden und zeichnet ein Gauß-verbreitertes IR-Spektrum.',
        'Bei vorhandenen Normalmoden (.out NORMAL MODES oder .hess) startet ein Klick auf eine Frequenzzeile die 3D-Animation samt Steuerung über der Tabelle und im schwebenden Mini-Panel.',
      ],
      bullets: [
        '„Normalisiert“: einheitliche maximale Auslenkung zum schnellen Formvergleich.',
        '„Absolut (~1/√|ν|)“: physikalische harmonische Amplitude proportional zu 1/√|ν| mit Skalierungsregler.',
        '„Pfeile“: pausiert in der Gleichgewichtsgeometrie und zeigt statische 3D-Vektorpfeile für Publikationen.',
      ],
    },
    {
      id: 'uvvis',
      number: '06',
      title: 'TD-DFT UV-Vis-Spektren',
      summary: 'Gauß-Verbreiterung, Spinfilter, Kurvenmaxima und Orbitalbeiträge.',
      paragraphs: [
        'OrcaView parst ORCA-6- und ORCA-5-TD-DFT-Spektren inklusive Singulett/Triplett-Zuordnung und HOMO/LUMO-Übergangsgewichten.',
        'Im Spektrenfenster lassen sich X-Achse (nm/eV), Y-Achse (ε, f_osc, 0…1), FWHM (eV/nm), sichtbarer Bereich (380–750 nm) und kollisionsfreie Peaklabels anpassen.',
      ],
    },
    {
      id: 'optAndGibbs',
      number: '07',
      title: 'Geometrieoptimierung & Gibbs ΔG',
      summary: 'Trajektorien-Wiedergabe, Struktur-Export und gespeicherter ΔG-Referenzrechner.',
      paragraphs: [
        'Im Tab „Übersicht“ stehen Play/Pause (1×/2×/4×), Schritt-Slider, Konvergenzdiagramm und Exporte (.xyz, MDL .mol, multi-.xyz) bereit.',
        'Im Tab „Werkzeuge“ berechnet „Gibbs-Freie-Energie-Differenz (ΔG)“ die Differenz ΔG = G − G₀ in Eh und eV gegen ein lokal im Browser gespeichertes Null-Referenzmolekül.',
      ],
    },
    {
      id: 'i18nAndPwa',
      number: '08',
      title: 'Sprachen, EN Pub. & Desktop PWA',
      summary: 'Fünf Sprachen, englischer Publikationsexport und Offline-Installation.',
      paragraphs: [
        'Unterstützt EN, RU, DE, FR und ZH. Mit „EN pub.“ werden exportierte Diagramme, Tabellen und Strukturkommentare für Journale englisch ausgegeben.',
        'Über „Installieren“ lässt sich OrcaView als eigenständige Desktop-PWA komplett offline nutzen.',
      ],
      tableTitle: 'Tastenkürzel & Einstellungen',
      tableRows: [
        { key: 'Taste H', value: 'Sauberer Screenshot-Modus (blendet Seitenleiste, Dock und Schwingungs-Overlay aus)' },
        { key: 'Escape', value: 'Geöffnete Dialoge und Menüs schließen' },
        { key: 'Einstellungen', value: 'Standardwerte für 3D-Stil, Gitterauflösung und Dezimaltrennzeichen (, / .) speichern' },
      ],
    },
  ],
  author: {
    fullName: 'Grigory A. Kim (Ким Григорий Андреевич)',
    positionAndAffiliation:
      'Wissenschaftlicher Mitarbeiter (Junior Researcher), I.-Ja.-Postowski-Institut für Organische Synthese, Ural-Abteilung der Russischen Akademie der Wissenschaften',
    orcidLabel: 'ORCID',
    orcidId: '0000-0001-8814-5180',
    emailLabel: 'Kontakt-E-Mail',
    email: 'mail@kim-g.ru',
    openNotice: 'Lokaler Browser- und Desktop-PWA-Visualisierer für ORCA-Quantenchemie.',
    licenseTitle: 'Lizenz',
    licenseName: 'BSD 3-Clause License (SPDX: BSD-3-Clause)',
    copyrightLine: 'Copyright (c) 2026, Grigory A. Kim',
    licenseSummary:
      'Weiterverbreitung und Nutzung in Quell- und Binärform, mit oder ohne Änderungen, sind unter folgenden drei Bedingungen zulässig:',
    licenseClauses: [
      '1. Quellcode-Weiterverbreitungen müssen den Copyright-Vermerk, diese Bedingungen und den Haftungsausschluss beibehalten.',
      '2. Binäre Weiterverbreitungen müssen den Copyright-Vermerk, diese Bedingungen und den Haftungsausschluss in der Dokumentation wiedergeben.',
      '3. Weder der Name des Rechteinhabers noch die Namen von Mitwirkenden dürfen ohne vorherige schriftliche Genehmigung zur Bewerbung abgeleiteter Produkte verwendet werden.',
    ],
    licenseDisclaimer:
      'Bereitstellung „wie besehen“ ohne ausdrückliche oder stillschweigende Gewährleistung oder Haftung für Schäden.',
  },
};

const frBundle: GuideLocaleBundle = {
  chapters: [
    {
      id: 'quickstart',
      number: '01',
      title: 'Démarrage rapide & Formats',
      summary: 'Traitement 100 % local dans le navigateur et fusion automatique des fichiers.',
      paragraphs: [
        'OrcaView analyse les sorties ORCA 4, 5 et 6.0+ entièrement en local dans votre navigateur, sans aucun envoi vers un serveur.',
        'Glissez-déposez un ou plusieurs fichiers sur la scène 3D ou cliquez sur « Ouvrir ». Chaque nouveau composé s’ouvre dans un onglet dédié sous l’en-tête sans fermer les précédents ; le dépôt d’un .json (orca_2json), .molden ou .hess compatible fusionne automatiquement avec l’onglet actif. Les onglets peuvent être désactivés dans les Paramètres (pour systèmes modestes).',
      ],
      tableTitle: 'Formats pris en charge',
      tableRows: [
        { key: '.out / .log', value: 'Géométrie, étapes d’optimisation, énergies, Gibbs G, solvant/modèle, dipôle, charges et spins Mulliken/Loewdin, IR & NORMAL MODES, TD-DFT, !PrintBasis !PrintMOs' },
        { key: '.hess', value: 'Fichier hessien ORCA ($atoms, $vibrational_frequencies, $normal_modes, $ir_spectrum)' },
        { key: '.json', value: 'Export orca_2json avec base GTO, coefficients OM et populations' },
        { key: '.molden / .mkl', value: 'Orbitales Molden (orca_2mkl) pour le rendu 3D exact' },
        { key: '.cube / .cub', value: 'Grilles volumétriques Gaussian Cube précalculées' },
        { key: '.xyz', value: 'Structures simples ou trajectoires multi-images' },
        { key: '.gbw', value: 'Inspecteur d’en-tête binaire avec commandes orca_2json / orca_2mkl prêtes à copier' },
      ],
    },
    {
      id: 'viewport',
      number: '02',
      title: 'Scène 3D, Caméra & Mesures',
      summary: 'Rotation quaternion 360° illimitée avec inertie, panneau Position et captures HiDPI.',
      paragraphs: [
        'Faites pivoter la molécule librement selon tous les axes avec le bouton gauche et une inertie fluide, sans blocage polaire. La molette gère le zoom et le clic droit le déplacement.',
        'Le panneau repliable « Position » à droite permet le déplacement, la rotation, le roulis horaire/antihoraire, le centrage et le pas Précis / Normal.',
      ],
      bullets: [
        'Styles Ball-and-Stick, Stick, CPK et projection Perspective/Orthographique dans la barre inférieure.',
        'Mode Mesure : cliquez 2 atomes pour la distance r(1–2) ou 3 atomes pour l’angle ∠(1–2–3).',
        'Touche H : masque l’interface pour des captures PNG (1×–4×) prêtes pour publication.',
      ],
    },
    {
      id: 'orbitals',
      number: '03',
      title: 'Orbitales moléculaires (3D & toute OM)',
      summary: 'Évaluation GTO multi-thread en Web Workers, diagramme HOMO–LUMO et calcul de toute OM.',
      paragraphs: [
        'L’onglet « Orbitales » affiche les énergies HOMO/LUMO en eV et u.a. ainsi que le diagramme interactif. Le bloc « Calculer la géométrie 3D d’une OM » permet de choisir n’importe quelle orbitale #0..#N (liste ou ← / →) et de lancer son rendu 3D exact.',
        'Le rendu 3D exact repose uniquement sur les coefficients GTO (!PrintBasis !PrintMOs, .json orca_2json, .molden) ou une grille .cube.',
      ],
      commandsTitle: 'Commandes ORCA utiles',
      commands: [
        '! B3LYP def2-TZVP PrintBasis PrintMOs',
        'orca_2json job.gbw -property',
        'orca_2mkl job -molden',
      ],
      bullets: [
        'Modes Translucide, Solide et Filaire, isovaleur, opacité, résolution jusqu’à 96³ et 5 palettes.',
        'Commutateur de canal Alpha (α) / Beta (β) pour les calculs UHF/UKS à couches ouvertes.',
      ],
    },
    {
      id: 'populations',
      number: '04',
      title: 'Charges & Spins (Mulliken / Loewdin)',
      summary: 'Onglets séparés, étiquettes 3D sur les atomes, coloration bipolaire et export Excel.',
      paragraphs: [
        'Les onglets « Charges » et « Spins » apparaissent automatiquement dès qu’une table Mulliken ou Loewdin est détectée (dernière étape pour une optimisation).',
        'Affichez les valeurs numériques sur la molécule 3D et activez la coloration bipolaire avec échelle symétrique.',
      ],
      bullets: [
        'Export Excel (.xlsx) incluant indices 1..N, élément, Mulliken/Loewdin, somme =SUM(...), solvant et capture PNG numérotée orientée exactement comme à l’écran.',
      ],
    },
    {
      id: 'vibrations',
      number: '05',
      title: 'Spectres IR & Vibrations 3D du Hessien',
      summary: 'Animation harmonique (Normalisée / ~1/√|ν|) et flèches statiques de publication.',
      paragraphs: [
        'L’onglet « IR » signale les fréquences imaginaires (< −50 cm⁻¹), distingue les modes T/R et trace un spectre IR élargi par gaussiennes.',
        'Lorsque les modes normaux (.out NORMAL MODES ou .hess) sont présents, cliquez sur une ligne de fréquence pour piloter l’animation 3D ou les flèches depuis l’onglet et la mini-barre flottante.',
      ],
      bullets: [
        '« Normalisée » : amplitude visuelle uniforme pour comparer clairement la géométrie du mode.',
        '« Absolue (~1/√|ν|) » : amplitude physique proportionnelle à 1/√|ν| avec curseur d’échelle.',
        '« Flèches » : fige l’équilibre et trace les vecteurs de déplacement 3D pour les figures d’articles.',
      ],
    },
    {
      id: 'uvvis',
      number: '06',
      title: 'Spectres UV-Vis (TD-DFT)',
      summary: 'Élargissement gaussien, filtres spin/f_osc, maxima de courbe et contributions OM.',
      paragraphs: [
        'OrcaView lit les spectres TD-DFT ORCA 6 et ORCA 5 et associe chaque transition aux poids HOMO/LUMO.',
        'Personnalisez les axes (nm/eV, ε, f_osc, 0…1), la largeur FWHM (eV/nm), la bande visible (380–750 nm) et l’annotation automatique des maxima (◆).',
      ],
    },
    {
      id: 'optAndGibbs',
      number: '07',
      title: 'Optimisation de géométrie & ΔG de Gibbs',
      summary: 'Lecture de trajectoire, export .mol/.xyz et calculateur ΔG persistant.',
      paragraphs: [
        'L’onglet « Aperçu » offre la lecture Play/Pause (1×/2×/4×), le graphique SVG de convergence et l’export d’étape (.xyz, MDL .mol) ou complet (multi-.xyz).',
        'Dans « Outils », le calculateur « Différence d’énergie de Gibbs (ΔG) » mémorise une molécule de référence (0) dans le navigateur et affiche ΔG = G − G₀ en Eh et eV.',
      ],
    },
    {
      id: 'i18nAndPwa',
      number: '08',
      title: 'Langues, « EN pub. » & PWA Bureau',
      summary: 'Cinq langues d’interface, export anglais et fonctionnement hors ligne.',
      paragraphs: [
        'Disponible en EN, RU, DE, FR et ZH. Le mode « EN pub. » exporte graphiques, tableaux et commentaires en anglais pour les revues internationales.',
        'Installez OrcaView comme application Desktop PWA pour l’utiliser hors ligne dans sa propre fenêtre.',
      ],
      tableTitle: 'Raccourcis & Préférences',
      tableRows: [
        { key: 'Touche H', value: 'Mode capture propre (masque inspecteur, barre inférieure et mini-panneau IR)' },
        { key: 'Échap', value: 'Ferme les fenêtres modales ou menus actifs' },
        { key: 'Paramètres', value: 'Sauvegarde du style 3D, de la grille et du séparateur décimal (, / .) dans localStorage' },
      ],
    },
  ],
  author: {
    fullName: 'Grigory A. Kim (Ким Григорий Андреевич)',
    positionAndAffiliation:
      'Chercheur junior, Institut de synthèse organique I. Ya. Postovski, Branche de l’Oural de l’Académie des sciences de Russie',
    orcidLabel: 'ORCID',
    orcidId: '0000-0001-8814-5180',
    emailLabel: 'E-mail de contact',
    email: 'mail@kim-g.ru',
    openNotice: 'Visualiseur open-source local et Desktop PWA pour la chimie quantique ORCA.',
    licenseTitle: 'Licence',
    licenseName: 'BSD 3-Clause License (SPDX: BSD-3-Clause)',
    copyrightLine: 'Copyright (c) 2026, Grigory A. Kim',
    licenseSummary:
      'La redistribution et l’utilisation sous forme source ou binaire, avec ou sans modification, sont autorisées sous réserve des trois conditions suivantes :',
    licenseClauses: [
      '1. Toute redistribution du code source doit conserver la mention de droit d’auteur, ces trois conditions et l’exclusion de garantie.',
      '2. Toute redistribution binaire doit reproduire la mention de droit d’auteur, ces conditions et l’exclusion de garantie dans la documentation associée.',
      '3. Ni le nom du titulaire des droits ni ceux des contributeurs ne peuvent servir à promouvoir des produits dérivés sans autorisation écrite préalable.',
    ],
    licenseDisclaimer:
      'Logiciel fourni « tel quel », sans garantie expresse ou implicite ni responsabilité pour tout dommage résultant de son utilisation.',
  },
};

const zhBundle: GuideLocaleBundle = {
  chapters: [
    {
      id: 'quickstart',
      number: '01',
      title: '快速入门与支持格式',
      summary: '100% 浏览器本地离线解析，支持多文件自动合并。',
      paragraphs: [
        'OrcaView 完全在您的浏览器本地解析 ORCA 4、5 与 6.0+ 输出文件，所有分子坐标、波函数和光谱均不会上传至服务器。',
        '直接将文件拖入 3D 画布，或点击顶部“打开文件”。每个新分子都会在顶部标签栏中以新标签页打开，不会关闭之前的化合物；当在激活的 .out 标签页下继续拖入兼容的 .json (orca_2json)、.molden 或 .hess 时，数据会自动合并。低配置设备可在“设置”中禁用标签页以节省内存。',
      ],
      tableTitle: '支持的文件格式',
      tableRows: [
        { key: '.out / .log', value: '坐标、优化轨迹与能量、吉布斯自由能 G、溶剂/模型、偶极矩、Mulliken/Loewdin 电荷与自旋、IR 与 NORMAL MODES、TD-DFT、!PrintBasis !PrintMOs' },
        { key: '.hess', value: 'ORCA Hessian 文件（$atoms, $vibrational_frequencies, $normal_modes, $ir_spectrum）' },
        { key: '.json', value: 'orca_2json 导出，包含 GTO 基组、MO 系数矩阵及原子布居' },
        { key: '.molden / .mkl', value: '通过 orca_2mkl 导出的 Molden 轨道文件，用于精确 3D 渲染' },
        { key: '.cube / .cub', value: '预计算的 Gaussian Cube 三维体网格文件' },
        { key: '.xyz', value: '单帧分子结构或多帧优化轨迹' },
        { key: '.gbw', value: '二进制文件头检查器，附带可复制的 orca_2json / orca_2mkl 转换命令' },
      ],
    },
    {
      id: 'viewport',
      number: '02',
      title: '3D 视口、相机与几何测量',
      summary: '无极角锁定的全轴 360° 惯性旋转、精调位置面板与高清 PNG 截图。',
      paragraphs: [
        '使用鼠标左键可沿任意轴无限旋转分子并带有平滑惯性，不会在俯视图卡住；滚轮缩放，右键拖拽平移。',
        '3D 画布右侧可展开“位置”控制面板：支持按步平移、旋转、顺/逆时针平面滚转、一键居中以及“精细 / 常规”步长切换。',
      ],
      bullets: [
        '底部工具栏可切换球棍、棍状与 CPK 样式、透视/正交投影、原子标签、坐标轴与偶极矩矢量。',
        '开启“测量”模式后，点击 2 个原子可测键长 r(1–2)，点击 3 个原子可测键角 ∠(1–2–3)。',
        '按 H 键可隐藏侧边栏与浮动面板以便导出纯净的 1×–4× 论文级 PNG 截图。',
      ],
    },
    {
      id: 'orbitals',
      number: '03',
      title: '分子轨道 (3D 渲染与任意 MO 计算)',
      summary: '多线程 Web Worker 计算 GTO 网格、HOMO–LUMO 能级图与任意轨道选择。',
      paragraphs: [
        '在“轨道”选项卡中可查看 HOMO/LUMO 能量（eV 与 a.u.）及交互式能级图。使用“计算任意 MO 的 3D 几何形状”面板，可通过下拉菜单或 ← / → 按钮直接选择任意轨道 #0..#N 并生成精确 3D 等值面。',
        '3D 轨道仅基于严格量子化学数据计算（.out 中的 !PrintBasis !PrintMOs、orca_2json .json、.molden 或 .cube），不使用半经验近似猜测。',
      ],
      commandsTitle: 'ORCA 输出与转换命令',
      commands: [
        '! B3LYP def2-TZVP PrintBasis PrintMOs',
        'orca_2json job.gbw -property',
        'orca_2mkl job -molden',
      ],
      bullets: [
        '支持半透明、实心与线框模式，可调等值面阈值 (±a.u.)、透明度、最高 96³ 网格精度及 5 套配色方案。',
        '对于开壳层 UHF/UKS 计算，可随时切换 Alpha (α) 与 Beta (β) 自旋通道。',
      ],
    },
    {
      id: 'populations',
      number: '04',
      title: '原子电荷与自旋布居',
      summary: '独立“电荷”与“自旋”选项卡、3D 原子数值标注及带图 Excel 导出。',
      paragraphs: [
        '当文件中包含 Mulliken 或 Loewdin 表时，“电荷”和“自旋”选项卡会自动出现（优化任务默认读取最终收敛构型）。',
        '可在 3D 分子上直接开启数值标注，并启用红蓝（电荷）或琥珀青（自旋）双极性着色与对称色标。',
      ],
      bullets: [
        '导出 Excel (.xlsx) 包含 1..N 编号、元素符号、Mulliken/Loewdin 列、=SUM(...) 求和行、溶剂环境标注，以及按当前视角截取并带 1..N 原子编号的分子高清插图。',
      ],
    },
    {
      id: 'vibrations',
      number: '05',
      title: '红外光谱与 Hessian 3D 振动',
      summary: '点击频率播放振动动画（归一化 / ~1/√|ν|）及论文级静态矢量箭头。',
      paragraphs: [
        '“红外”选项卡会自动标记显著虚频（< −50 cm⁻¹）和 T/R 平动转动零频，并绘制高斯展宽红外光谱。',
        '若文件含有简正振动向量（.out 的 NORMAL MODES 或 .hess），点击表格中的任意频率即可在 3D 场景播放动画，并可通过表上方和画布右上角浮动小面板控制。',
      ],
      bullets: [
        '“归一化”模式：所有频率采用统一视觉最大位移，便于观察振动方式。',
        '“物理振幅 (~1/√|ν|)”模式：按谐振物理振幅 1/√|ν| 自动缩放并可配合滑块调节。',
        '“静态箭头”模式：暂停在平衡构型上绘制清晰 3D 位移矢量（实频钴蓝、虚频绯红），可直接截屏用于学术论文。',
      ],
    },
    {
      id: 'uvvis',
      number: '06',
      title: 'TD-DFT UV-Vis 光谱',
      summary: '高斯展宽、自旋/f_osc 过滤、真实包络峰极值与轨道跃迁归属。',
      paragraphs: [
        '自动解析 ORCA 6 与 ORCA 5 TD-DFT 吸收光谱（电偶极并支持速度偶极回退），并匹配主要 HOMO/LUMO 轨道跃迁权重。',
        '在独立光谱窗口中可切换 X 轴 (nm/eV)、Y 轴 (ε、f_osc 或归一化)、FWHM 展宽单位 (eV/nm)、可见光区 (380–750 nm) 及防重叠峰标注 (◆)。',
      ],
    },
    {
      id: 'optAndGibbs',
      number: '07',
      title: '结构优化轨迹与吉布斯 ΔG',
      summary: '优化步播放、结构导出与浏览器持久化的 ΔG 参比计算器。',
      paragraphs: [
        '“概览”选项卡提供几何优化轨迹播放（1×/2×/4×）、SVG 能量收敛曲线以及单步 (.xyz / MDL .mol) 或全轨迹 (multi-.xyz) 导出。',
        '在“工具”选项卡中，“吉布斯自由能差 (ΔG)”可将当前分子设为零点参考 (G₀) 并保存在浏览器中；之后加载其他分子即可即时查看 Eh 和 eV 单位的 ΔG = G − G₀。',
      ],
    },
    {
      id: 'i18nAndPwa',
      number: '08',
      title: '多语言、英文投稿导出与 PWA',
      summary: '五种语言界面、英文发表模式与离线桌面应用安装。',
      paragraphs: [
        '支持中文、英文、俄文、德文与法文。开启“EN 发表”开关后，导出的图表、表格与结构注释均切换为英文，方便国际期刊投稿而不改变界面语言。',
        '在 Chromium 内核浏览器中点击顶部“安装应用”，即可作为独立桌面 PWA 完全离线运行。',
      ],
      tableTitle: '快捷键与默认设置',
      tableRows: [
        { key: 'H 键', value: '切换纯净截图模式（隐藏侧栏、底部工具栏与振动浮动面板）' },
        { key: 'Escape', value: '关闭当前弹窗或菜单' },
        { key: '设置', value: '将默认 3D 样式、网格精度与小数分隔符 (. 或 ,) 持久化至 localStorage' },
      ],
    },
  ],
  author: {
    fullName: 'Grigory A. Kim（Ким Григорий Андреевич）',
    positionAndAffiliation:
      '俄罗斯科学院乌拉尔分院 И. Я. 波斯托夫斯基有机合成研究所 初级研究员',
    orcidLabel: 'ORCID',
    orcidId: '0000-0001-8814-5180',
    emailLabel: '联系邮箱',
    email: 'mail@kim-g.ru',
    openNotice: '面向 ORCA 量子化学计算的本地开源网页与桌面 PWA 可视化工具。',
    licenseTitle: '开源许可证',
    licenseName: 'BSD 3-Clause License (SPDX: BSD-3-Clause)',
    copyrightLine: 'Copyright (c) 2026, Grigory A. Kim',
    licenseSummary: '在满足以下三项条件的前提下，允许以源代码或二进制形式进行再分发与使用（无论是否修改）：',
    licenseClauses: [
      '1. 源代码再分发必须保留上述版权声明、本三项条件及免责声明。',
      '2. 二进制形式再分发必须在文档或随附材料中重现上述版权声明、本三项条件及免责声明。',
      '3. 未经事先书面许可，不得使用版权持有人或贡献者的姓名来背书或推广衍生产品。',
    ],
    licenseDisclaimer: '本软件按“原样”提供，不附带任何明示或暗示保证，亦不对使用产生的任何损害承担责任。',
  },
};

export const GUIDE_CONTENT: Record<Locale, GuideLocaleBundle> = {
  en: enBundle,
  ru: ruBundle,
  de: deBundle,
  fr: frBundle,
  zh: zhBundle,
};
