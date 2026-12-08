import JSZip from 'jszip';
import {
  Atom,
  Bond,
  DecimalSeparator,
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

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colLetter(idx: number): string {
  return String.fromCharCode(65 + idx);
}

/**
 * Generates a standards-compliant binary OOXML Excel workbook (.xlsx) using JSZip.
 * Stores true numeric cells (locale-independent in Excel, LibreOffice, Google Sheets)
 * with styled header row, column widths, and an imaginary-mode summary header.
 */
export async function generateFrequenciesXlsxBlob(
  modes: VibrationalMode[],
  moleculeName: string,
  methodLabel?: string
): Promise<Blob> {
  const zip = new JSZip();

  const severeImag = modes.filter((m) => m.freqCm1 < -50);
  const minorImag = modes.filter((m) => m.isImaginary && m.freqCm1 >= -50);

  const rowsXml: string[] = [];
  let rIdx = 1;

  const addTextRow = (cells: string[], styleIdx = 0) => {
    const xml = cells
      .map(
        (val, c) =>
          `<c r="${colLetter(c)}${rIdx}" t="inlineStr" s="${styleIdx}"><is><t>${escapeXml(val)}</t></is></c>`
      )
      .join('');
    rowsXml.push(`<row r="${rIdx}">${xml}</row>`);
    rIdx++;
  };

  addTextRow([`OrcaView — Колебательные частоты: ${moleculeName}`], 1);
  if (methodLabel) {
    addTextRow([`Метод: ${methodLabel}`], 0);
  }
  addTextRow(
    [
      severeImag.length > 0
        ? `ВНИМАНИЕ: обнаружено мнимых частот (< -50 см⁻¹): ${severeImag.length} (${severeImag.map((m) => m.freqCm1.toFixed(1)).join(', ')} см⁻¹)`
        : minorImag.length > 0
        ? `Значимых мнимых частот (< -50 см⁻¹) нет; мелких отрицательных: ${minorImag.length}`
        : 'Мнимых частот не обнаружено (минимум ППЭ)',
    ],
    severeImag.length > 0 ? 3 : 0
  );
  rIdx++; // blank row

  // Table header
  addTextRow(
    ['Мода', 'Частота (см⁻¹)', 'Int (км/моль)', 'ε (л/(моль·см))', 'T² (a.u.)', 'Статус'],
    2
  );

  // Numeric data rows
  for (const m of modes) {
    const st = m.freqCm1 < -50 ? 3 : 0;
    rowsXml.push(
      `<row r="${rIdx}">` +
        `<c r="A${rIdx}" s="${st}"><v>${m.mode}</v></c>` +
        `<c r="B${rIdx}" s="${st}"><v>${m.freqCm1.toFixed(2)}</v></c>` +
        `<c r="C${rIdx}" s="${st}"><v>${m.intensityKmMol.toFixed(2)}</v></c>` +
        `<c r="D${rIdx}" s="${st}"><v>${m.eps.toFixed(4)}</v></c>` +
        `<c r="E${rIdx}" s="${st}"><v>${m.tSquared.toFixed(6)}</v></c>` +
        `<c r="F${rIdx}" t="inlineStr" s="${st}"><is><t>${escapeXml(modeStatusLabel(m))}</t></is></c>` +
        `</row>`
    );
    rIdx++;
  }

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="9" customWidth="1"/>
    <col min="2" max="2" width="17" customWidth="1"/>
    <col min="3" max="3" width="16" customWidth="1"/>
    <col min="4" max="4" width="18" customWidth="1"/>
    <col min="5" max="5" width="14" customWidth="1"/>
    <col min="6" max="6" width="18" customWidth="1"/>
  </cols>
  <sheetData>
    ${rowsXml.join('\n    ')}
  </sheetData>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="12"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF991B1B"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF2F2"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.styles+xml"/>
</Types>`
  );

  zip.folder('_rels')!.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  const xl = zip.folder('xl')!;
  xl.file(
    'workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Frequencies" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`
  );
  xl.folder('_rels')!.file(
    'workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );
  xl.file('styles.xml', stylesXml);
  xl.folder('worksheets')!.file('sheet1.xml', sheetXml);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    compression: 'DEFLATE',
  });
}
