import JSZip from 'jszip';
import {
  Atom,
  Bond,
  DecimalSeparator,
  ElectronicTransition,
  OptimizationStep,
  VibrationalMode,
} from '../types/quantum';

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

/**
 * Formats a single optimization step as standard XYZ text.
 */
export function formatXyzStep(
  atoms: Atom[],
  title: string,
  stepNumber?: number,
  energyEh?: number | null
): string {
  const commentParts = [title];
  if (stepNumber !== undefined) commentParts.push(`Step ${stepNumber}`);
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
export function formatMultiXyz(steps: OptimizationStep[], title: string): string {
  return steps
    .map((s) => formatXyzStep(s.atoms, title, s.step, s.energyEh))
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
  charge = 0
): string {
  const safeTitle = title.replace(/[\r\n]+/g, ' ').slice(0, 76);
  const now = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const stamp = `${pad2(now.getMonth() + 1)}${pad2(now.getDate())}${String(now.getFullYear()).slice(-2)}${pad2(now.getHours())}${pad2(now.getMinutes())}`;
  const programLine = `  OrcaView${stamp}3D`;
  const comment = [
    stepNumber !== undefined ? `Step ${stepNumber}` : null,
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
    // Note: overall molecular charge header comment (per-atom formal charges unknown from .out)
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

function modeStatusLabel(m: VibrationalMode): string {
  if (m.freqCm1 < -50) return 'Мнимая (< -50)';
  if (m.isImaginary) return 'Мнимая (шум)';
  if (m.isZeroMode) return 'T/R (нулевая)';
  return 'Нормальная';
}

/**
 * Formats vibrational frequencies as TSV (Tab-Separated Values) for direct paste into Excel.
 */
export function formatFrequenciesTsv(
  modes: VibrationalMode[],
  decimalSep: DecimalSeparator
): string {
  const header = [
    'Мода',
    'Частота (см^-1)',
    'Int (км/моль)',
    'eps (л/(моль*см))',
    'T^2 (a.u.)',
    'Статус',
  ].join('\t');

  const rows = modes.map((m) =>
    [
      String(m.mode),
      fmtNum(m.freqCm1, 2, decimalSep),
      fmtNum(m.intensityKmMol, 2, decimalSep),
      fmtNum(m.eps, 4, decimalSep),
      fmtNum(m.tSquared, 6, decimalSep),
      modeStatusLabel(m),
    ].join('\t')
  );
  return [header, ...rows].join('\r\n');
}

/**
 * Formats vibrational frequencies as CSV with UTF-8 BOM so Windows Excel reads Cyrillic cleanly.
 * Uses `;` delimiter when decimal separator is `,`, and `,` when decimal separator is `.`.
 */
export function formatFrequenciesCsvBlob(
  modes: VibrationalMode[],
  decimalSep: DecimalSeparator
): Blob {
  const delim = decimalSep === ',' ? ';' : ',';
  const header = [
    'Мода',
    'Частота (cm^-1)',
    'Int (km/mol)',
    'eps (L/(mol*cm))',
    'T^2 (a.u.)',
    'Статус',
  ].join(delim);

  const rows = modes.map((m) =>
    [
      String(m.mode),
      fmtNum(m.freqCm1, 2, decimalSep),
      fmtNum(m.intensityKmMol, 2, decimalSep),
      fmtNum(m.eps, 4, decimalSep),
      fmtNum(m.tSquared, 6, decimalSep),
      modeStatusLabel(m),
    ].join(delim)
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

function escapeXml(s: string): string {
  return stripIllegalXmlChars(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function formatXlsxNumeric(value: number, decimals: number): string | null {
  if (!Number.isFinite(value)) return null;
  const rounded = Number(value.toFixed(decimals));
  if (!Number.isFinite(rounded)) return null;
  if (rounded === 0) return '0';
  if (decimals <= 0) return String(Math.round(rounded));
  return rounded.toFixed(decimals).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
}

type XlsxCellInput =
  | { kind: 'text'; value: string; style?: number }
  | { kind: 'num'; value: number; decimals?: number; style?: number }
  | { kind: 'empty'; style?: number };

/**
 * Builds a strict ECMA-376 OOXML Excel workbook (.xlsx) using JSZip with a proper
 * sharedStrings.xml table, dimension/sheetViews elements, and finite-number guards
 * so Microsoft Excel opens the file cleanly without recovery warnings.
 */
async function buildSimpleXlsxBlob(options: {
  sheetName: string;
  colWidths: number[];
  rows: XlsxCellInput[][];
  highlightFontRgb: string;
  highlightFillRgb: string;
}): Promise<Blob> {
  const { sheetName, colWidths, rows, highlightFontRgb, highlightFillRgb } = options;
  const zip = new JSZip();

  const safeSheetName = stripIllegalXmlChars(sheetName)
    .replace(/[:\\/?*[\]]+/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet1';

  // Deduplicated shared strings table (t="s")
  const sharedStrings: string[] = [];
  const sharedMap = new Map<string, number>();
  let totalStringRefs = 0;

  const internString = (raw: string): number => {
    const cleaned = stripIllegalXmlChars(String(raw ?? '')).slice(0, 32767);
    totalStringRefs++;
    const existing = sharedMap.get(cleaned);
    if (existing !== undefined) return existing;
    const idx = sharedStrings.length;
    sharedStrings.push(cleaned);
    sharedMap.set(cleaned, idx);
    return idx;
  };

  const rowsXml: string[] = [];
  let maxColIdx = Math.max(0, colWidths.length - 1);

  for (let r = 0; r < rows.length; r++) {
    const rowCells = rows[r];
    if (!rowCells || rowCells.length === 0) continue;
    const rNum = r + 1;
    const cellParts: string[] = [];

    for (let c = 0; c < rowCells.length; c++) {
      const cell = rowCells[c];
      if (c > maxColIdx) maxColIdx = c;
      const ref = `${colLetter(c)}${rNum}`;
      const st = cell.style ?? 0;

      if (cell.kind === 'text') {
        const sIdx = internString(cell.value);
        cellParts.push(`<c r="${ref}" s="${st}" t="s"><v>${sIdx}</v></c>`);
      } else if (cell.kind === 'num') {
        const formatted = formatXlsxNumeric(cell.value, cell.decimals ?? 4);
        if (formatted !== null) {
          cellParts.push(`<c r="${ref}" s="${st}" t="n"><v>${formatted}</v></c>`);
        } else if (st !== 0) {
          cellParts.push(`<c r="${ref}" s="${st}"/>`);
        }
      } else if (st !== 0) {
        cellParts.push(`<c r="${ref}" s="${st}"/>`);
      }
    }

    if (cellParts.length > 0) {
      rowsXml.push(`<row r="${rNum}">${cellParts.join('')}</row>`);
    }
  }

  const maxRowNum = Math.max(1, rows.length);
  const dimensionRef = `A1:${colLetter(maxColIdx)}${maxRowNum}`;

  const colsXml = colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join('\n    ');

  const sheetXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="${dimensionRef}"/>` +
    `<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowsXml.join('')}</sheetData>` +
    `</worksheet>`;

  const siXml = sharedStrings
    .map((str) => {
      const needsPreserve = /^\s|\s$|\n|\r|\t/.test(str);
      const spaceAttr = needsPreserve ? ' xml:space="preserve"' : '';
      return `<si><t${spaceAttr}>${escapeXml(str)}</t></si>`;
    })
    .join('');

  const sharedStringsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalStringRefs}" uniqueCount="${sharedStrings.length}">` +
    siXml +
    `</sst>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="4">` +
    `<font><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>` +
    `<font><b/><sz val="12"/><name val="Calibri"/><color rgb="FF0F172A"/></font>` +
    `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>` +
    `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="${highlightFontRgb}"/></font>` +
    `</fonts>` +
    `<fills count="4">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="${highlightFillRgb}"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="2">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border><left/><right/><top/><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="4">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
    `<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>` +
    `<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`;

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.styles+xml"/>` +
      `<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>` +
      `</Types>`
  );

  zip.folder('_rels')!.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`
  );

  const xl = zip.folder('xl')!;
  xl.file(
    'workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets><sheet name="${escapeXml(safeSheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
      `</workbook>`
  );
  xl.folder('_rels')!.file(
    'workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>` +
      `</Relationships>`
  );
  xl.file('styles.xml', stylesXml);
  xl.file('sharedStrings.xml', sharedStringsXml);
  xl.folder('worksheets')!.file('sheet1.xml', sheetXml);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    compression: 'DEFLATE',
  });
}

/**
 * Generates a standards-compliant binary OOXML Excel workbook (.xlsx) using JSZip.
 */
export async function generateFrequenciesXlsxBlob(
  modes: VibrationalMode[],
  moleculeName: string,
  methodLabel?: string
): Promise<Blob> {
  const severeImag = modes.filter((m) => m.freqCm1 < -50);
  const minorImag = modes.filter((m) => m.isImaginary && m.freqCm1 >= -50);

  const rows: XlsxCellInput[][] = [
    [{ kind: 'text', value: `OrcaView — Колебательные частоты: ${moleculeName}`, style: 1 }],
  ];
  if (methodLabel) {
    rows.push([{ kind: 'text', value: `Метод: ${methodLabel}`, style: 0 }]);
  }
  rows.push([
    {
      kind: 'text',
      value:
        severeImag.length > 0
          ? `ВНИМАНИЕ: обнаружено мнимых частот (< -50 см⁻¹): ${severeImag.length} (${severeImag.map((m) => m.freqCm1.toFixed(1)).join(', ')} см⁻¹)`
          : minorImag.length > 0
          ? `Значимых мнимых частот (< -50 см⁻¹) нет; мелких отрицательных: ${minorImag.length}`
          : 'Мнимых частот не обнаружено (минимум ППЭ)',
      style: severeImag.length > 0 ? 3 : 0,
    },
  ]);
  rows.push([]); // blank separator row
  rows.push(
    ['Мода', 'Частота (см⁻¹)', 'Int (км/моль)', 'ε (л/(моль·см))', 'T² (a.u.)', 'Статус'].map(
      (h) => ({ kind: 'text' as const, value: h, style: 2 })
    )
  );

  for (const m of modes) {
    const st = m.freqCm1 < -50 ? 3 : 0;
    rows.push([
      { kind: 'num', value: m.mode, decimals: 0, style: st },
      { kind: 'num', value: m.freqCm1, decimals: 2, style: st },
      { kind: 'num', value: m.intensityKmMol, decimals: 2, style: st },
      { kind: 'num', value: m.eps, decimals: 4, style: st },
      { kind: 'num', value: m.tSquared, decimals: 6, style: st },
      { kind: 'text', value: modeStatusLabel(m), style: st },
    ]);
  }

  return buildSimpleXlsxBlob({
    sheetName: 'Frequencies',
    colWidths: [9, 17, 16, 18, 14, 18],
    rows,
    highlightFontRgb: 'FF991B1B',
    highlightFillRgb: 'FFFEF2F2',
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
  decimalSep: DecimalSeparator
): string {
  const header = [
    '#',
    'Переход',
    'ORCA метка',
    'Спин',
    'E (эВ)',
    'ν̃ (см^-1)',
    'λ (нм)',
    'f_osc',
    'D^2 (a.u.^2)',
    'DX',
    'DY',
    'DZ',
    'Главные орбитальные вклады',
  ].join('\t');

  const rows = transitions.map((t) => {
    const [dx, dy, dz] = t.dipoleComponents ?? [0, 0, 0];
    return [
      String(t.index),
      t.label,
      t.rawTransition,
      t.spinLabel,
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
  decimalSep: DecimalSeparator
): Blob {
  const delim = decimalSep === ',' ? ';' : ',';
  const header = [
    '#',
    'Переход',
    'ORCA метка',
    'Спин',
    'E (eV)',
    'v (cm^-1)',
    'lambda (nm)',
    'f_osc',
    'D^2 (a.u.^2)',
    'DX',
    'DY',
    'DZ',
    'Главные орбитальные вклады',
  ]
    .map((h) => escapeCsvField(h, delim))
    .join(delim);

  const rows = transitions.map((t) => {
    const [dx, dy, dz] = t.dipoleComponents ?? [0, 0, 0];
    return [
      String(t.index),
      t.label,
      t.rawTransition,
      t.spinLabel,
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
  methodLabel?: string
): Promise<Blob> {
  const brightest = transitions.reduce<ElectronicTransition | null>(
    (best, cur) => (!best || cur.fOsc > best.fOsc ? cur : best),
    null
  );

  const rows: XlsxCellInput[][] = [
    [{ kind: 'text', value: `OrcaView — UV-Vis переходы (TD-DFT): ${moleculeName}`, style: 1 }],
  ];
  if (methodLabel) {
    rows.push([{ kind: 'text', value: `Метод: ${methodLabel}`, style: 0 }]);
  }
  rows.push([
    {
      kind: 'text',
      value:
        brightest && Number.isFinite(brightest.fOsc) && brightest.fOsc > 0
          ? `Переходов: ${transitions.length} | Максимум поглощения: ${brightest.label} (${brightest.wavelengthNm.toFixed(1)} нм, ${brightest.energyEv.toFixed(2)} эВ, f = ${brightest.fOsc.toFixed(4)})`
          : `Переходов: ${transitions.length}`,
      style: 0,
    },
  ]);
  rows.push([]); // blank separator row
  rows.push(
    [
      '#',
      'Переход',
      'ORCA метка',
      'Спин',
      'E (эВ)',
      'ν (см⁻¹)',
      'λ (нм)',
      'f_osc',
      'D² (a.u.²)',
      'DX',
      'DY',
      'DZ',
      'Главные орбитальные вклады',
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
      { kind: 'text', value: t.spinLabel, style: st },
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
    sheetName: 'UV-Vis Transitions',
    colWidths: [6, 11, 18, 11, 11, 12, 11, 12, 12, 10, 10, 10, 44],
    rows,
    highlightFontRgb: 'FF1E3A8A',
    highlightFillRgb: 'FFEFF6FF',
  });
}
