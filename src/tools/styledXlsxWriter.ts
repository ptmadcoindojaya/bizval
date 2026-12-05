import { strToU8, zipSync } from 'fflate';

export interface XlsxCellStyle {
  fontName?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  /** 6-char hex RGB without '#', e.g. '000000' */
  fontColor?: string;
  /** 6-char hex RGB without '#', e.g. 'FEE2E2', 'DCFCE7', 'F1F5F9' */
  fillColor?: string;
  border?: 'all' | 'topBottom' | 'none';
  horizontal?: 'left' | 'center' | 'right';
  vertical?: 'top' | 'center' | 'bottom';
  wrapText?: boolean;
  numFmt?: string;
}

export interface XlsxCellSpec {
  value: string | number | null | undefined;
  style?: XlsxCellStyle;
}

export type XlsxCellInput = XlsxCellSpec | string | number | null | undefined;

export interface XlsxMergeSpec {
  s: { r: number; c: number };
  e: { r: number; c: number };
}

export interface XlsxColWidthRule {
  min?: number;
  max?: number;
  fixed?: number;
}

export interface XlsxSheetSpec {
  name: string;
  rows: Array<Array<XlsxCellInput>>;
  merges?: XlsxMergeSpec[];
  colWidths?: Array<number | XlsxColWidthRule>;
  rowHeights?: Record<number, number>;
  orientation?: 'portrait' | 'landscape';
  defaultFontSize?: number;
}

const BUILTIN_NUM_FMTS: Record<string, number> = {
  General: 0,
  '0': 1,
  '0.00': 2,
  '#,##0': 3,
  '#,##0.00': 4,
  '0%': 9,
  '0.00%': 10,
  '@': 49,
};

function escapeXml(raw: string): string {
  // Strip illegal XML 1.0 control chars while preserving \t, \n, \r
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSheetName(name: string, usedNames: Set<string>): string {
  const cleaned = (name || 'Sheet')
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet';

  let candidate = cleaned;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const tag = `_${suffix}`;
    candidate = `${cleaned.slice(0, 31 - tag.length)}${tag}`;
    suffix += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function colIndexToLetter(colIdx: number): string {
  let n = colIdx + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function normalizeCell(input: XlsxCellInput): XlsxCellSpec {
  if (input !== null && typeof input === 'object' && 'value' in input) {
    return input;
  }
  return { value: input ?? null };
}

function formatValueForWidth(
  value: string | number | null | undefined,
  numFmt?: string
): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    if (numFmt === '0.00%') {
      return `${(value * 100).toFixed(2).replace('.', ',')}%`;
    }
    if (numFmt === '0%') {
      return `${Math.round(value * 100)}%`;
    }
    if (numFmt === '#,##0' || numFmt === '0') {
      return new Intl.NumberFormat('id-ID').format(Math.round(value));
    }
    return String(value);
  }
  return String(value);
}

class StyleRegistry {
  private fonts: string[] = [];
  private fontMap = new Map<string, number>();

  private fills: string[] = [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
  ];
  private fillMap = new Map<string, number>();

  private borders: string[] = [
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
    '<border>' +
      '<left style="thin"><color rgb="FF000000"/></left>' +
      '<right style="thin"><color rgb="FF000000"/></right>' +
      '<top style="thin"><color rgb="FF000000"/></top>' +
      '<bottom style="thin"><color rgb="FF000000"/></bottom>' +
      '<diagonal/>' +
      '</border>',
    '<border>' +
      '<left/>' +
      '<right/>' +
      '<top style="thin"><color rgb="FF000000"/></top>' +
      '<bottom style="thin"><color rgb="FF000000"/></bottom>' +
      '<diagonal/>' +
      '</border>',
  ];

  private customNumFmts: Array<{ id: number; code: string }> = [];
  private customNumFmtMap = new Map<string, number>();

  private xfs: string[] = [];
  private xfMap = new Map<string, number>();

  constructor() {
    this.registerXf({});
  }

  private registerFont(style: XlsxCellStyle): number {
    const name = style.fontName ?? 'Arial';
    const size = style.fontSize ?? 10;
    const bold = Boolean(style.bold);
    const italic = Boolean(style.italic);
    const color = (style.fontColor ?? '000000').replace('#', '').toUpperCase();
    const key = `${name}|${size}|${bold ? 1 : 0}|${italic ? 1 : 0}|${color}`;
    const existing = this.fontMap.get(key);
    if (existing !== undefined) return existing;

    const xml =
      '<font>' +
      (bold ? '<b/>' : '') +
      (italic ? '<i/>' : '') +
      `<sz val="${size}"/>` +
      `<color rgb="FF${color}"/>` +
      `<name val="${escapeXml(name)}"/>` +
      '</font>';
    const idx = this.fonts.length;
    this.fonts.push(xml);
    this.fontMap.set(key, idx);
    return idx;
  }

  private registerFill(fillColor?: string): number {
    if (!fillColor) return 0;
    const hex = fillColor.replace('#', '').toUpperCase();
    const existing = this.fillMap.get(hex);
    if (existing !== undefined) return existing;

    const xml = `<fill><patternFill patternType="solid"><fgColor rgb="FF${hex}"/><bgColor indexed="64"/></patternFill></fill>`;
    const idx = this.fills.length;
    this.fills.push(xml);
    this.fillMap.set(hex, idx);
    return idx;
  }

  private registerBorder(border?: 'all' | 'topBottom' | 'none'): number {
    if (border === 'all') return 1;
    if (border === 'topBottom') return 2;
    return 0;
  }

  private registerNumFmt(numFmt?: string): number {
    if (!numFmt || numFmt === 'General') return 0;
    if (numFmt in BUILTIN_NUM_FMTS) return BUILTIN_NUM_FMTS[numFmt];
    const existing = this.customNumFmtMap.get(numFmt);
    if (existing !== undefined) return existing;

    const nextId = 164 + this.customNumFmts.length;
    this.customNumFmts.push({ id: nextId, code: numFmt });
    this.customNumFmtMap.set(numFmt, nextId);
    return nextId;
  }

  registerXf(style: XlsxCellStyle): number {
    const fontId = this.registerFont(style);
    const fillId = this.registerFill(style.fillColor);
    const borderId = this.registerBorder(style.border);
    const numFmtId = this.registerNumFmt(style.numFmt);
    const horizontal = style.horizontal ?? 'left';
    const vertical = style.vertical ?? 'center';
    const wrapText = style.wrapText !== false;

    const key = `${fontId}|${fillId}|${borderId}|${numFmtId}|${horizontal}|${vertical}|${wrapText ? 1 : 0}`;
    const existing = this.xfMap.get(key);
    if (existing !== undefined) return existing;

    const attrs = [
      `numFmtId="${numFmtId}"`,
      `fontId="${fontId}"`,
      `fillId="${fillId}"`,
      `borderId="${borderId}"`,
      'xfId="0"',
      'applyFont="1"',
      'applyAlignment="1"',
      ...(fillId > 0 ? ['applyFill="1"'] : []),
      ...(borderId > 0 ? ['applyBorder="1"'] : []),
      ...(numFmtId > 0 ? ['applyNumberFormat="1"'] : []),
    ].join(' ');

    const alignAttrs = [
      `horizontal="${horizontal}"`,
      `vertical="${vertical}"`,
      ...(wrapText ? ['wrapText="1"'] : []),
    ].join(' ');

    const xml = `<xf ${attrs}><alignment ${alignAttrs}/></xf>`;
    const idx = this.xfs.length;
    this.xfs.push(xml);
    this.xfMap.set(key, idx);
    return idx;
  }

  buildStylesXml(): string {
    const numFmtsXml =
      this.customNumFmts.length > 0
        ? `<numFmts count="${this.customNumFmts.length}">${this.customNumFmts
            .map((nf) => `<numFmt numFmtId="${nf.id}" formatCode="${escapeXml(nf.code)}"/>`)
            .join('')}</numFmts>`
        : '';

    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      numFmtsXml +
      `<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts>` +
      `<fills count="${this.fills.length}">${this.fills.join('')}</fills>` +
      `<borders count="${this.borders.length}">${this.borders.join('')}</borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>'
    );
  }
}

function buildWorksheetXml(sheet: XlsxSheetSpec, registry: StyleRegistry): string {
  const merges = sheet.merges ?? [];
  const defaultFontSize = sheet.defaultFontSize ?? 10;

  let maxCols = sheet.colWidths?.length ?? 0;
  for (const row of sheet.rows) {
    if (row.length > maxCols) maxCols = row.length;
  }
  for (const m of merges) {
    if (m.e.c + 1 > maxCols) maxCols = m.e.c + 1;
  }
  maxCols = Math.max(1, maxCols);

  const maxRows = Math.max(
    sheet.rows.length,
    ...merges.map((m) => m.e.r + 1),
    1
  );

  // Build dense grid for styling & merge propagation
  const grid: Array<Array<XlsxCellSpec | null>> = Array.from({ length: maxRows }, (_, r) => {
    const srcRow = sheet.rows[r] ?? [];
    return Array.from({ length: maxCols }, (_, c) => {
      if (c < srcRow.length && srcRow[c] !== undefined) {
        return normalizeCell(srcRow[c]);
      }
      return null;
    });
  });

  // Track horizontal/vertical merges for auto width & height calculations
  const mergeStartMap = new Map<string, XlsxMergeSpec>();
  const mergedNonOriginSet = new Set<string>();

  for (const m of merges) {
    mergeStartMap.set(`${m.s.r},${m.s.c}`, m);
    const origin = grid[m.s.r]?.[m.s.c];
    const originStyle = origin?.style ?? {};
    const inheritedStyle: XlsxCellStyle = {
      fontName: originStyle.fontName,
      fontSize: originStyle.fontSize ?? defaultFontSize,
      bold: originStyle.bold,
      italic: originStyle.italic,
      fontColor: originStyle.fontColor,
      fillColor: originStyle.fillColor,
      border: originStyle.border,
      horizontal: originStyle.horizontal,
      vertical: originStyle.vertical,
      wrapText: originStyle.wrapText,
    };

    for (let r = m.s.r; r <= m.e.r; r++) {
      for (let c = m.s.c; c <= m.e.c; c++) {
        if (r === m.s.r && c === m.s.c) continue;
        mergedNonOriginSet.add(`${r},${c}`);
        // Propagate border & fill so Excel draws complete unbroken borders on merged cells
        grid[r][c] = { value: null, style: inheritedStyle };
      }
    }
  }

  // Compute automatic column widths
  const computedColWidths: number[] = Array.from({ length: maxCols }, (_, c) => {
    const rule = sheet.colWidths?.[c];
    if (typeof rule === 'number') return rule;
    if (rule?.fixed !== undefined) return rule.fixed;

    const minW = rule?.min ?? 10;
    const maxW = rule?.max ?? 44;
    let measured = minW;

    for (let r = 0; r < maxRows; r++) {
      const cell = grid[r][c];
      if (!cell || cell.value === null || cell.value === undefined || cell.value === '') continue;
      const merge = mergeStartMap.get(`${r},${c}`);
      if (merge && merge.e.c > merge.s.c) continue; // Skip multi-column merged titles/banners

      const formatted = formatValueForWidth(cell.value, cell.style?.numFmt);
      if (!formatted) continue;
      const longestLine = formatted
        .split('\n')
        .reduce((acc, line) => Math.max(acc, line.length), 0);
      const isNumeric = typeof cell.value === 'number' || cell.style?.numFmt === '@';
      const pad = isNumeric ? 4 : 3.5;
      const needed = longestLine + pad;
      if (needed > measured) {
        measured = isNumeric ? Math.max(measured, Math.min(needed, maxW + 8)) : Math.min(needed, maxW);
      }
    }
    return Math.round(measured * 10) / 10;
  });

  // Compute automatic row heights from wrapped line count
  const computedRowHeights: number[] = Array.from({ length: maxRows }, (_, r) => {
    if (sheet.rowHeights && sheet.rowHeights[r] !== undefined) {
      return sheet.rowHeights[r];
    }

    let maxHeight = 19;
    let hasContent = false;

    for (let c = 0; c < maxCols; c++) {
      if (mergedNonOriginSet.has(`${r},${c}`)) continue;
      const cell = grid[r][c];
      if (!cell || cell.value === null || cell.value === undefined || cell.value === '') continue;
      hasContent = true;

      const merge = mergeStartMap.get(`${r},${c}`);
      const rowSpan = merge ? merge.e.r - merge.s.r + 1 : 1;
      const colSpan = merge ? merge.e.c - merge.s.c + 1 : 1;

      let spanWidth = 0;
      for (let sc = c; sc < c + colSpan; sc++) {
        spanWidth += computedColWidths[sc] ?? 12;
      }

      const fontSize = cell.style?.fontSize ?? defaultFontSize;
      const formatted = formatValueForWidth(cell.value, cell.style?.numFmt);
      const scaleFactor = fontSize >= 12 ? 0.82 : fontSize >= 11 ? 0.88 : 0.94;
      const charsPerLine = Math.max(6, Math.floor((spanWidth - 2.2) * scaleFactor));

      const wrappedLines = formatted.split('\n').reduce((sum, segment) => {
        const segLen = segment.trim().length;
        return sum + Math.max(1, Math.ceil(segLen / charsPerLine));
      }, 0);

      const linePt = fontSize * 1.4;
      const neededTotalPt = wrappedLines * linePt + 8;
      const perRowPt = rowSpan > 1 ? Math.ceil(neededTotalPt / rowSpan) : neededTotalPt;
      if (perRowPt > maxHeight) maxHeight = perRowPt;
    }

    if (!hasContent) return 10;
    return Math.min(180, Math.round(maxHeight * 10) / 10);
  });

  const colsXml =
    '<cols>' +
    computedColWidths
      .map(
        (w, idx) =>
          `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
      )
      .join('') +
    '</cols>';

  const rowsXmlParts: string[] = [];
  for (let r = 0; r < maxRows; r++) {
    const cellsXml: string[] = [];
    for (let c = 0; c < maxCols; c++) {
      const cell = grid[r][c];
      if (!cell) continue;
      const isEmptyValue =
        cell.value === null || cell.value === undefined || cell.value === '';
      if (isEmptyValue && !cell.style?.border && !cell.style?.fillColor) continue;

      const styleIdx = registry.registerXf({
        fontSize: defaultFontSize,
        ...cell.style,
      });
      const cellRef = `${colIndexToLetter(c)}${r + 1}`;

      if (isEmptyValue) {
        cellsXml.push(`<c r="${cellRef}" s="${styleIdx}"/>`);
      } else if (typeof cell.value === 'number' && Number.isFinite(cell.value)) {
        cellsXml.push(`<c r="${cellRef}" s="${styleIdx}"><v>${cell.value}</v></c>`);
      } else {
        const text = String(cell.value);
        cellsXml.push(
          `<c r="${cellRef}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
            text
          )}</t></is></c>`
        );
      }
    }

    const ht = computedRowHeights[r];
    if (cellsXml.length > 0) {
      rowsXmlParts.push(`<row r="${r + 1}" ht="${ht}" customHeight="1">${cellsXml.join('')}</row>`);
    } else {
      rowsXmlParts.push(`<row r="${r + 1}" ht="${ht}" customHeight="1"/>`);
    }
  }

  const mergesXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges
          .map(
            (m) =>
              `<mergeCell ref="${colIndexToLetter(m.s.c)}${m.s.r + 1}:${colIndexToLetter(m.e.c)}${m.e.r + 1}"/>`
          )
          .join('')}</mergeCells>`
      : '';

  const dimRef = `A1:${colIndexToLetter(maxCols - 1)}${maxRows}`;
  const orientation = sheet.orientation ?? 'portrait';

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    `<dimension ref="${dimRef}"/>` +
    '<sheetViews><sheetView showGridLines="1" workbookViewId="0"/></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="18"/>' +
    colsXml +
    `<sheetData>${rowsXmlParts.join('')}</sheetData>` +
    mergesXml +
    '<pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>' +
    `<pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0"/>` +
    '</worksheet>'
  );
}

/**
 * Menghasilkan file Excel (.xlsx) valid berstandar ECMA-376 dengan dukungan styling penuh
 * (border grid, merge cell bertingkat, warna fill, alignment, format angka, auto-width, auto-height).
 */
export function buildStyledXlsxBytes(sheets: XlsxSheetSpec[]): Uint8Array {
  const registry = new StyleRegistry();
  const usedNames = new Set<string>();
  const resolvedSheets = sheets.map((s, idx) => ({
    id: idx + 1,
    safeName: sanitizeSheetName(s.name, usedNames),
    xml: buildWorksheetXml(s, registry),
  }));

  const stylesXml = registry.buildStylesXml();

  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    resolvedSheets
      .map(
        (s) =>
          `<Override PartName="/xl/worksheets/sheet${s.id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('') +
    '</Types>';

  const rootRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    resolvedSheets
      .map(
        (s) =>
          `<sheet name="${escapeXml(s.safeName)}" sheetId="${s.id}" r:id="rId${s.id}"/>`
      )
      .join('') +
    '</sheets>' +
    '</workbook>';

  const workbookRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    resolvedSheets
      .map(
        (s) =>
          `<Relationship Id="rId${s.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.id}.xml"/>`
      )
      .join('') +
    `<Relationship Id="rId${resolvedSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>';

  const zipFiles: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(contentTypesXml),
    '_rels/.rels': strToU8(rootRelsXml),
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(workbookRelsXml),
    'xl/styles.xml': strToU8(stylesXml),
  };

  for (const s of resolvedSheets) {
    zipFiles[`xl/worksheets/sheet${s.id}.xml`] = strToU8(s.xml);
  }

  return zipSync(zipFiles);
}

export function buildStyledXlsxBlob(sheets: XlsxSheetSpec[]): Blob {
  const bytes = buildStyledXlsxBytes(sheets);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
