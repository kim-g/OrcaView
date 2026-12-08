import writeXlsxFile, { type Cell, type Row } from 'write-excel-file/browser';
import {
  Atom,
  Bond,
  DecimalSeparator,
  ElectronicTransition,
  Locale,
  OptimizationStep,
  VibrationalMode,
} from '../types/quantum';
import { localizeModeStatus, localizeSpinLabel, translate } from '../i18n';

export function sanitizeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9а-яА-Я._-]+/g, '_').replace(/^_+|_+$/g, '') || 'molecule';
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toAsciiSafe(raw: string): string {
  const cleaned = raw.replace(/[^\x20-\x7E]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'molecule';
}

/**
 * Formats a single optimization step as standard XYZ text.
 */
export function formatXyzStep(
  atoms: Atom[],
  title: string,
  stepNumber?: number,
  energyEh?: number | null,
  locale: Locale = 'en'
): string {
  const displayTitle = locale === 'en' ? toAsciiSafe(title) : title;
  const stepWord = translate(locale, 'exp.structStep');
  const commentParts = [displayTitle];
  if (stepNumber !== undefined) commentParts.push(`${stepWord} ${stepNumber}`);
  if (energyEh !== null && energyEh !== undefined) {
    commentParts.push(`E = ${energyEh.toFixed(8)} Eh`);
  }
  const lines = [
    String(atoms.length),
    commentParts.join(' | '),
    ...atoms.map(
      (a) =>
        `${a.symbol.padEnd(2, ' ')}  ${a.x.toFixed(6).padStart(12, ' ')}  ${a.y
          .toFixed(6)
          .padStart(12, ' ')}  ${a.z.toFixed(6).padStart(12, ' ')}`
    ),
  ];
  return lines.join('\n') + '\n';
}

/**
 * Formats all optimization steps as a single multi-frame XYZ trajectory.
 */
export function formatMultiXyz(
  steps: OptimizationStep[],
  title: string,
  locale: Locale = 'en'
): string {
  return steps
    .map((s) => formatXyzStep(s.atoms, title, s.step, s.energyEh, locale))
    .join('');
}

/**
 * Formats a single structure as a valid MDL Molfile V2000 (.mol).
 * Compatible with ChemDraw, Avogadro, Chemcraft, Mercury, RDKit, and OpenBabel.
 */
export function formatMolV2000(
  atoms: Atom[],
  bonds: Bond[],
  title: string,
  stepNumber?: number,
  energyEh?: number | null,
  charge = 0,
  locale: Locale = 'en'
): string {
  const normalizedTitle = locale === 'en' ? toAsciiSafe(title) : title;
  const safeTitle = normalizedTitle.replace(/[\r\n]+/g, ' ').slice(0, 76);
  const stepWord = translate(locale, 'exp.structStep');
  const now = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const stamp = `${pad2(now.getMonth() + 1)}${pad2(now.getDate())}${String(now.getFullYear()).slice(-2)}${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  const programLine = `  OrcaView${stamp}3D`;
  const comment = [
    stepNumber !== undefined ? `${stepWord} ${stepNumber}` : null,
    energyEh !== null && energyEh !== undefined ? `E=${energyEh.toFixed(8)} Eh` : null,
  ]
    .filter(Boolean)
    .join(' | ')
    .slice(0, 76);

  const nAtoms = Math.min(atoms.length, 999);
  const nBonds = Math.min(bonds.length, 999);
  const countsLine =
    `${String(nAtoms).padStart(3, ' ')}${String(nBonds).padStart(3, ' ')}` +
    `  0  0  0  0  0  0  0  0999 V2000`;

  const atomLines = atoms.slice(0, nAtoms).map((a) => {
    const x = a.x.toFixed(4).padStart(10, ' ');
    const y = a.y.toFixed(4).padStart(10, ' ');
    const z = a.z.toFixed(4).padStart(10, ' ');
    const sym = a.symbol.padEnd(3, ' ');
    return `${x}${y}${z} ${sym} 0  0  0  0  0  0  0  0  0  0  0  0`;
  });

  const bondLines = bonds
    .filter((b) => b.from < nAtoms && b.to < nAtoms)
    .slice(0, nBonds)
    .map((b) => {
      const a1 = String(b.from + 1).padStart(3, ' ');
      const a2 = String(b.to + 1).padStart(3, ' ');
      // V2000 bond types: 1=single, 2=double, 3=triple, 4=aromatic
      const type =
        b.order >= 2.5 ? 3 : b.order >= 1.8 ? 2 : b.order >= 1.3 ? 4 : 1;
      return `${a1}${a2}${String(type).padStart(3, ' ')}  0  0  0  0`;
    });

  const footer: string[] = [];
  if (charge !== 0 && nAtoms > 0) {
    footer.push(`M  END`);
  } else {
    footer.push(`M  END`);
  }

  return [safeTitle, programLine, comment, countsLine, ...atomLines, ...bondLines, ...footer, ''].join(
    '\r\n'
  );
}

function fmtNum(value: number, decimals: number, sep: DecimalSeparator): string {
  const s = value.toFixed(decimals);
  return sep === ',' ? s.replace('.', ',') : s;
}

/**
 * Formats vibrational frequencies as TSV (Tab-Separated Values) for direct paste into Excel.
 */
export function formatFrequenciesTsv(
  modes: VibrationalMode[],
  decimalSep: DecimalSeparator,
  locale: Locale = 'en'
): string {
  const header = [
    translate(locale, 'exp.freqColMode'),
    translate(locale, 'exp.freqColFreqAscii'),
    translate(locale, 'exp.freqColInt'),
    translate(locale, 'exp.freqColEpsAscii'),
    translate(locale, 'exp.freqColT2Ascii'),
    translate(locale, 'exp.freqColStatus'),
  ].join('\t');

  const rows = modes.map((m) =>
    [
      String(m.mode),
      fmtNum(m.freqCm1, 2, decimalSep),
      fmtNum(m.intensityKmMol, 2, decimalSep),
      fmtNum(m.eps, 4, decimalSep),
      fmtNum(m.tSquared, 6, decimalSep),
      localizeModeStatus(m, locale),
    ].join('\t')
  );
  return [header, ...rows].join('\r\n');
}

/**
 * Formats vibrational frequencies as CSV with UTF-8 BOM so Windows Excel reads Unicode cleanly.
 * Uses `;` delimiter when decimal separator is `,`, and `,` when decimal separator is `.`.
 */
export function formatFrequenciesCsvBlob(
  modes: VibrationalMode[],
  decimalSep: DecimalSeparator,
  locale: Locale = 'en'
): Blob {
  const delim = decimalSep === ',' ? ';' : ',';
  const header = [
    translate(locale, 'exp.freqColMode'),
    translate(locale, 'exp.freqColFreqAscii'),
    translate(locale, 'exp.freqColInt'),
    translate(locale, 'exp.freqColEpsAscii'),
    translate(locale, 'exp.freqColT2Ascii'),
    translate(locale, 'exp.freqColStatus'),
  ]
    .map((h) => escapeCsvField(h, delim))
    .join(delim);

  const rows = modes.map((m) =>
    [
      String(m.mode),
      fmtNum(m.freqCm1, 2, decimalSep),
      fmtNum(m.intensityKmMol, 2, decimalSep),
      fmtNum(m.eps, 4, decimalSep),
      fmtNum(m.tSquared, 6, decimalSep),
      localizeModeStatus(m, locale),
    ]
      .map((cell) => escapeCsvField(cell, delim))
      .join(delim)
  );
  // Prepend UTF-8 BOM (\uFEFF)
  const content = '\uFEFF' + [header, ...rows].join('\r\n') + '\r\n';
  return new Blob([content], { type: 'text/csv;charset=utf-8' });
}

function stripIllegalXmlChars(s: string): string {
  // XML 1.0 forbids control characters 0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F, and 0xFFFE/0xFFFF
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function safeXlsxNumber(value: number, decimals: number): number | null {
  if (!Number.isFinite(value)) return null;
  const rounded = Number(value.toFixed(decimals));
  if (!Number.isFinite(rounded)) return null;
  return rounded === 0 ? 0 : rounded;
}

function numberFormatForDecimals(decimals: number): string {
  if (decimals <= 0) return '0';
  return `0.${'0'.repeat(decimals)}`;
}

type XlsxCellInput =
  | { kind: 'text'; value: string; style?: number }
  | { kind: 'num'; value: number; decimals?: number; style?: number }
  | { kind: 'empty'; style?: number };

/**
 * Generates a standards-compliant Excel workbook (.xlsx) via `write-excel-file/browser`.
 * Uses battle-tested OOXML generation so Microsoft Excel opens the file with zero recovery warnings.
 */
async function buildSimpleXlsxBlob(options: {
  sheetName: string;
  colWidths: number[];
  rows: XlsxCellInput[][];
  highlightFontHex: string;
  highlightFillHex: string;
}): Promise<Blob> {
  const { sheetName, colWidths, rows, highlightFontHex, highlightFillHex } = options;

  const safeSheetName =
    stripIllegalXmlChars(sheetName)
      .replace(/[:\\/?*[\]]+/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet1';

  const styleProps = (st: number | undefined) => {
    switch (st) {
      case 1:
        return {
          fontWeight: 'bold' as const,
          fontSize: 12,
          textColor: '#0F172A',
        };
      case 2:
        return {
          fontWeight: 'bold' as const,
          fontSize: 10,
          textColor: '#0F172A',
          backgroundColor: '#F1F5F9',
          bottomBorderStyle: 'thin' as const,
          bottomBorderColor: '#CBD5E1',
        };
      case 3:
        return {
          fontWeight: 'bold' as const,
          fontSize: 10,
          textColor: highlightFontHex,
          backgroundColor: highlightFillHex,
        };
      default:
        return {
          fontSize: 10,
          textColor: '#0F172A',
        };
    }
  };

  const sheetData: Row[] = rows.map((rowCells) => {
    if (!rowCells || rowCells.length === 0) return [null];
    return rowCells.map((cell): Cell => {
      const props = styleProps(cell.style);
      if (cell.kind === 'text') {
        const cleaned = stripIllegalXmlChars(String(cell.value ?? '')).slice(0, 32767);
        return {
          type: String,
          value: cleaned,
          ...props,
        };
      }
      if (cell.kind === 'num') {
        const decimals = cell.decimals ?? 4;
        const num = safeXlsxNumber(cell.value, decimals);
        if (num === null) {
          return cell.style ? { type: String, value: '', ...props } : null;
        }
        return {
          type: Number,
          value: num,
          format: numberFormatForDecimals(decimals),
          ...props,
        };
      }
      return cell.style ? { type: String, value: '', ...props } : null;
    });
  });

  return writeXlsxFile(
    sheetData,
    {
      sheet: safeSheetName,
      columns: colWidths.map((width) => ({ width })),
    },
    {
      fontFamily: 'Calibri',
      fontSize: 10,
    }
  ).toBlob();
}

/**
 * Generates a standards-compliant binary OOXML Excel workbook (.xlsx).
 */
export async function generateFrequenciesXlsxBlob(
  modes: VibrationalMode[],
  moleculeName: string,
  methodLabel?: string,
  locale: Locale = 'en'
): Promise<Blob> {
  const severeImag = modes.filter((m) => m.freqCm1 < -50);
  const minorImag = modes.filter((m) => m.isImaginary && m.freqCm1 >= -50);

  const rows: XlsxCellInput[][] = [
    [{ kind: 'text', value: translate(locale, 'exp.freqTitle', { name: moleculeName }), style: 1 }],
  ];
  if (methodLabel) {
    rows.push([{ kind: 'text', value: translate(locale, 'exp.freqMethod', { method: methodLabel }), style: 0 }]);
  }
  rows.push([
    {
      kind: 'text',
      value:
        severeImag.length > 0
          ? translate(locale, 'exp.freqSevere', {
              count: severeImag.length,
              list: severeImag.map((m) => m.freqCm1.toFixed(1)).join(', '),
            })
          : minorImag.length > 0
          ? translate(locale, 'exp.freqMinor', { count: minorImag.length })
          : translate(locale, 'exp.freqOk'),
      style: severeImag.length > 0 ? 3 : 0,
    },
  ]);
  rows.push([]); // blank separator row
  rows.push(
    [
      translate(locale, 'exp.freqColMode'),
      translate(locale, 'exp.freqColFreq'),
      translate(locale, 'exp.freqColInt'),
      translate(locale, 'exp.freqColEps'),
      translate(locale, 'exp.freqColT2'),
      translate(locale, 'exp.freqColStatus'),
    ].map((h) => ({ kind: 'text' as const, value: h, style: 2 }))
  );

  for (const m of modes) {
    const st = m.freqCm1 < -50 ? 3 : 0;
    rows.push([
      { kind: 'num', value: m.mode, decimals: 0, style: st },
      { kind: 'num', value: m.freqCm1, decimals: 2, style: st },
      { kind: 'num', value: m.intensityKmMol, decimals: 2, style: st },
      { kind: 'num', value: m.eps, decimals: 4, style: st },
      { kind: 'num', value: m.tSquared, decimals: 6, style: st },
      { kind: 'text', value: localizeModeStatus(m, locale), style: st },
    ]);
  }

  return buildSimpleXlsxBlob({
    sheetName: translate(locale, 'exp.freqSheet'),
    colWidths: [9, 18, 16, 18, 14, 20],
    rows,
    highlightFontHex: '#991B1B',
    highlightFillHex: '#FEF2F2',
  });
}

function escapeCsvField(val: string, delim: string): string {
  if (val.includes(delim) || val.includes('"') || val.includes('\n') || val.includes('\r')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function formatContributionsSummary(
  tr: ElectronicTransition,
  options: { compact?: boolean; maxItems?: number; includeRaw?: boolean } = {}
): string {
  const { compact = false, maxItems = 3, includeRaw = false } = options;
  if (!tr.contributions || tr.contributions.length === 0) return '—';
  return tr.contributions
    .slice(0, maxItems)
    .map((c) => {
      const pct = Math.round(c.weight * 100);
      const name = compact ? c.shortLabel : c.label;
      if (includeRaw && c.rawLabel && c.rawLabel !== name) {
        return `${name} [${c.rawLabel}] (${pct}%)`;
      }
      return `${name} (${pct}%)`;
    })
    .join(', ');
}

/**
 * Formats TD-DFT electronic transitions as TSV for direct paste into Excel.
 */
export function formatTransitionsTsv(
  transitions: ElectronicTransition[],
  decimalSep: DecimalSeparator,
  locale: Locale = 'en'
): string {
  const header = [
    '#',
    translate(locale, 'exp.uvColTrans'),
    translate(locale, 'exp.uvColRaw'),
    translate(locale, 'exp.uvColSpin'),
    translate(locale, 'exp.uvColE'),
    translate(locale, 'exp.uvColNuAscii'),
    translate(locale, 'exp.uvColLambda'),
    'f_osc',
    translate(locale, 'exp.uvColD2Ascii'),
    'DX',
    'DY',
    'DZ',
    translate(locale, 'exp.uvColContrib'),
  ].join('\t');

  const rows = transitions.map((t) => {
    const [dx, dy, dz] = t.dipoleComponents ?? [0, 0, 0];
    return [
      String(t.index),
      t.label,
      t.rawTransition,
      localizeSpinLabel(t.multiplicity, locale),
      fmtNum(t.energyEv, 4, decimalSep),
      fmtNum(t.energyCm1, 1, decimalSep),
      fmtNum(t.wavelengthNm, 2, decimalSep),
      fmtNum(t.fOsc, 6, decimalSep),
      fmtNum(t.dSquared, 5, decimalSep),
      fmtNum(dx, 5, decimalSep),
      fmtNum(dy, 5, decimalSep),
      fmtNum(dz, 5, decimalSep),
      formatContributionsSummary(t, { maxItems: 4, includeRaw: true }),
    ].join('\t');
  });

  return [header, ...rows].join('\r\n');
}

/**
 * Formats TD-DFT electronic transitions as CSV with UTF-8 BOM for Windows Excel.
 */
export function formatTransitionsCsvBlob(
  transitions: ElectronicTransition[],
  decimalSep: DecimalSeparator,
  locale: Locale = 'en'
): Blob {
  const delim = decimalSep === ',' ? ';' : ',';
  const header = [
    '#',
    translate(locale, 'exp.uvColTrans'),
    translate(locale, 'exp.uvColRaw'),
    translate(locale, 'exp.uvColSpin'),
    translate(locale, 'exp.uvColE'),
    translate(locale, 'exp.uvColNuAscii'),
    translate(locale, 'exp.uvColLambdaAscii'),
    'f_osc',
    translate(locale, 'exp.uvColD2Ascii'),
    'DX',
    'DY',
    'DZ',
    translate(locale, 'exp.uvColContrib'),
  ]
    .map((h) => escapeCsvField(h, delim))
    .join(delim);

  const rows = transitions.map((t) => {
    const [dx, dy, dz] = t.dipoleComponents ?? [0, 0, 0];
    return [
      String(t.index),
      t.label,
      t.rawTransition,
      localizeSpinLabel(t.multiplicity, locale),
      fmtNum(t.energyEv, 4, decimalSep),
      fmtNum(t.energyCm1, 1, decimalSep),
      fmtNum(t.wavelengthNm, 2, decimalSep),
      fmtNum(t.fOsc, 6, decimalSep),
      fmtNum(t.dSquared, 5, decimalSep),
      fmtNum(dx, 5, decimalSep),
      fmtNum(dy, 5, decimalSep),
      fmtNum(dz, 5, decimalSep),
      formatContributionsSummary(t, { maxItems: 4, includeRaw: true }),
    ]
      .map((cell) => escapeCsvField(cell, delim))
      .join(delim);
  });

  const content = '\uFEFF' + [header, ...rows].join('\r\n') + '\r\n';
  return new Blob([content], { type: 'text/csv;charset=utf-8' });
}

/**
 * Generates a strict ECMA-376 OOXML Excel workbook (.xlsx) with TD-DFT electronic transitions.
 */
export async function generateTransitionsXlsxBlob(
  transitions: ElectronicTransition[],
  moleculeName: string,
  methodLabel?: string,
  locale: Locale = 'en'
): Promise<Blob> {
  const brightest = transitions.reduce<ElectronicTransition | null>(
    (best, cur) => (!best || cur.fOsc > best.fOsc ? cur : best),
    null
  );

  const rows: XlsxCellInput[][] = [
    [{ kind: 'text', value: translate(locale, 'exp.uvTitle', { name: moleculeName }), style: 1 }],
  ];
  if (methodLabel) {
    rows.push([{ kind: 'text', value: translate(locale, 'exp.freqMethod', { method: methodLabel }), style: 0 }]);
  }
  rows.push([
    {
      kind: 'text',
      value:
        brightest && Number.isFinite(brightest.fOsc) && brightest.fOsc > 0
          ? translate(locale, 'exp.uvSummaryBright', {
              count: transitions.length,
              label: brightest.label,
              nm: brightest.wavelengthNm.toFixed(1),
              ev: brightest.energyEv.toFixed(2),
              f: brightest.fOsc.toFixed(4),
            })
          : translate(locale, 'exp.uvSummaryCount', { count: transitions.length }),
      style: 0,
    },
  ]);
  rows.push([]); // blank separator row
  rows.push(
    [
      '#',
      translate(locale, 'exp.uvColTrans'),
      translate(locale, 'exp.uvColRaw'),
      translate(locale, 'exp.uvColSpin'),
      translate(locale, 'exp.uvColE'),
      translate(locale, 'exp.uvColNu'),
      translate(locale, 'exp.uvColLambda'),
      'f_osc',
      translate(locale, 'exp.uvColD2'),
      'DX',
      'DY',
      'DZ',
      translate(locale, 'exp.uvColContrib'),
    ].map((h) => ({ kind: 'text' as const, value: h, style: 2 }))
  );

  for (const t of transitions) {
    const [dx, dy, dz] = t.dipoleComponents ?? [0, 0, 0];
    const st = Number.isFinite(t.fOsc) && t.fOsc >= 0.05 ? 3 : 0;
    const contrib = formatContributionsSummary(t, { maxItems: 5, includeRaw: true });
    rows.push([
      { kind: 'num', value: t.index, decimals: 0, style: st },
      { kind: 'text', value: t.label, style: st },
      { kind: 'text', value: t.rawTransition, style: st },
      { kind: 'text', value: localizeSpinLabel(t.multiplicity, locale), style: st },
      { kind: 'num', value: t.energyEv, decimals: 4, style: st },
      { kind: 'num', value: t.energyCm1, decimals: 1, style: st },
      { kind: 'num', value: t.wavelengthNm, decimals: 2, style: st },
      { kind: 'num', value: t.fOsc, decimals: 6, style: st },
      { kind: 'num', value: t.dSquared, decimals: 5, style: st },
      { kind: 'num', value: dx, decimals: 5, style: st },
      { kind: 'num', value: dy, decimals: 5, style: st },
      { kind: 'num', value: dz, decimals: 5, style: st },
      { kind: 'text', value: contrib, style: st },
    ]);
  }

  return buildSimpleXlsxBlob({
    sheetName: translate(locale, 'exp.uvSheet'),
    colWidths: [6, 12, 18, 12, 11, 12, 11, 12, 12, 10, 10, 10, 44],
    rows,
    highlightFontHex: '#1E3A8A',
    highlightFillHex: '#EFF6FF',
  });
}
