import type { Atom, AtomicPopulations, Locale } from '../types/quantum';
import { translate } from '../i18n';

export type PopulationExportKind = 'charges' | 'spins';

export interface PopulationXlsxOptions {
  kind: PopulationExportKind;
  atoms: Atom[];
  populations: AtomicPopulations;
  moleculeName: string;
  solvent?: string;
  locale: Locale;
  /** Numbered PNG snapshot of the molecule in the current viewport orientation */
  imagePngBase64?: string;
  imageWidth?: number;
  imageHeight?: number;
}

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[\\/*?:[\]]+/g, ' ').trim();
  return (cleaned || 'Data').slice(0, 31);
}

function colIndexToLetter(col1Based: number): string {
  let n = col1Based;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Generates a strict ECMA-376 OOXML Excel workbook (.xlsx) via ExcelJS
 * containing 1-based numbered Mulliken/Loewdin atomic charges or spin
 * populations, a merged phase/solvent header, sum row, and an embedded
 * framed PNG snapshot of the molecule in its current screen orientation.
 */
export async function buildPopulationXlsxBlob(
  opts: PopulationXlsxOptions
): Promise<Blob> {
  const excelMod = await import('exceljs');
  const ExcelNS = (excelMod.default ?? excelMod) as typeof excelMod;
  const wb = new ExcelNS.Workbook();
  wb.creator = 'OrcaView';
  wb.created = new Date();

  const sheetTitle = sanitizeSheetName(
    translate(
      opts.locale,
      opts.kind === 'charges' ? 'pop.sheetCharges' : 'pop.sheetSpins'
    )
  );
  const ws = wb.addWorksheet(sheetTitle, {
    views: [{ showGridLines: true }],
  });

  const hasMulliken =
    Array.isArray(opts.populations.mulliken) &&
    opts.populations.mulliken.length === opts.atoms.length;
  const hasLoewdin =
    Array.isArray(opts.populations.loewdin) &&
    opts.populations.loewdin.length === opts.atoms.length;

  const schemes: Array<{ key: 'mulliken' | 'loewdin'; label: string; values: number[] }> = [];
  if (hasMulliken && opts.populations.mulliken) {
    schemes.push({ key: 'mulliken', label: 'Mulliken', values: opts.populations.mulliken });
  }
  if (hasLoewdin && opts.populations.loewdin) {
    schemes.push({ key: 'loewdin', label: 'Loewdin', values: opts.populations.loewdin });
  }
  if (schemes.length === 0) {
    throw new Error('No Mulliken or Loewdin population data available');
  }

  // Column widths: A is a narrow visual margin matching the reference layout
  ws.getColumn(1).width = 3;
  ws.getColumn(2).width = 7; // №
  ws.getColumn(3).width = 8; // Atom
  for (let s = 0; s < schemes.length; s++) {
    ws.getColumn(4 + s).width = 14.5;
  }
  const lastDataCol = 3 + schemes.length;
  ws.getColumn(lastDataCol + 1).width = 4; // spacer before image

  ws.getRow(1).height = 12;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 20;

  const thinBorder = { style: 'thin' as const, color: { argb: 'FFCBD5E1' } };
  const headerBottomBorder = { style: 'medium' as const, color: { argb: 'FF64748B' } };
  const sumTopBorder = { style: 'thin' as const, color: { argb: 'FF475569' } };
  const fontFamily = 'Calibri';

  const phaseLabel =
    opts.solvent && opts.solvent.trim().length > 0
      ? opts.solvent.trim()
      : translate(opts.locale, 'pop.gasPhase');

  // Header row 2 & 3
  const numCell = ws.getCell(2, 2);
  numCell.value = translate(opts.locale, 'pop.colIndex');
  numCell.font = { name: fontFamily, size: 11, bold: true, color: { argb: 'FF0F172A' } };
  numCell.alignment = { horizontal: 'center', vertical: 'middle' };
  numCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  ws.mergeCells(2, 2, 3, 2);

  const atomCell = ws.getCell(2, 3);
  atomCell.value = translate(opts.locale, 'pop.colAtom');
  atomCell.font = { name: fontFamily, size: 11, bold: true, color: { argb: 'FF0F172A' } };
  atomCell.alignment = { horizontal: 'center', vertical: 'middle' };
  atomCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  ws.mergeCells(2, 3, 3, 3);

  const phaseCell = ws.getCell(2, 4);
  phaseCell.value = phaseLabel;
  phaseCell.font = { name: fontFamily, size: 11, bold: true, color: { argb: 'FF0F172A' } };
  phaseCell.alignment = { horizontal: 'center', vertical: 'middle' };
  phaseCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  if (schemes.length > 1) {
    ws.mergeCells(2, 4, 2, lastDataCol);
  }

  for (let c = 2; c <= lastDataCol; c++) {
    ws.getCell(2, c).border = {
      top: thinBorder,
      left: thinBorder,
      right: thinBorder,
      bottom: c >= 4 ? thinBorder : headerBottomBorder,
    };
  }
  ws.getCell(3, 2).border = {
    left: thinBorder,
    right: thinBorder,
    bottom: headerBottomBorder,
  };
  ws.getCell(3, 3).border = {
    left: thinBorder,
    right: thinBorder,
    bottom: headerBottomBorder,
  };

  for (let s = 0; s < schemes.length; s++) {
    const c = ws.getCell(3, 4 + s);
    c.value = schemes[s].label;
    c.font = { name: fontFamily, size: 11, bold: true, color: { argb: 'FF0F172A' } };
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    c.border = {
      top: thinBorder,
      left: thinBorder,
      right: thinBorder,
      bottom: headerBottomBorder,
    };
  }

  // Data rows (1-based atom numbering)
  const startRow = 4;
  for (let i = 0; i < opts.atoms.length; i++) {
    const r = startRow + i;
    const row = ws.getRow(r);
    row.height = 19;

    const cIdx = ws.getCell(r, 2);
    cIdx.value = i + 1;
    cIdx.numFmt = '0';
    cIdx.font = { name: fontFamily, size: 11, color: { argb: 'FF0F172A' } };
    cIdx.alignment = { horizontal: 'right', vertical: 'middle' };
    cIdx.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

    const cSym = ws.getCell(r, 3);
    cSym.value = opts.atoms[i].symbol;
    cSym.font = { name: fontFamily, size: 11, color: { argb: 'FF334155' } };
    cSym.alignment = { horizontal: 'center', vertical: 'middle' };
    cSym.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

    for (let s = 0; s < schemes.length; s++) {
      const val = schemes[s].values[i];
      const cell = ws.getCell(r, 4 + s);
      cell.value = Number.isFinite(val) ? Number(val.toFixed(6)) : 0;
      cell.numFmt = '0.000000';
      cell.font = { name: fontFamily, size: 11, color: { argb: 'FF0F172A' } };
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
      cell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
    }
  }

  // Sum row
  const endRow = startRow + opts.atoms.length - 1;
  const sumRowIdx = endRow + 1;
  ws.getRow(sumRowIdx).height = 20;

  const sumLabelCell = ws.getCell(sumRowIdx, 2);
  sumLabelCell.value = 'Σ';
  sumLabelCell.font = { name: fontFamily, size: 11, bold: true, color: { argb: 'FF0F172A' } };
  sumLabelCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sumLabelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
  sumLabelCell.border = { top: sumTopBorder, bottom: sumTopBorder, left: thinBorder, right: thinBorder };

  const sumBlankCell = ws.getCell(sumRowIdx, 3);
  sumBlankCell.value = translate(opts.locale, 'pop.sum');
  sumBlankCell.font = { name: fontFamily, size: 10, bold: true, color: { argb: 'FF475569' } };
  sumBlankCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sumBlankCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
  sumBlankCell.border = { top: sumTopBorder, bottom: sumTopBorder, left: thinBorder, right: thinBorder };

  for (let s = 0; s < schemes.length; s++) {
    const colNum = 4 + s;
    const colLetter = colIndexToLetter(colNum);
    const total = schemes[s].values.reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0);
    const c = ws.getCell(sumRowIdx, colNum);
    c.value = {
      formula: `SUM(${colLetter}${startRow}:${colLetter}${endRow})`,
      result: Number(total.toFixed(6)),
    };
    c.numFmt = '0.000000';
    c.font = { name: fontFamily, size: 11, bold: true, color: { argb: 'FF0F172A' } };
    c.alignment = { horizontal: 'right', vertical: 'middle' };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    c.border = { top: sumTopBorder, bottom: sumTopBorder, left: thinBorder, right: thinBorder };
  }

  // Embed numbered molecule PNG to the right of the table with preserved aspect ratio
  if (opts.imagePngBase64) {
    const cleanBase64 = opts.imagePngBase64.replace(/^data:image\/png;base64,/, '');
    const imageId = wb.addImage({
      base64: cleanBase64,
      extension: 'png',
    });

    const natW = Math.max(1, opts.imageWidth ?? 800);
    const natH = Math.max(1, opts.imageHeight ?? 600);
    const maxW = 620;
    const maxH = 540;
    const scale = Math.min(maxW / natW, maxH / natH, 1);
    const displayW = Math.round(natW * scale);
    const displayH = Math.round(natH * scale);

    // 0-based col/row in ExcelJS anchor: place cleanly 1 spacer column after lastDataCol, aligned with row 2
    ws.addImage(imageId, {
      tl: { col: lastDataCol + 1, row: 1 },
      ext: { width: displayW, height: displayH },
    });
  }

  const outBuf = await wb.xlsx.writeBuffer();
  return new Blob([outBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
