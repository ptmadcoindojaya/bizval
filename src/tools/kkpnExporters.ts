import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  buildStyledXlsxBlob,
  XlsxCellSpec,
  XlsxCellStyle,
  XlsxMergeSpec,
  XlsxSheetSpec,
} from './styledXlsxWriter';
import {
  formatIdDecimal,
  formatIdInt,
  formatIdPct,
  formatIdSignedInt,
  KEMENKEU_LOGO_PATH,
  KkpnDocumentModel,
} from './kkpnDataBuilder';
import { getKemenkeuLogoBytes } from '../assets/kemenkeuLogo';
import { formatKopAddressLine } from './printHelper';
import { KkpnAdminConfig } from '../types/valuation';

const FONT_NAME = 'Arial';
const LINE_115 = 276; // 1.15x line spacing (240 * 1.15)
const SIZE_7PT = 14;
const SIZE_9PT = 18;
const SIZE_11PT = 22;
const SIZE_13PT = 26;
const SIZE_15PT = 30;
const SIZE_17PT = 34;
const GRAY_FILL = 'D9D9D9';
const SOFT_FILL = 'F3F4F6';
const AMBER_FILL = 'FEF3C7';
const BLACK_BORDER = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const ALL_BORDERS = {
  top: BLACK_BORDER,
  bottom: BLACK_BORDER,
  left: BLACK_BORDER,
  right: BLACK_BORDER,
};
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
};

function cellPadding(top = 60, bottom = 60, left = 100, right = 100) {
  return { top, bottom, left, right };
}

async function loadKemenkeuLogoBytes(overrideBytes?: Uint8Array): Promise<Uint8Array | null> {
  if (overrideBytes && overrideBytes.length > 0) return overrideBytes;
  try {
    return getKemenkeuLogoBytes();
  } catch {
    return null;
  }
}

function pText(
  text: string,
  opts?: {
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
    keepNext?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
  }
): Paragraph {
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.LEFT,
    keepNext: opts?.keepNext,
    spacing: {
      before: opts?.spaceBefore ?? 0,
      after: opts?.spaceAfter ?? 40,
      line: LINE_115,
    },
    children: [
      new TextRun({
        text,
        font: FONT_NAME,
        bold: opts?.bold ?? false,
        italics: opts?.italics ?? false,
        underline: opts?.underline ? {} : undefined,
        size: opts?.size ?? SIZE_11PT, // 11pt default (half-points)
        color: opts?.color,
      }),
    ],
  });
}

function buildKopSuratDocx(
  model: KkpnDocumentModel,
  logoBytes: Uint8Array | null
): Array<Paragraph | Table> {
  const { admin } = model;

  const textParagraphs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20, line: LINE_115 },
      children: [
        new TextRun({
          text: 'KEMENTERIAN KEUANGAN REPUBLIK INDONESIA',
          font: FONT_NAME,
          bold: true,
          size: SIZE_13PT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20, line: LINE_115 },
      children: [
        new TextRun({
          text: 'DIREKTORAT JENDERAL PAJAK',
          font: FONT_NAME,
          bold: true,
          size: SIZE_11PT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20, line: LINE_115 },
      children: [
        new TextRun({
          text: (admin.kanwilDjp || 'KANTOR WILAYAH DIREKTORAT JENDERAL PAJAK').toUpperCase(),
          font: FONT_NAME,
          bold: true,
          size: SIZE_11PT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20, line: LINE_115 },
      children: [
        new TextRun({
          text: (admin.namaUnitKerja || 'KANTOR PELAYANAN PAJAK').toUpperCase(),
          font: FONT_NAME,
          bold: true,
          size: SIZE_11PT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 40, line: LINE_115 },
      children: [
        new TextRun({
          text: formatKopAddressLine(admin.alamatUnitKerja || '-'),
          font: FONT_NAME,
          size: SIZE_7PT, // 7pt odd size so long address + telepon + faksimile stays on one crisp line
        }),
      ],
    }),
  ];

  const doubleBottomBorder = {
    top: NO_BORDER,
    left: NO_BORDER,
    right: NO_BORDER,
    bottom: { style: BorderStyle.DOUBLE, size: 12, color: '000000' },
  };

  if (logoBytes) {
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                borders: doubleBottomBorder,
                verticalAlign: VerticalAlign.CENTER,
                margins: cellPadding(20, 80, 40, 40),
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new ImageRun({
                        type: 'png',
                        data: logoBytes,
                        transformation: { width: 74, height: 70 },
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 84, type: WidthType.PERCENTAGE },
                borders: doubleBottomBorder,
                verticalAlign: VerticalAlign.CENTER,
                margins: cellPadding(20, 80, 20, 80),
                children: textParagraphs,
              }),
            ],
          }),
        ],
      }),
      pText('', { spaceBefore: 60, spaceAfter: 0 }),
    ];
  }

  return [
    ...textParagraphs.slice(0, -1),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 120, line: LINE_115 },
      border: {
        bottom: { style: BorderStyle.DOUBLE, size: 12, color: '000000' },
      },
      children: [
        new TextRun({
          text: formatKopAddressLine(admin.alamatUnitKerja || '-'),
          font: FONT_NAME,
          size: SIZE_7PT,
        }),
      ],
    }),
  ];
}

function buildSectionBannerDocx(title: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: {
              top: BLACK_BORDER,
              bottom: BLACK_BORDER,
              left: NO_BORDER,
              right: NO_BORDER,
            },
            margins: cellPadding(100, 100, 120, 120),
            children: [
              pText(title, { bold: true, size: SIZE_13PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
            ],
          }),
        ],
      }),
    ],
  });
}

const TTE_LABEL_TEXT = 'Ditandatangani secara elektronik';
const TTE_LABEL_COLOR_HEX = '888888';
const TTE_SPACE_AFTER_TWIPS = 1350; // 67.5pt (~90px / 5-6 blank lines) spacious area for QR BSrE / TTE box

function buildTteSignerCellDocx(params: {
  topLine?: string;
  roleLine: string;
  signerName: string;
  widthPct: number;
}): TableCell {
  return new TableCell({
    width: { size: params.widthPct, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    margins: cellPadding(80, 60, 80, 80),
    children: [
      ...(params.topLine !== undefined
        ? [
            pText(params.topLine, {
              size: SIZE_11PT,
              align: AlignmentType.LEFT,
              keepNext: true,
              spaceAfter: 30,
            }),
          ]
        : []),
      pText(params.roleLine, {
        size: SIZE_11PT,
        align: AlignmentType.LEFT,
        keepNext: true,
        spaceAfter: TTE_SPACE_AFTER_TWIPS,
      }),
      pText(TTE_LABEL_TEXT, {
        size: SIZE_9PT, // 9pt odd size
        color: TTE_LABEL_COLOR_HEX,
        align: AlignmentType.LEFT,
        keepNext: true,
        spaceAfter: 30,
      }),
      pText(params.signerName || '........................', {
        bold: true,
        size: SIZE_11PT,
        align: AlignmentType.LEFT,
        keepNext: false,
        spaceAfter: 0,
      }),
    ],
  });
}

/**
 * Reusable TTE (Tanda Tangan Elektronik / QR BSrE) signature block for DOCX exports.
 * - KKPn uses includeBanner=true & includePejabatMengetahui=false (Tim Penilai only, banner spans 100% colSpan=3).
 * - Laporan Penilaian (LPn) uses includeBanner=false, includePejabatMengetahui=true & includeSupervisorDate=false.
 */
export function buildTteSignatureBlockDocx(
  admin: KkpnAdminConfig,
  opts?: {
    includeBanner?: boolean;
    bannerText?: string;
    includePejabatMengetahui?: boolean;
    includeSupervisorDate?: boolean;
  }
): Array<Paragraph | Table> {
  const includeBanner = opts?.includeBanner ?? true;
  const bannerText = opts?.bannerText ?? 'Dibuat oleh Tim Penilai';
  const includePejabatMengetahui = opts?.includePejabatMengetahui ?? false;
  const includeSupervisorDate = opts?.includeSupervisorDate ?? true;

  const elements: Array<Paragraph | Table> = [pText('', { spaceBefore: 160, spaceAfter: 0 })];

  const tableRows: TableRow[] = [];
  if (includeBanner) {
    tableRows.push(
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 3,
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            margins: cellPadding(50, 50, 100, 100),
            children: [
              pText(bannerText, {
                size: SIZE_11PT,
                align: AlignmentType.CENTER,
                keepNext: true,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      })
    );
  }

  tableRows.push(
    new TableRow({
      children: [
        buildTteSignerCellDocx({
          topLine: includeSupervisorDate ? '' : undefined,
          roleLine: 'Anggota Tim',
          signerName: admin.anggotaTimName || '........................',
          widthPct: 33,
        }),
        buildTteSignerCellDocx({
          topLine: includeSupervisorDate ? '' : undefined,
          roleLine: 'Ketua Tim',
          signerName: admin.ketuaTimName || '........................',
          widthPct: 33,
        }),
        buildTteSignerCellDocx({
          topLine: includeSupervisorDate
            ? `${admin.kotaKkpn || 'Jakarta'}, ${admin.tanggalKkpn || '-'}`
            : undefined,
          roleLine: 'Supervisor',
          signerName: admin.supervisorName || '........................',
          widthPct: 34,
        }),
      ],
    })
  );

  const signGrid = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: tableRows,
  });

  elements.push(signGrid);

  if (includePejabatMengetahui) {
    const pejabatGrid = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            buildTteSignerCellDocx({
              topLine: 'Mengetahui,',
              roleLine: admin.pejabatMengetahuiJabatan?.trim() || 'Kepala Kantor Pelayanan Pajak',
              signerName: admin.pejabatMengetahuiName?.trim() || '........................',
              widthPct: 50,
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              children: [pText('', { spaceAfter: 0 })],
            }),
          ],
        }),
      ],
    });
    elements.push(pText('', { spaceBefore: 120, spaceAfter: 0 }), pejabatGrid);
  }

  return elements;
}

function buildSignatureBlockDocx(model: KkpnDocumentModel): Array<Paragraph | Table> {
  // KKPn strictly displays Tim Penilai only (no Pejabat Mengetahui block)
  return buildTteSignatureBlockDocx(model.admin, {
    includeBanner: true,
    bannerText: 'Dibuat oleh Tim Penilai',
    includePejabatMengetahui: false,
  });
}

function buildInfoBoxDocx(
  headerText: string,
  rows: Array<{ letter: string; label: string; value: string }>
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 4,
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            margins: cellPadding(55, 55, 100, 100),
            children: [pText(headerText, { bold: true, size: SIZE_11PT, spaceAfter: 0 })],
          }),
        ],
      }),
      ...rows.map(
        (r, idx) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: 6, type: WidthType.PERCENTAGE },
                borders: {
                  top: NO_BORDER,
                  bottom: idx === rows.length - 1 ? BLACK_BORDER : NO_BORDER,
                  left: BLACK_BORDER,
                  right: NO_BORDER,
                },
                margins: cellPadding(45, 45, 100, 40),
                children: [pText(r.letter, { size: SIZE_11PT, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: 28, type: WidthType.PERCENTAGE },
                borders: {
                  top: NO_BORDER,
                  bottom: idx === rows.length - 1 ? BLACK_BORDER : NO_BORDER,
                  left: NO_BORDER,
                  right: NO_BORDER,
                },
                margins: cellPadding(45, 45, 40, 40),
                children: [pText(r.label, { size: SIZE_11PT, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: 3, type: WidthType.PERCENTAGE },
                borders: {
                  top: NO_BORDER,
                  bottom: idx === rows.length - 1 ? BLACK_BORDER : NO_BORDER,
                  left: NO_BORDER,
                  right: NO_BORDER,
                },
                margins: cellPadding(45, 45, 20, 20),
                children: [pText(':', { size: SIZE_11PT, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: 63, type: WidthType.PERCENTAGE },
                borders: {
                  top: NO_BORDER,
                  bottom: idx === rows.length - 1 ? BLACK_BORDER : NO_BORDER,
                  left: NO_BORDER,
                  right: BLACK_BORDER,
                },
                margins: cellPadding(45, 45, 40, 100),
                children: [pText(r.value, { size: SIZE_11PT, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });
}

function pageBreakParagraph(): Paragraph {
  return new Paragraph({ children: [new PageBreak()] });
}

// ============================================================================
// 1. WORD (.docx) EXPORTER — KKPn SE-2/PJ/2026
// ============================================================================

export async function exportKkpnToDocx(
  model: KkpnDocumentModel,
  logoBytesOverride?: Uint8Array
): Promise<Blob> {
  const logoBytes = await loadKemenkeuLogoBytes(logoBytesOverride);
  const children: Array<Paragraph | Table> = [];

  // ---------------- SAMPUL KKPn (Tanpa nomor halaman, tanpa judul atas, tanpa footer) ----------------
  if (logoBytes) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 1400, after: 400 },
        children: [
          new ImageRun({
            type: 'png',
            data: logoBytes,
            transformation: { width: 120, height: 114 },
          }),
        ],
      })
    );
  }

  children.push(
    pText('KEMENTERIAN KEUANGAN REPUBLIK INDONESIA', {
      bold: true,
      size: SIZE_15PT,
      align: AlignmentType.CENTER,
      spaceBefore: logoBytes ? 200 : 1800,
      spaceAfter: 120,
    }),
    pText('DIREKTORAT JENDERAL PAJAK', {
      bold: true,
      size: SIZE_13PT,
      align: AlignmentType.CENTER,
      spaceAfter: 900,
    }),
    pText('KERTAS KERJA PENILAIAN', {
      bold: true,
      size: SIZE_17PT,
      align: AlignmentType.CENTER,
      spaceAfter: 900,
    }),
    new Table({
      width: { size: 80, type: WidthType.PERCENTAGE },
      alignment: AlignmentType.CENTER,
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: ALL_BORDERS,
              margins: cellPadding(280, 280, 200, 200),
              children: [
                pText('Penilaian untuk menentukan nilai:', {
                  size: SIZE_11PT,
                  align: AlignmentType.CENTER,
                  spaceAfter: 80,
                }),
                pText('Bisnis', {
                  bold: true,
                  size: SIZE_13PT,
                  align: AlignmentType.CENTER,
                  spaceAfter: 0,
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // ---------------- BAGIAN I. RINCIAN SPPn ----------------
  children.push(
    pageBreakParagraph(),
    ...buildKopSuratDocx(model, logoBytes),
    buildSectionBannerDocx('I.  Rincian Surat Perintah Penilaian (SPPn)'),
    pText('', { spaceBefore: 100, spaceAfter: 0 }),
    buildInfoBoxDocx('1.  Surat Perintah Penilaian', [
      { letter: 'a.', label: 'Nomor', value: model.bagianI.sppnNomor },
      { letter: 'b.', label: 'Tanggal', value: model.bagianI.sppnTanggal },
    ]),
    pText('', { spaceBefore: 100, spaceAfter: 0 }),
    buildInfoBoxDocx('2.  Atas Wajib Pajak', [
      { letter: 'a.', label: 'Nama', value: model.bagianI.wpNama },
      { letter: 'b.', label: 'NPWP', value: model.bagianI.wpNpwp },
      { letter: 'c.', label: 'Alamat', value: model.bagianI.wpAlamat },
      { letter: 'd.', label: 'Tahun Pajak', value: model.bagianI.wpTahunPajak },
    ]),
    pText('', { spaceBefore: 100, spaceAfter: 0 }),
    buildInfoBoxDocx('3.  Atas Objek Penilaian', [
      { letter: 'a.', label: 'Jenis Penilaian', value: model.bagianI.objJenisPenilaian },
      { letter: 'b.', label: 'Objek Penilaian', value: model.bagianI.objPenilaian },
      { letter: 'c.', label: 'Nama Objek Penilaian', value: model.bagianI.objNama },
      { letter: 'd.', label: 'NPWP Objek Penilaian', value: model.bagianI.objNpwp },
      { letter: 'e.', label: 'Alamat Objek Penilaian', value: model.bagianI.objAlamat },
      { letter: 'f.', label: 'NOP', value: model.bagianI.objNop },
    ]),
    ...buildSignatureBlockDocx(model)
  );

  // ---------------- BAGIAN II. PENENTUAN PENDEKATAN ----------------
  const matrixTableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        { text: 'No.', width: 7 },
        { text: 'Kategori Objek Penilaian', width: 23 },
        { text: 'Kondisi terkait Objek', width: 20 },
        { text: 'Pendekatan Penilaian', width: 28 },
        { text: 'Beri tanda (x) pada baris yang sesuai*', width: 22 },
      ].map(
        (col) =>
          new TableCell({
            width: { size: col.width, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(55, 55, 65, 65),
            children: [
              pText(col.text, {
                bold: true,
                size: SIZE_9PT,
                align: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          })
      ),
    }),
  ];

  for (const grp of model.bagianII.groups) {
    matrixTableRows.push(
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 5,
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            margins: cellPadding(45, 45, 75, 75),
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: LINE_115 },
                children: [
                  new TextRun({ text: grp.headingPrefix, font: FONT_NAME, size: SIZE_9PT }),
                  new TextRun({
                    text: grp.headingUnderline,
                    font: FONT_NAME,
                    bold: true,
                    underline: {},
                    size: SIZE_9PT,
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );

    for (const r of grp.rows) {
      matrixTableRows.push(
        new TableRow({
          children: [
            new TableCell({
              borders: ALL_BORDERS,
              margins: cellPadding(30, 30, 55, 55),
              children: [pText(`${r.no}.`, { size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
            }),
            new TableCell({
              borders: ALL_BORDERS,
              margins: cellPadding(30, 30, 65, 65),
              children: [pText(r.kategori, { size: SIZE_9PT, bold: r.marked, spaceAfter: 0 })],
            }),
            new TableCell({
              borders: ALL_BORDERS,
              margins: cellPadding(30, 30, 65, 65),
              children: [pText(r.kondisi, { size: SIZE_9PT, bold: r.marked, spaceAfter: 0 })],
            }),
            new TableCell({
              borders: ALL_BORDERS,
              margins: cellPadding(30, 30, 65, 65),
              children: [pText(r.pendekatan, { size: SIZE_9PT, bold: r.marked, spaceAfter: 0 })],
            }),
            new TableCell({
              borders: ALL_BORDERS,
              shading: r.marked ? { type: ShadingType.CLEAR, fill: SOFT_FILL } : undefined,
              margins: cellPadding(30, 30, 55, 55),
              children: [
                pText(r.marked ? 'X' : '', {
                  bold: true,
                  size: SIZE_11PT,
                  align: AlignmentType.CENTER,
                  spaceAfter: 0,
                }),
              ],
            }),
          ],
        })
      );
    }
  }

  children.push(
    pageBreakParagraph(),
    ...buildKopSuratDocx(model, logoBytes),
    buildSectionBannerDocx('II.  Penentuan Pendekatan Penilaian'),
    pText(model.bagianII.leadText, { size: SIZE_11PT, spaceBefore: 100, spaceAfter: 100 }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: matrixTableRows,
    }),
    pText('*Pilih hanya salah satu baris yang sesuai.', {
      size: SIZE_9PT,
      italics: true,
      spaceBefore: 60,
      spaceAfter: 40,
    }),
    ...buildSignatureBlockDocx(model)
  );

  // ---------------- BAGIAN III. DATA YANG TERSEDIA ----------------
  const b3SummaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      ['1.', 'Objek Penilaian', ':', model.bagianIII.objekPenilaian],
      ['2.', 'Kategori Objek Penilaian', ':', model.bagianIII.kategoriLabel],
      ['3.', 'Kondisi terkait Objek', ':', model.bagianIII.kondisiLabel],
    ].map(
      (cols) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 6, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 70, 40),
              children: [pText(cols[0], { size: SIZE_11PT, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 70, 70),
              children: [pText(cols[1], { size: SIZE_11PT, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 4, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 30, 30),
              children: [pText(cols[2], { size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 60, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 70, 70),
              children: [pText(cols[3], { bold: true, size: SIZE_11PT, spaceAfter: 0 })],
            }),
          ],
        })
    ),
  });

  const b3DataTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          { text: 'No.', width: 6 },
          { text: 'Data Makro Ekonomi', width: 22 },
          { text: 'Data Sektor Industri', width: 21 },
          { text: 'Data Objek Penilaian', width: 29 },
          { text: 'Keterangan', width: 22 },
        ].map(
          (col) =>
            new TableCell({
              width: { size: col.width, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
              borders: ALL_BORDERS,
              verticalAlign: VerticalAlign.CENTER,
              margins: cellPadding(55, 55, 65, 65),
              children: [
                pText(col.text, { bold: true, size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
              ],
            })
        ),
      }),
      ...model.bagianIII.rows.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(40, 40, 50, 50),
                children: [pText(`${r.no}.`, { size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(40, 40, 65, 65),
                children: [pText(r.macroLabel, { size: SIZE_9PT, spaceAfter: 0 })],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(40, 40, 65, 65),
                children: [pText(r.industryLabel, { size: SIZE_9PT, spaceAfter: 0 })],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(40, 40, 65, 65),
                children: [pText(r.objectLabel, { size: SIZE_9PT, spaceAfter: 0 })],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(40, 40, 65, 65),
                children: [pText(r.keterangan, { size: SIZE_9PT, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });

  children.push(
    pageBreakParagraph(),
    ...buildKopSuratDocx(model, logoBytes),
    buildSectionBannerDocx('III.  Data yang Tersedia'),
    pText('', { spaceBefore: 100, spaceAfter: 0 }),
    b3SummaryTable,
    pText('Data yang Tersedia', { size: SIZE_11PT, spaceBefore: 120, spaceAfter: 20 }),
    pText('a. untuk objek Penilaian berupa bisnis', { size: SIZE_11PT, spaceAfter: 80 }),
    b3DataTable,
    ...(model.bagianIII.analystNotes.trim()
      ? [
          pText(`Catatan Ketersediaan Data Penilai: ${model.bagianIII.analystNotes.trim()}`, {
            size: SIZE_9PT,
            italics: true,
            spaceBefore: 80,
            spaceAfter: 40,
          }),
        ]
      : []),
    ...buildSignatureBlockDocx(model)
  );

  // ---------------- BAGIAN IV. PENGHITUNGAN NILAI (Tanpa DIBULATKAN) ----------------
  const b4MetaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      ['Tanggal Penilaian', ':', model.bagianIV.tanggalPenilaian],
      ['Pendekatan', ':', model.bagianIV.pendekatan],
    ].map(
      (cols) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 80, 80),
              children: [pText(cols[0], { size: SIZE_11PT, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 4, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 30, 30),
              children: [pText(cols[1], { size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
            }),
            new TableCell({
              width: { size: 68, type: WidthType.PERCENTAGE },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 80, 80),
              children: [pText(cols[2], { bold: true, size: SIZE_11PT, spaceAfter: 0 })],
            }),
          ],
        })
    ),
  });

  const buildBoxedParagraphs = (lines: string[]): Table =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: ALL_BORDERS,
              margins: cellPadding(60, 60, 90, 90),
              children: lines.map((line, i) =>
                pText(line, { size: SIZE_11PT, spaceAfter: i === lines.length - 1 ? 0 : 30 })
              ),
            }),
          ],
        }),
      ],
    });

  const b4CalcTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          { text: 'URAIAN', width: 42 },
          { text: 'NILAI (Rp)', width: 22 },
          { text: 'FAKTOR DISKONTO', width: 14 },
          { text: 'PRESENT VALUE (Rp)', width: 22 },
        ].map(
          (col) =>
            new TableCell({
              width: { size: col.width, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
              borders: ALL_BORDERS,
              verticalAlign: VerticalAlign.CENTER,
              margins: cellPadding(55, 55, 65, 65),
              children: [
                pText(col.text, { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
              ],
            })
        ),
      }),
      ...model.bagianIV.calculationRows.map(
        (row) =>
          new TableRow({
            children: [
              new TableCell({
                borders: ALL_BORDERS,
                shading: row.isHighlight ? { type: ShadingType.CLEAR, fill: GRAY_FILL } : undefined,
                margins: cellPadding(40, 40, 65, 65),
                children: [
                  pText(row.uraian, {
                    size: SIZE_11PT,
                    bold: row.isBold,
                    italics: row.isItalic,
                    spaceAfter: 0,
                  }),
                ],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                shading: row.isHighlight ? { type: ShadingType.CLEAR, fill: GRAY_FILL } : undefined,
                margins: cellPadding(40, 40, 55, 55),
                children: [
                  pText(row.nilaiDisplay, {
                    size: SIZE_11PT,
                    bold: row.isBold,
                    align: AlignmentType.RIGHT,
                    spaceAfter: 0,
                  }),
                ],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                shading: row.isHighlight ? { type: ShadingType.CLEAR, fill: GRAY_FILL } : undefined,
                margins: cellPadding(40, 40, 55, 55),
                children: [
                  pText(row.faktorDiskontoDisplay, {
                    size: SIZE_11PT,
                    bold: row.isBold,
                    align: AlignmentType.RIGHT,
                    spaceAfter: 0,
                  }),
                ],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                shading: row.isHighlight ? { type: ShadingType.CLEAR, fill: GRAY_FILL } : undefined,
                margins: cellPadding(40, 40, 55, 55),
                children: [
                  pText(row.presentValueDisplay, {
                    size: SIZE_11PT,
                    bold: row.isBold,
                    align: AlignmentType.RIGHT,
                    spaceAfter: 0,
                  }),
                ],
              }),
            ],
          })
      ),
    ],
  });

  children.push(
    pageBreakParagraph(),
    ...buildKopSuratDocx(model, logoBytes),
    buildSectionBannerDocx('IV.  Penghitungan Nilai'),
    pText('', { spaceBefore: 80, spaceAfter: 0 }),
    b4MetaTable,
    pText('Sumber Data', { bold: true, size: SIZE_11PT, spaceBefore: 90, spaceAfter: 30 }),
    buildBoxedParagraphs(model.bagianIV.sumberDataLines),
    pText('Metode Penilaian', { bold: true, size: SIZE_11PT, spaceBefore: 90, spaceAfter: 30 }),
    buildBoxedParagraphs([model.bagianIV.metodePenilaianText]),
    pText('Asumsi dan Kondisi Pembatas', { bold: true, size: SIZE_11PT, spaceBefore: 90, spaceAfter: 30 }),
    buildBoxedParagraphs(model.bagianIV.asumsiPembatasLines),
    pText('Perhitungan', { bold: true, size: SIZE_11PT, spaceBefore: 100, spaceAfter: 40 }),
    b4CalcTable,
    ...buildSignatureBlockDocx(model)
  );

  // ---------------- LAMPIRAN PENDUKUNG BAGIAN IV: WACC, DLOC, DLOM ----------------
  const waccTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          { text: 'Parameter', width: 38 },
          { text: 'Simbol', width: 12 },
          { text: 'Nilai', width: 16 },
          { text: 'Sumber / Formula', width: 34 },
        ].map(
          (c) =>
            new TableCell({
              width: { size: c.width, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 60, 60),
              children: [pText(c.text, { bold: true, size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
            })
        ),
      }),
      ...model.bagianIV.waccLines.map(
        (line, idx) =>
          new TableRow({
            children: [
              new TableCell({
                borders: ALL_BORDERS,
                shading:
                  idx === model.bagianIV.waccLines.length - 1
                    ? { type: ShadingType.CLEAR, fill: SOFT_FILL }
                    : undefined,
                margins: cellPadding(35, 35, 60, 60),
                children: [
                  pText(line.parameter, {
                    size: SIZE_9PT,
                    bold: idx === model.bagianIV.waccLines.length - 1 || line.simbol === 'Ke',
                    spaceAfter: 0,
                  }),
                ],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(35, 35, 50, 50),
                children: [pText(line.simbol, { size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(35, 35, 60, 60),
                children: [
                  pText(line.nilaiDisplay, {
                    size: SIZE_9PT,
                    bold: idx === model.bagianIV.waccLines.length - 1 || line.simbol === 'Ke',
                    align: AlignmentType.RIGHT,
                    spaceAfter: 0,
                  }),
                ],
              }),
              new TableCell({
                borders: ALL_BORDERS,
                margins: cellPadding(35, 35, 60, 60),
                children: [pText(line.sumber, { size: SIZE_9PT, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });

  const buildDiscountScoringTable = (
    factors: Array<{ no: number; faktor: string; pilihan: string; skor: number }>,
    totalScore: number,
    maxScore: number,
    finalLabel: string
  ) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            { text: 'No.', width: 8 },
            { text: 'Faktor Penilaian', width: 42 },
            { text: 'Kondisi / Pilihan Penilai', width: 36 },
            { text: 'Skor', width: 14 },
          ].map(
            (c) =>
              new TableCell({
                width: { size: c.width, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
                borders: ALL_BORDERS,
                margins: cellPadding(45, 45, 60, 60),
                children: [pText(c.text, { bold: true, size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
              })
          ),
        }),
        ...factors.map(
          (f) =>
            new TableRow({
              children: [
                new TableCell({
                  borders: ALL_BORDERS,
                  margins: cellPadding(35, 35, 50, 50),
                  children: [pText(`${f.no}.`, { size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
                }),
                new TableCell({
                  borders: ALL_BORDERS,
                  margins: cellPadding(35, 35, 60, 60),
                  children: [pText(f.faktor, { size: SIZE_9PT, spaceAfter: 0 })],
                }),
                new TableCell({
                  borders: ALL_BORDERS,
                  margins: cellPadding(35, 35, 60, 60),
                  children: [pText(f.pilihan, { size: SIZE_9PT, spaceAfter: 0 })],
                }),
                new TableCell({
                  borders: ALL_BORDERS,
                  margins: cellPadding(35, 35, 50, 50),
                  children: [pText(String(f.skor), { size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
                }),
              ],
            })
        ),
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 3,
              shading: { type: ShadingType.CLEAR, fill: SOFT_FILL },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 60, 60),
              children: [pText(finalLabel, { bold: true, size: SIZE_9PT, spaceAfter: 0 })],
            }),
            new TableCell({
              shading: { type: ShadingType.CLEAR, fill: SOFT_FILL },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 50, 50),
              children: [
                pText(`${totalScore} / ${maxScore}`, {
                  bold: true,
                  size: SIZE_9PT,
                  align: AlignmentType.CENTER,
                  spaceAfter: 0,
                }),
              ],
            }),
          ],
        }),
      ],
    });

  children.push(
    pageBreakParagraph(),
    ...buildKopSuratDocx(model, logoBytes),
    buildSectionBannerDocx('Lampiran Bagian IV — Rincian WACC, DLOC, dan DLOM'),
    pText(`A. Rincian Perhitungan Tingkat Diskonto (WACC / CAPM — Basis T-1 Tahun ${model.bagianIV.waccBasisYear})`, {
      bold: true,
      size: SIZE_11PT,
      spaceBefore: 100,
      spaceAfter: 50,
    }),
    waccTable,
    pText(
      `B. Rincian Skoring DLOC (${model.bagianIV.dlocSummary.profil}) — Rentang ${model.bagianIV.dlocSummary.rangeDisplay} · Diterapkan: ${model.bagianIV.dlocSummary.applied ? formatIdPct(model.bagianIV.dlocSummary.appliedPct, 2) : '0,00% (Tidak Diterapkan)'}`,
      { bold: true, size: SIZE_11PT, spaceBefore: 120, spaceAfter: 50 }
    ),
    buildDiscountScoringTable(
      model.bagianIV.dlocSummary.factors,
      model.bagianIV.dlocSummary.totalScore,
      model.bagianIV.dlocSummary.maxScore,
      `Skor DLOC & Indikasi: ${formatIdPct(model.bagianIV.dlocSummary.computedPct, 2)} (Diterapkan: ${formatIdPct(model.bagianIV.dlocSummary.appliedPct, 2)})`
    ),
    pText(
      `C. Rincian Skoring DLOM (${model.bagianIV.dlomSummary.kodeGrid} / ${model.bagianIV.dlomSummary.kodeMnemonic}) — Rentang ${model.bagianIV.dlomSummary.rangeDisplay} · Diterapkan: ${model.bagianIV.dlomSummary.applied ? formatIdPct(model.bagianIV.dlomSummary.appliedPct, 2) : '0,00%'}`,
      { bold: true, size: SIZE_11PT, spaceBefore: 120, spaceAfter: 50 }
    ),
    buildDiscountScoringTable(
      model.bagianIV.dlomSummary.factors,
      model.bagianIV.dlomSummary.totalScore,
      model.bagianIV.dlomSummary.maxScore,
      `Skor DLOM & Indikasi: ${formatIdPct(model.bagianIV.dlomSummary.computedPct, 2)} (Diterapkan: ${formatIdPct(model.bagianIV.dlomSummary.appliedPct, 2)})`
    ),
    ...buildSignatureBlockDocx(model)
  );

  // ---------------- BAGIAN V. PERBANDINGAN NILAI + RINCIAN TAHAP 5 ----------------
  const b5Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            rowSpan: 2,
            width: { size: 37, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(70, 70, 80, 80),
            children: [pText('URAIAN', { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
          }),
          new TableCell({
            columnSpan: 2,
            width: { size: 42, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(60, 60, 70, 70),
            children: [pText('MENURUT', { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
          }),
          new TableCell({
            rowSpan: 2,
            width: { size: 21, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(70, 70, 70, 70),
            children: [
              pText('SELISIH (Rp.)', { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
            ],
          }),
        ],
      }),
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: 21, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(60, 60, 60, 60),
            children: [
              pText('WAJIB PAJAK\n(Rp.)', { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
            ],
          }),
          new TableCell({
            width: { size: 21, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(60, 60, 60, 60),
            children: [
              pText('PENILAI PAJAK\n(Rp.)', { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(100, 100, 90, 90),
            children: [
              pText('PENILAIAN BISNIS', { bold: true, size: SIZE_11PT, spaceAfter: 30 }),
              pText(model.bagianV.uraianObjek, { bold: true, size: SIZE_11PT, spaceAfter: 0 }),
            ],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(100, 100, 80, 80),
            children: [
              pText(formatIdSignedInt(model.bagianV.nilaiWajibPajak), {
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(100, 100, 80, 80),
            children: [
              pText(formatIdSignedInt(model.bagianV.nilaiPenilaiPajak), {
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellPadding(100, 100, 80, 80),
            children: [
              pText(formatIdSignedInt(model.bagianV.selisihNilai), {
                bold: true,
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(60, 60, 90, 90),
            children: [pText('Selisih Nilai', { bold: true, size: SIZE_11PT, spaceAfter: 0 })],
          }),
          new TableCell({ borders: ALL_BORDERS, children: [pText('', { spaceAfter: 0 })] }),
          new TableCell({ borders: ALL_BORDERS, children: [pText('', { spaceAfter: 0 })] }),
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(60, 60, 80, 80),
            children: [
              pText(formatIdSignedInt(model.bagianV.selisihNilai), {
                bold: true,
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const s5 = model.bagianV.stage5Summary;

  // Stage 5 Mechanism 3-row table
  const s5MechanismTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          { text: 'URAIAN', width: 28 },
          { text: 'KETERANGAN', width: 52 },
          { text: 'NILAI (Rp)', width: 20 },
        ].map(
          (c) =>
            new TableCell({
              width: { size: c.width, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: GRAY_FILL },
              borders: ALL_BORDERS,
              margins: cellPadding(45, 45, 60, 60),
              children: [pText(c.text, { bold: true, size: SIZE_11PT, align: AlignmentType.CENTER, spaceAfter: 0 })],
            })
        ),
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(40, 40, 60, 60),
            children: [
              pText(
                `1. Dasar Pengenaan Pajak (${s5.isGrossRegime ? 'Nilai Bruto FMV' : 'Capital Gain'})`,
                { bold: true, size: SIZE_11PT, spaceAfter: 0 }
              ),
            ],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(40, 40, 60, 60),
            children: [pText(s5.dppDescription, { size: SIZE_11PT, spaceAfter: 0 })],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(40, 40, 60, 60),
            children: [
              pText(formatIdSignedInt(s5.dppAmount), {
                bold: true,
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(40, 40, 60, 60),
            children: [pText('2. Tarif PPh', { bold: true, size: SIZE_11PT, spaceAfter: 0 })],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(40, 40, 60, 60),
            children: [
              pText(
                `${s5.regimeShortLabel} (Tarif Efektif Rata-Rata: ${formatIdPct(s5.tarifEfektifPct, 2)})`,
                { bold: true, size: SIZE_11PT, spaceAfter: s5.bracketsProgressionFmv.length > 0 ? 30 : 0 }
              ),
              ...s5.bracketsProgressionFmv.map((b) =>
                pText(
                  `• ${b.label} (${b.ratePct}% × ${formatIdInt(b.taxableInBracket)}) = ${formatIdInt(b.taxAmountInBracket)}`,
                  { size: SIZE_9PT, spaceAfter: 15 }
                )
              ),
            ],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            margins: cellPadding(40, 40, 60, 60),
            children: [
              pText(formatIdPct(s5.tarifEfektifPct, 2), {
                bold: true,
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            borders: ALL_BORDERS,
            shading: { type: ShadingType.CLEAR, fill: SOFT_FILL },
            margins: cellPadding(45, 45, 60, 60),
            children: [pText('3. PPh Terutang', { bold: true, size: SIZE_11PT, spaceAfter: 0 })],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            shading: { type: ShadingType.CLEAR, fill: SOFT_FILL },
            margins: cellPadding(45, 45, 60, 60),
            children: [
              pText(
                `Total Potensi PPh Terutang atas ${s5.isGrossRegime ? 'Nilai Bruto Pengalihan Saham' : 'Capital Gain'}`,
                { bold: true, size: SIZE_11PT, spaceAfter: 0 }
              ),
            ],
          }),
          new TableCell({
            borders: ALL_BORDERS,
            shading: { type: ShadingType.CLEAR, fill: SOFT_FILL },
            margins: cellPadding(45, 45, 60, 60),
            children: [
              pText(formatIdSignedInt(s5.potensiPphTerutang), {
                bold: true,
                size: SIZE_11PT,
                align: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Progressive brackets table (UU HPP No. 7/2021) when present
  const s5BracketsTable =
    s5.bracketsProgressionFmv.length > 0
      ? new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                { text: 'Lapisan Tarif', width: 22 },
                { text: 'Batas Bracket', width: 34 },
                { text: 'Tarif (%)', width: 10 },
                { text: 'Penghasilan Kena Pajak (Rp)', width: 17 },
                { text: 'Potensi PPh Terutang (Rp)', width: 17 },
              ].map(
                (c) =>
                  new TableCell({
                    width: { size: c.width, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: AMBER_FILL },
                    borders: ALL_BORDERS,
                    margins: cellPadding(40, 40, 50, 50),
                    children: [
                      pText(c.text, { bold: true, size: SIZE_9PT, align: AlignmentType.CENTER, spaceAfter: 0 }),
                    ],
                  })
              ),
            }),
            ...s5.bracketsProgressionFmv.map(
              (b) =>
                new TableRow({
                  children: [
                    new TableCell({
                      borders: ALL_BORDERS,
                      margins: cellPadding(35, 35, 50, 50),
                      children: [pText(b.label, { bold: true, size: SIZE_9PT, spaceAfter: 0 })],
                    }),
                    new TableCell({
                      borders: ALL_BORDERS,
                      margins: cellPadding(35, 35, 50, 50),
                      children: [pText(b.description, { size: SIZE_9PT, spaceAfter: 0 })],
                    }),
                    new TableCell({
                      borders: ALL_BORDERS,
                      margins: cellPadding(35, 35, 40, 40),
                      children: [
                        pText(`${b.ratePct}%`, {
                          bold: true,
                          size: SIZE_9PT,
                          align: AlignmentType.CENTER,
                          spaceAfter: 0,
                        }),
                      ],
                    }),
                    new TableCell({
                      borders: ALL_BORDERS,
                      margins: cellPadding(35, 35, 50, 50),
                      children: [
                        pText(formatIdSignedInt(b.taxableInBracket), {
                          size: SIZE_9PT,
                          align: AlignmentType.RIGHT,
                          spaceAfter: 0,
                        }),
                      ],
                    }),
                    new TableCell({
                      borders: ALL_BORDERS,
                      margins: cellPadding(35, 35, 50, 50),
                      children: [
                        pText(formatIdSignedInt(b.taxAmountInBracket), {
                          bold: true,
                          size: SIZE_9PT,
                          align: AlignmentType.RIGHT,
                          spaceAfter: 0,
                        }),
                      ],
                    }),
                  ],
                })
            ),
            new TableRow({
              children: [
                new TableCell({
                  columnSpan: 2,
                  borders: ALL_BORDERS,
                  shading: { type: ShadingType.CLEAR, fill: AMBER_FILL },
                  margins: cellPadding(40, 40, 50, 50),
                  children: [pText('Total PPh Progresif Terutang', { bold: true, size: SIZE_9PT, spaceAfter: 0 })],
                }),
                new TableCell({
                  borders: ALL_BORDERS,
                  shading: { type: ShadingType.CLEAR, fill: AMBER_FILL },
                  margins: cellPadding(40, 40, 40, 40),
                  children: [
                    pText(formatIdPct(s5.tarifEfektifPct, 2), {
                      bold: true,
                      size: SIZE_9PT,
                      align: AlignmentType.CENTER,
                      spaceAfter: 0,
                    }),
                  ],
                }),
                new TableCell({
                  borders: ALL_BORDERS,
                  shading: { type: ShadingType.CLEAR, fill: AMBER_FILL },
                  margins: cellPadding(40, 40, 50, 50),
                  children: [
                    pText(formatIdSignedInt(Math.max(0, s5.capitalGainFmv)), {
                      bold: true,
                      size: SIZE_9PT,
                      align: AlignmentType.RIGHT,
                      spaceAfter: 0,
                    }),
                  ],
                }),
                new TableCell({
                  borders: ALL_BORDERS,
                  shading: { type: ShadingType.CLEAR, fill: AMBER_FILL },
                  margins: cellPadding(40, 40, 50, 50),
                  children: [
                    pText(formatIdSignedInt(s5.potensiPphTerutang), {
                      bold: true,
                      size: SIZE_9PT,
                      align: AlignmentType.RIGHT,
                      spaceAfter: 0,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      : null;

  children.push(
    pageBreakParagraph(),
    ...buildKopSuratDocx(model, logoBytes),
    buildSectionBannerDocx('V.  Perbandingan Nilai'),
    pText('', { spaceBefore: 100, spaceAfter: 0 }),
    b5Table,
    pText(`Basis Pembanding Wajib Pajak: ${model.bagianV.wpBasisLabel}.`, {
      size: SIZE_9PT,
      italics: true,
      spaceBefore: 60,
      spaceAfter: 80,
    }),
    pText('Catatan Tambahan — Rincian Mekanisme Pengenaan Pajak Penghasilan (PPh) (Tahap 5):', {
      bold: true,
      size: SIZE_11PT,
      spaceBefore: 60,
      spaceAfter: 40,
    }),
    s5MechanismTable,
    ...(s5BracketsTable
      ? [
          pText(
            `Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021) — Total Lapisan Terpakai: ${s5.bracketsProgressionFmv.length} dari 5:`,
            { bold: true, size: SIZE_11PT, spaceBefore: 90, spaceAfter: 40 }
          ),
          s5BracketsTable,
        ]
      : []),
    ...buildSignatureBlockDocx(model)
  );

  const doc = new Document({
    creator: model.admin.ketuaTimName || 'Penilai Pajak',
    title: `Kertas Kerja Penilaian (KKPn) — ${model.bagianI.objNama}`,
    description: 'Kertas Kerja Penilaian Bisnis Kriteria II sesuai SE-2/PJ/2026',
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 850,
              bottom: 850,
              left: 950,
              right: 950,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

// 2. EXCEL (.xlsx) EXPORTER - MULTI-SHEET WORKBOOK SE-2/PJ/2026

const XLSX_TITLE_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 12,
  bold: true,
  horizontal: 'left',
  vertical: 'center',
  border: 'none',
};

const XLSX_SUBTITLE_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  bold: true,
  horizontal: 'left',
  vertical: 'center',
  border: 'none',
};

const XLSX_PLAIN_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  horizontal: 'left',
  vertical: 'center',
  border: 'none',
};

const XLSX_TH_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  bold: true,
  fillColor: GRAY_FILL,
  border: 'all',
  horizontal: 'center',
  vertical: 'center',
  wrapText: true,
};

const XLSX_TD_BASE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  border: 'all',
  horizontal: 'left',
  vertical: 'center',
  wrapText: true,
};

const XLSX_GROUP_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  bold: true,
  fillColor: SOFT_FILL,
  border: 'all',
  horizontal: 'left',
  vertical: 'center',
  wrapText: true,
};

const XLSX_TOTAL_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  bold: true,
  fillColor: GRAY_FILL,
  border: 'all',
  horizontal: 'left',
  vertical: 'center',
  wrapText: true,
};

const XLSX_AMBER_STYLE: XlsxCellStyle = {
  fontName: FONT_NAME,
  fontSize: 10,
  bold: true,
  fillColor: AMBER_FILL,
  border: 'all',
  horizontal: 'left',
  vertical: 'center',
  wrapText: true,
};

function appendStyledSignatureBlockXlsx(
  rows: Array<Array<XlsxCellSpec | null>>,
  merges: XlsxMergeSpec[],
  model: KkpnDocumentModel,
  colCount: number
) {
  const { admin } = model;
  const lastCol = colCount - 1;
  rows.push([]);
  const bannerRow = rows.length;
  rows.push([
    {
      value: 'Dibuat oleh Tim Penilai',
      style: {
        fontName: FONT_NAME,
        fontSize: 10,
        bold: true,
        fillColor: GRAY_FILL,
        border: 'all',
        horizontal: 'center',
        vertical: 'center',
      },
    },
  ]);
  merges.push({ s: { r: bannerRow, c: 0 }, e: { r: bannerRow, c: lastCol } });

  const dateRow: Array<XlsxCellSpec | null> = Array.from({ length: colCount }, () => null);
  dateRow[lastCol] = {
    value: `${admin.kotaKkpn || 'Jakarta'}, ${admin.tanggalKkpn || '-'}`,
    style: { ...XLSX_PLAIN_STYLE, horizontal: 'right' },
  };
  rows.push(dateRow);

  const midCol = Math.max(1, Math.floor(lastCol / 2));
  const roleRow: Array<XlsxCellSpec | null> = Array.from({ length: colCount }, () => null);
  roleRow[0] = { value: 'Anggota Tim', style: { ...XLSX_PLAIN_STYLE, horizontal: 'center', bold: true } };
  roleRow[midCol] = { value: 'Ketua Tim', style: { ...XLSX_PLAIN_STYLE, horizontal: 'center', bold: true } };
  roleRow[lastCol] = { value: 'Supervisor', style: { ...XLSX_PLAIN_STYLE, horizontal: 'center', bold: true } };
  rows.push(roleRow);

  rows.push([]);
  rows.push([]);
  rows.push([]);

  const tteRow: Array<XlsxCellSpec | null> = Array.from({ length: colCount }, () => null);
  const tteStyle: XlsxCellStyle = {
    fontName: FONT_NAME,
    fontSize: 9,
    italic: true,
    fontColor: '475569',
    horizontal: 'center',
    vertical: 'center',
    border: 'none',
  };
  tteRow[0] = { value: TTE_LABEL_TEXT, style: tteStyle };
  tteRow[midCol] = { value: TTE_LABEL_TEXT, style: tteStyle };
  tteRow[lastCol] = { value: TTE_LABEL_TEXT, style: tteStyle };
  rows.push(tteRow);

  const nameRow: Array<XlsxCellSpec | null> = Array.from({ length: colCount }, () => null);
  const nameStyle: XlsxCellStyle = {
    fontName: FONT_NAME,
    fontSize: 10,
    bold: true,
    horizontal: 'center',
    vertical: 'center',
    border: 'none',
  };
  nameRow[0] = { value: admin.anggotaTimName || '-', style: nameStyle };
  nameRow[midCol] = { value: admin.ketuaTimName || '-', style: nameStyle };
  nameRow[lastCol] = { value: admin.supervisorName || '-', style: nameStyle };
  rows.push(nameRow);
}

export function exportKkpnToXlsx(model: KkpnDocumentModel): Blob {
  const { admin } = model;
  const sheets: XlsxSheetSpec[] = [];

  // Sheet 1: Sampul
  const sampulRows: Array<Array<XlsxCellSpec | null>> = [
    [{ value: 'KEMENTERIAN KEUANGAN REPUBLIK INDONESIA', style: { ...XLSX_TITLE_STYLE, fontSize: 14, horizontal: 'center' } }],
    [{ value: 'DIREKTORAT JENDERAL PAJAK', style: { ...XLSX_TITLE_STYLE, fontSize: 13, horizontal: 'center' } }],
    [],
    [{ value: 'KERTAS KERJA PENILAIAN', style: { ...XLSX_TITLE_STYLE, fontSize: 15, horizontal: 'center', fillColor: SOFT_FILL, border: 'all' } }],
    [],
    [
      { value: 'Penilaian untuk menentukan nilai:', style: { ...XLSX_TD_BASE, bold: true, fillColor: GRAY_FILL } },
      { value: 'Bisnis', style: { ...XLSX_TD_BASE, bold: true } },
    ],
  ];
  sheets.push({
    name: 'Sampul',
    rows: sampulRows,
    merges: [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 1 } },
      { s: { r: 3, c: 0 }, e: { r: 3, c: 1 } },
    ],
    colWidths: [{ min: 36, max: 42 }, { min: 44, max: 54 }],
    rowHeights: { 0: 26, 1: 24, 3: 32, 5: 24 },
  });

  // Sheet 2: Bagian I SPPn
  const s1Rows: Array<Array<XlsxCellSpec | null>> = [];
  const s1Merges: XlsxMergeSpec[] = [];
  const pushS1Merged = (text: string, style: XlsxCellStyle) => {
    const r = s1Rows.length;
    s1Rows.push([{ value: text, style }]);
    s1Merges.push({ s: { r, c: 0 }, e: { r, c: 3 } });
  };
  const pushS1Kv = (code: string, label: string, value: string, isTextId = false) => {
    const r = s1Rows.length;
    s1Rows.push([
      { value: code, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
      { value: label, style: { ...XLSX_TD_BASE, bold: true, fillColor: SOFT_FILL } },
      { value: value || '-', style: { ...XLSX_TD_BASE, numFmt: isTextId ? '@' : undefined } },
      null,
    ]);
    s1Merges.push({ s: { r, c: 2 }, e: { r, c: 3 } });
  };

  pushS1Merged('KEMENTERIAN KEUANGAN REPUBLIK INDONESIA - DIREKTORAT JENDERAL PAJAK', {
    ...XLSX_TITLE_STYLE,
    fontSize: 11,
    horizontal: 'center',
  });
  pushS1Merged(`${admin.kanwilDjp} - ${admin.namaUnitKerja}`, {
    ...XLSX_SUBTITLE_STYLE,
    horizontal: 'center',
  });
  pushS1Merged(admin.alamatUnitKerja, {
    ...XLSX_PLAIN_STYLE,
    fontSize: 9,
    horizontal: 'center',
  });
  s1Rows.push([]);
  pushS1Merged('I. Rincian Surat Perintah Penilaian (SPPn)', XLSX_TITLE_STYLE);
  s1Rows.push([]);
  pushS1Merged('1. Surat Perintah Penilaian', XLSX_GROUP_STYLE);
  pushS1Kv('a.', 'Nomor', model.bagianI.sppnNomor, true);
  pushS1Kv('b.', 'Tanggal', model.bagianI.sppnTanggal);
  s1Rows.push([]);
  pushS1Merged('2. Atas Wajib Pajak', XLSX_GROUP_STYLE);
  pushS1Kv('a.', 'Nama', model.bagianI.wpNama);
  pushS1Kv('b.', 'NPWP', model.bagianI.wpNpwp, true);
  pushS1Kv('c.', 'Alamat', model.bagianI.wpAlamat);
  pushS1Kv('d.', 'Tahun Pajak', model.bagianI.wpTahunPajak, true);
  s1Rows.push([]);
  pushS1Merged('3. Atas Objek Penilaian', XLSX_GROUP_STYLE);
  pushS1Kv('a.', 'Jenis Penilaian', model.bagianI.objJenisPenilaian);
  pushS1Kv('b.', 'Objek Penilaian', model.bagianI.objPenilaian);
  pushS1Kv('c.', 'Nama Objek Penilaian', model.bagianI.objNama);
  pushS1Kv('d.', 'NPWP Objek Penilaian', model.bagianI.objNpwp, true);
  pushS1Kv('e.', 'Alamat Objek Penilaian', model.bagianI.objAlamat);
  pushS1Kv('f.', 'NOP', model.bagianI.objNop, true);

  appendStyledSignatureBlockXlsx(s1Rows, s1Merges, model, 4);
  sheets.push({
    name: 'I_SPPn',
    rows: s1Rows,
    merges: s1Merges,
    colWidths: [{ fixed: 8 }, { min: 26, max: 30 }, { min: 32, max: 40 }, { min: 28, max: 34 }],
  });

  // Sheet 3: Bagian II Penentuan Pendekatan
  const s2Rows: Array<Array<XlsxCellSpec | null>> = [];
  const s2Merges: XlsxMergeSpec[] = [];
  const pushS2Merged = (text: string, style: XlsxCellStyle) => {
    const r = s2Rows.length;
    s2Rows.push([{ value: text, style }]);
    s2Merges.push({ s: { r, c: 0 }, e: { r, c: 4 } });
  };

  pushS2Merged('II. Penentuan Pendekatan Penilaian (SE-2/PJ/2026)', XLSX_TITLE_STYLE);
  pushS2Merged(model.bagianII.leadText, XLSX_PLAIN_STYLE);
  s2Rows.push([]);
  s2Rows.push([
    { value: 'No.', style: XLSX_TH_STYLE },
    { value: 'Kategori Objek Penilaian', style: XLSX_TH_STYLE },
    { value: 'Kondisi terkait Objek', style: XLSX_TH_STYLE },
    { value: 'Pendekatan Penilaian', style: XLSX_TH_STYLE },
    { value: 'Beri tanda (x) pada baris yang sesuai*', style: XLSX_TH_STYLE },
  ]);
  for (const grp of model.bagianII.groups) {
    pushS2Merged(`${grp.headingPrefix}${grp.headingUnderline}`, XLSX_GROUP_STYLE);
    for (const r of grp.rows) {
      const base = r.marked ? XLSX_AMBER_STYLE : XLSX_TD_BASE;
      s2Rows.push([
        { value: r.no, style: { ...base, horizontal: 'center' } },
        { value: r.kategori, style: { ...base, horizontal: 'left' } },
        { value: r.kondisi, style: { ...base, horizontal: 'left' } },
        { value: r.pendekatan, style: { ...base, horizontal: 'left' } },
        { value: r.marked ? 'X' : '', style: { ...base, horizontal: 'center', bold: r.marked } },
      ]);
    }
  }
  pushS2Merged('*Pilih hanya salah satu baris yang sesuai.', { ...XLSX_PLAIN_STYLE, italic: true, fontSize: 9 });
  appendStyledSignatureBlockXlsx(s2Rows, s2Merges, model, 5);
  sheets.push({
    name: 'II_Pendekatan',
    rows: s2Rows,
    merges: s2Merges,
    colWidths: [
      { fixed: 7 },
      { min: 24, max: 30 },
      { min: 22, max: 28 },
      { min: 26, max: 34 },
      { min: 24, max: 30 },
    ],
    orientation: 'landscape',
  });

  // Sheet 4: Bagian III Data yang Tersedia
  const s3Rows: Array<Array<XlsxCellSpec | null>> = [];
  const s3Merges: XlsxMergeSpec[] = [];
  const pushS3Merged = (text: string, style: XlsxCellStyle) => {
    const r = s3Rows.length;
    s3Rows.push([{ value: text, style }]);
    s3Merges.push({ s: { r, c: 0 }, e: { r, c: 4 } });
  };
  const pushS3Meta = (num: string, label: string, val: string) => {
    const r = s3Rows.length;
    s3Rows.push([
      { value: num, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
      { value: label, style: { ...XLSX_TD_BASE, bold: true, fillColor: SOFT_FILL } },
      { value: val || '-', style: XLSX_TD_BASE },
      null,
      null,
    ]);
    s3Merges.push({ s: { r, c: 2 }, e: { r, c: 4 } });
  };

  pushS3Merged('III. Data yang Tersedia (SE-2/PJ/2026)', XLSX_TITLE_STYLE);
  s3Rows.push([]);
  pushS3Meta('1.', 'Objek Penilaian', model.bagianIII.objekPenilaian);
  pushS3Meta('2.', 'Kategori Objek Penilaian', model.bagianIII.kategoriLabel);
  pushS3Meta('3.', 'Kondisi terkait Objek', model.bagianIII.kondisiLabel);
  s3Rows.push([]);
  pushS3Merged('Data yang Tersedia: a. untuk objek Penilaian berupa bisnis', XLSX_SUBTITLE_STYLE);
  s3Rows.push([
    { value: 'No.', style: XLSX_TH_STYLE },
    { value: 'Data Makro Ekonomi', style: XLSX_TH_STYLE },
    { value: 'Data Sektor Industri', style: XLSX_TH_STYLE },
    { value: 'Data Objek Penilaian', style: XLSX_TH_STYLE },
    { value: 'Keterangan', style: XLSX_TH_STYLE },
  ]);
  for (const r of model.bagianIII.rows) {
    s3Rows.push([
      { value: r.no, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
      { value: r.macroLabel, style: XLSX_TD_BASE },
      { value: r.industryLabel, style: XLSX_TD_BASE },
      { value: r.objectLabel, style: XLSX_TD_BASE },
      { value: r.keterangan, style: XLSX_TD_BASE },
    ]);
  }
  appendStyledSignatureBlockXlsx(s3Rows, s3Merges, model, 5);
  sheets.push({
    name: 'III_Data_Tersedia',
    rows: s3Rows,
    merges: s3Merges,
    colWidths: [
      { fixed: 7 },
      { min: 28, max: 34 },
      { min: 26, max: 32 },
      { min: 34, max: 44 },
      { min: 32, max: 42 },
    ],
    orientation: 'landscape',
  });

  // Sheet 5: Bagian IV Penghitungan Nilai
  const s4Rows: Array<Array<XlsxCellSpec | null>> = [];
  const s4Merges: XlsxMergeSpec[] = [];
  const pushS4Merged = (text: string, style: XlsxCellStyle) => {
    const r = s4Rows.length;
    s4Rows.push([{ value: text, style }]);
    s4Merges.push({ s: { r, c: 0 }, e: { r, c: 3 } });
  };
  const pushS4Meta = (label: string, val: string) => {
    const r = s4Rows.length;
    s4Rows.push([
      { value: label, style: { ...XLSX_TD_BASE, bold: true, fillColor: SOFT_FILL } },
      { value: val || '-', style: XLSX_TD_BASE },
      null,
      null,
    ]);
    s4Merges.push({ s: { r, c: 1 }, e: { r, c: 3 } });
  };

  pushS4Merged('IV. Penghitungan Nilai (SE-2/PJ/2026)', XLSX_TITLE_STYLE);
  pushS4Meta('Tanggal Penilaian', model.bagianIV.tanggalPenilaian);
  pushS4Meta('Pendekatan', model.bagianIV.pendekatan);
  s4Rows.push([]);
  pushS4Merged('Sumber Data', XLSX_GROUP_STYLE);
  for (const line of model.bagianIV.sumberDataLines) {
    pushS4Merged(line, XLSX_TD_BASE);
  }
  s4Rows.push([]);
  pushS4Merged('Metode Penilaian', XLSX_GROUP_STYLE);
  pushS4Merged(model.bagianIV.metodePenilaianText, XLSX_TD_BASE);
  s4Rows.push([]);
  pushS4Merged('Asumsi dan Kondisi Pembatas', XLSX_GROUP_STYLE);
  for (const line of model.bagianIV.asumsiPembatasLines) {
    pushS4Merged(line, XLSX_TD_BASE);
  }
  s4Rows.push([]);
  pushS4Merged('PERHITUNGAN', XLSX_SUBTITLE_STYLE);
  s4Rows.push([
    { value: 'URAIAN', style: XLSX_TH_STYLE },
    { value: 'NILAI (Rp)', style: XLSX_TH_STYLE },
    { value: 'FAKTOR DISKONTO', style: XLSX_TH_STYLE },
    { value: 'PRESENT VALUE (Rp)', style: XLSX_TH_STYLE },
  ]);
  for (const row of model.bagianIV.calculationRows) {
    const base: XlsxCellStyle = row.isHighlight
      ? XLSX_TOTAL_STYLE
      : { ...XLSX_TD_BASE, bold: Boolean(row.isBold) };
    s4Rows.push([
      { value: row.uraian, style: { ...base, horizontal: 'left' } },
      {
        value: row.nilai !== null ? Math.round(row.nilai) : null,
        style: { ...base, horizontal: 'right', numFmt: '#,##0' },
      },
      {
        value: row.faktorDiskontoDisplay,
        style: { ...base, horizontal: 'center' },
      },
      {
        value: row.presentValue !== null ? Math.round(row.presentValue) : null,
        style: { ...base, horizontal: 'right', numFmt: '#,##0' },
      },
    ]);
  }
  appendStyledSignatureBlockXlsx(s4Rows, s4Merges, model, 4);
  sheets.push({
    name: 'IV_Penghitungan',
    rows: s4Rows,
    merges: s4Merges,
    colWidths: [
      { min: 42, max: 52 },
      { min: 22, max: 28 },
      { min: 18, max: 22 },
      { min: 22, max: 28 },
    ],
    orientation: 'landscape',
  });

  // Sheet 6: Lampiran WACC, DLOC, DLOM
  const sLampRows: Array<Array<XlsxCellSpec | null>> = [];
  const sLampMerges: XlsxMergeSpec[] = [];
  const pushLampMerged = (text: string, style: XlsxCellStyle) => {
    const r = sLampRows.length;
    sLampRows.push([{ value: text, style }]);
    sLampMerges.push({ s: { r, c: 0 }, e: { r, c: 3 } });
  };

  pushLampMerged(
    `LAMPIRAN BAGIAN IV: RINCIAN WACC (BASIS T-1 TAHUN ${model.bagianIV.waccBasisYear}), DLOC & DLOM`,
    XLSX_TITLE_STYLE
  );
  sLampRows.push([]);
  pushLampMerged('A. Rincian Perhitungan Tingkat Diskonto (WACC / CAPM & Hamada)', XLSX_SUBTITLE_STYLE);
  sLampRows.push([
    { value: 'Parameter', style: XLSX_TH_STYLE },
    { value: 'Simbol', style: XLSX_TH_STYLE },
    { value: 'Nilai', style: XLSX_TH_STYLE },
    { value: 'Sumber / Formula', style: XLSX_TH_STYLE },
  ]);
  for (const l of model.bagianIV.waccLines) {
    const isKey = /wacc|biaya ekuitas|cost of equity/i.test(l.parameter);
    const base = isKey ? XLSX_AMBER_STYLE : XLSX_TD_BASE;
    sLampRows.push([
      { value: l.parameter, style: { ...base, horizontal: 'left' } },
      { value: l.simbol, style: { ...base, horizontal: 'center' } },
      { value: l.nilaiDisplay, style: { ...base, horizontal: 'center' } },
      { value: l.sumber, style: { ...base, horizontal: 'left' } },
    ]);
  }
  sLampRows.push([]);
  pushLampMerged(
    `B. Rincian Skoring DLOC (${model.bagianIV.dlocSummary.profil}) - Rentang ${model.bagianIV.dlocSummary.rangeDisplay}`,
    XLSX_SUBTITLE_STYLE
  );
  sLampRows.push([
    { value: 'No.', style: XLSX_TH_STYLE },
    { value: 'Faktor Penilaian', style: XLSX_TH_STYLE },
    { value: 'Kondisi / Pilihan Penilai', style: XLSX_TH_STYLE },
    { value: 'Skor', style: XLSX_TH_STYLE },
  ]);
  for (const f of model.bagianIV.dlocSummary.factors) {
    sLampRows.push([
      { value: f.no, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
      { value: f.faktor, style: XLSX_TD_BASE },
      { value: f.pilihan, style: XLSX_TD_BASE },
      { value: f.skor, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
    ]);
  }
  const dlocTotRow = sLampRows.length;
  sLampRows.push([
    { value: 'Total Skor & DLOC Diterapkan', style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' } },
    null,
    {
      value: `${formatIdPct(model.bagianIV.dlocSummary.appliedPct, 2)} (Indikasi: ${formatIdPct(model.bagianIV.dlocSummary.computedPct, 2)})`,
      style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' },
    },
    {
      value: `${model.bagianIV.dlocSummary.totalScore} / ${model.bagianIV.dlocSummary.maxScore}`,
      style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' },
    },
  ]);
  sLampMerges.push({ s: { r: dlocTotRow, c: 0 }, e: { r: dlocTotRow, c: 1 } });

  sLampRows.push([]);
  pushLampMerged(
    `C. Rincian Skoring DLOM (${model.bagianIV.dlomSummary.kodeGrid} / ${model.bagianIV.dlomSummary.kodeMnemonic}) - Rentang ${model.bagianIV.dlomSummary.rangeDisplay}`,
    XLSX_SUBTITLE_STYLE
  );
  sLampRows.push([
    { value: 'No.', style: XLSX_TH_STYLE },
    { value: 'Faktor Penilaian', style: XLSX_TH_STYLE },
    { value: 'Kondisi / Pilihan Penilai', style: XLSX_TH_STYLE },
    { value: 'Skor', style: XLSX_TH_STYLE },
  ]);
  for (const f of model.bagianIV.dlomSummary.factors) {
    sLampRows.push([
      { value: f.no, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
      { value: f.faktor, style: XLSX_TD_BASE },
      { value: f.pilihan, style: XLSX_TD_BASE },
      { value: f.skor, style: { ...XLSX_TD_BASE, horizontal: 'center' } },
    ]);
  }
  const dlomTotRow = sLampRows.length;
  sLampRows.push([
    { value: 'Total Skor & DLOM Diterapkan', style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' } },
    null,
    {
      value: `${formatIdPct(model.bagianIV.dlomSummary.appliedPct, 2)} (Indikasi: ${formatIdPct(model.bagianIV.dlomSummary.computedPct, 2)})`,
      style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' },
    },
    {
      value: `${model.bagianIV.dlomSummary.totalScore} / ${model.bagianIV.dlomSummary.maxScore}`,
      style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' },
    },
  ]);
  sLampMerges.push({ s: { r: dlomTotRow, c: 0 }, e: { r: dlomTotRow, c: 1 } });

  appendStyledSignatureBlockXlsx(sLampRows, sLampMerges, model, 4);
  sheets.push({
    name: 'Lamp_WACC_DLOC_DLOM',
    rows: sLampRows,
    merges: sLampMerges,
    colWidths: [
      { min: 28, max: 36 },
      { min: 22, max: 28 },
      { min: 30, max: 38 },
      { min: 28, max: 38 },
    ],
    orientation: 'landscape',
  });

  // Sheet 7: Bagian V Perbandingan Nilai + Tabel Alokasi Lapisan Tarif Progresif
  const s5 = model.bagianV.stage5Summary;
  const s5Rows: Array<Array<XlsxCellSpec | null>> = [];
  const s5Merges: XlsxMergeSpec[] = [];
  const pushS5Merged = (text: string, style: XlsxCellStyle, lastCol = 4) => {
    const r = s5Rows.length;
    s5Rows.push([{ value: text, style }]);
    s5Merges.push({ s: { r, c: 0 }, e: { r, c: lastCol } });
  };

  pushS5Merged('V. Perbandingan Nilai (SE-2/PJ/2026)', XLSX_TITLE_STYLE);
  s5Rows.push([]);
  const vHeaderRow = s5Rows.length;
  s5Rows.push([
    { value: 'URAIAN', style: XLSX_TH_STYLE },
    null,
    { value: 'MENURUT WAJIB PAJAK (Rp)', style: XLSX_TH_STYLE },
    { value: 'MENURUT PENILAI PAJAK (Rp)', style: XLSX_TH_STYLE },
    { value: 'SELISIH (Rp)', style: XLSX_TH_STYLE },
  ]);
  s5Merges.push({ s: { r: vHeaderRow, c: 0 }, e: { r: vHeaderRow, c: 1 } });

  const vDataRow = s5Rows.length;
  s5Rows.push([
    { value: `PENILAIAN BISNIS: ${model.bagianV.uraianObjek}`, style: XLSX_TD_BASE },
    null,
    {
      value: Math.round(model.bagianV.nilaiWajibPajak),
      style: { ...XLSX_TD_BASE, horizontal: 'right', numFmt: '#,##0' },
    },
    {
      value: Math.round(model.bagianV.nilaiPenilaiPajak),
      style: { ...XLSX_TD_BASE, horizontal: 'right', numFmt: '#,##0' },
    },
    {
      value: Math.round(model.bagianV.selisihNilai),
      style: { ...XLSX_TD_BASE, horizontal: 'right', numFmt: '#,##0' },
    },
  ]);
  s5Merges.push({ s: { r: vDataRow, c: 0 }, e: { r: vDataRow, c: 1 } });

  const selisihRowIdx = s5Rows.length;
  s5Rows.push([
    { value: 'Selisih Nilai', style: { ...XLSX_AMBER_STYLE, horizontal: 'center' } },
    null,
    null,
    null,
    {
      value: Math.round(model.bagianV.selisihNilai),
      style: { ...XLSX_AMBER_STYLE, horizontal: 'right', numFmt: '#,##0' },
    },
  ]);
  s5Merges.push({ s: { r: selisihRowIdx, c: 0 }, e: { r: selisihRowIdx, c: 3 } });
  s5Rows.push([]);
  const wpBasisRow = s5Rows.length;
  s5Rows.push([
    { value: 'Basis Pembanding Wajib Pajak', style: { ...XLSX_TD_BASE, bold: true, fillColor: SOFT_FILL } },
    null,
    { value: model.bagianV.wpBasisLabel, style: XLSX_TD_BASE },
    null,
    null,
  ]);
  s5Merges.push({ s: { r: wpBasisRow, c: 0 }, e: { r: wpBasisRow, c: 1 } });
  s5Merges.push({ s: { r: wpBasisRow, c: 2 }, e: { r: wpBasisRow, c: 4 } });

  s5Rows.push([]);
  pushS5Merged(
    'Catatan Tambahan: Rincian Mekanisme Pengenaan Pajak Penghasilan (PPh) (Tahap 5)',
    XLSX_SUBTITLE_STYLE
  );
  const pphHeaderRow = s5Rows.length;
  s5Rows.push([
    { value: 'URAIAN', style: XLSX_TH_STYLE },
    null,
    { value: 'KETERANGAN', style: XLSX_TH_STYLE },
    null,
    { value: 'NILAI (Rp)', style: XLSX_TH_STYLE },
  ]);
  s5Merges.push({ s: { r: pphHeaderRow, c: 0 }, e: { r: pphHeaderRow, c: 1 } });
  s5Merges.push({ s: { r: pphHeaderRow, c: 2 }, e: { r: pphHeaderRow, c: 3 } });

  const pushPphRow = (uraian: string, ket: string, val: number | string, isTotal = false) => {
    const r = s5Rows.length;
    const base = isTotal ? XLSX_AMBER_STYLE : XLSX_TD_BASE;
    s5Rows.push([
      { value: uraian, style: base },
      null,
      { value: ket, style: base },
      null,
      typeof val === 'number'
        ? { value: val, style: { ...base, horizontal: 'right', numFmt: '#,##0' } }
        : { value: val, style: { ...base, horizontal: 'center' } },
    ]);
    s5Merges.push({ s: { r, c: 0 }, e: { r, c: 1 } });
    s5Merges.push({ s: { r, c: 2 }, e: { r, c: 3 } });
  };

  pushPphRow(
    `1. Dasar Pengenaan Pajak (${s5.isGrossRegime ? 'Nilai Bruto FMV' : 'Capital Gain'})`,
    s5.dppDescription,
    Math.round(s5.dppAmount)
  );
  pushPphRow(
    '2. Tarif PPh',
    `${s5.regimeShortLabel} (Tarif Efektif Rata-Rata: ${formatIdPct(s5.tarifEfektifPct, 2)})`,
    formatIdPct(s5.tarifEfektifPct, 2)
  );
  pushPphRow(
    '3. PPh Terutang',
    `Total Potensi PPh Terutang atas ${s5.isGrossRegime ? 'Nilai Bruto Pengalihan Saham' : 'Capital Gain'}`,
    Math.round(s5.potensiPphTerutang),
    true
  );

  if (s5.bracketsProgressionFmv.length > 0) {
    s5Rows.push([]);
    pushS5Merged(
      `Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021): Total Lapisan Terpakai ${s5.bracketsProgressionFmv.length} dari 5`,
      XLSX_SUBTITLE_STYLE
    );
    s5Rows.push([
      { value: 'Lapisan Tarif', style: XLSX_TH_STYLE },
      { value: 'Batas Bracket', style: XLSX_TH_STYLE },
      { value: 'Tarif (%)', style: XLSX_TH_STYLE },
      { value: 'Penghasilan Kena Pajak (Rp)', style: XLSX_TH_STYLE },
      { value: 'Potensi PPh Terutang (Rp)', style: XLSX_TH_STYLE },
    ]);
    for (const b of s5.bracketsProgressionFmv) {
      s5Rows.push([
        { value: b.label, style: XLSX_TD_BASE },
        { value: b.description, style: XLSX_TD_BASE },
        { value: b.ratePct / 100, style: { ...XLSX_TD_BASE, horizontal: 'center', numFmt: '0.00%' } },
        { value: Math.round(b.taxableInBracket), style: { ...XLSX_TD_BASE, horizontal: 'right', numFmt: '#,##0' } },
        { value: Math.round(b.taxAmountInBracket), style: { ...XLSX_TD_BASE, horizontal: 'right', numFmt: '#,##0' } },
      ]);
    }
    const brTotRow = s5Rows.length;
    s5Rows.push([
      { value: 'Total PPh Progresif Terutang', style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' } },
      null,
      { value: formatIdPct(s5.tarifEfektifPct, 2), style: { ...XLSX_TOTAL_STYLE, horizontal: 'center' } },
      { value: Math.round(Math.max(0, s5.capitalGainFmv)), style: { ...XLSX_TOTAL_STYLE, horizontal: 'right', numFmt: '#,##0' } },
      { value: Math.round(s5.potensiPphTerutang), style: { ...XLSX_TOTAL_STYLE, horizontal: 'right', numFmt: '#,##0' } },
    ]);
    s5Merges.push({ s: { r: brTotRow, c: 0 }, e: { r: brTotRow, c: 1 } });
  }

  appendStyledSignatureBlockXlsx(s5Rows, s5Merges, model, 5);
  sheets.push({
    name: 'V_Perbandingan',
    rows: s5Rows,
    merges: s5Merges,
    colWidths: [
      { min: 30, max: 38 },
      { min: 28, max: 38 },
      { min: 22, max: 28 },
      { min: 24, max: 28 },
      { min: 24, max: 28 },
    ],
    orientation: 'landscape',
  });

  return buildStyledXlsxBlob(sheets);
}

// ============================================================================
// 3. PRINTABLE A4 HTML EXPORTER (ESCAPED, SAFE, READY FOR PRINT / SAVE PDF)
// ============================================================================

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderKopHtml(model: KkpnDocumentModel): string {
  const { admin } = model;
  return `
    <div class="kop">
      <img src="${KEMENKEU_LOGO_PATH}" alt="Lambang Kementerian Keuangan RI" class="kop-logo" />
      <div class="kop-text">
        <div class="kop-title">KEMENTERIAN KEUANGAN REPUBLIK INDONESIA</div>
        <div class="kop-sub">DIREKTORAT JENDERAL PAJAK</div>
        <div class="kop-unit">${esc(admin.kanwilDjp || '')}</div>
        <div class="kop-unit">${esc(admin.namaUnitKerja || '')}</div>
        <div class="kop-addr">${esc(formatKopAddressLine(admin.alamatUnitKerja || ''))}</div>
      </div>
    </div>
  `;
}

export function renderTteSignatureHtml(
  admin: KkpnAdminConfig,
  opts?: {
    includeBanner?: boolean;
    bannerText?: string;
    includePejabatMengetahui?: boolean;
  }
): string {
  const includeBanner = opts?.includeBanner ?? true;
  const bannerText = opts?.bannerText ?? 'Dibuat oleh Tim Penilai';
  const includePejabatMengetahui = opts?.includePejabatMengetahui ?? false;

  const bannerRow = includeBanner
    ? `
      <tr>
        <td colspan="3" class="sig-bar-cell">${esc(bannerText)}</td>
      </tr>`
    : '';

  const pejabatBlock = includePejabatMengetahui
    ? `
    <table class="sig-grid" style="margin-top:22px;">
      <tr>
        <td style="width:50%;text-align:left;vertical-align:top;padding:4px 0;">
          <div class="sig-date">Mengetahui,</div>
          <div class="sig-role">${esc(admin.pejabatMengetahuiJabatan?.trim() || 'Kepala Kantor Pelayanan Pajak')}</div>
          <div class="sig-space"></div>
          <div class="sig-tte">${TTE_LABEL_TEXT}</div>
          <div class="sig-name">${esc(admin.pejabatMengetahuiName?.trim() || '........................')}</div>
        </td>
        <td style="width:50%;"></td>
      </tr>
    </table>`
    : '';

  return `
    <div class="sig-wrap">
      <table class="sig-grid">
        ${bannerRow}
        <tr>
          <td class="sig-col">
            <div class="sig-date">&nbsp;</div>
            <div class="sig-role">Anggota Tim</div>
            <div class="sig-space"></div>
            <div class="sig-tte">${TTE_LABEL_TEXT}</div>
            <div class="sig-name">${esc(admin.anggotaTimName || '........................')}</div>
          </td>
          <td class="sig-col">
            <div class="sig-date">&nbsp;</div>
            <div class="sig-role">Ketua Tim</div>
            <div class="sig-space"></div>
            <div class="sig-tte">${TTE_LABEL_TEXT}</div>
            <div class="sig-name">${esc(admin.ketuaTimName || '........................')}</div>
          </td>
          <td class="sig-col">
            <div class="sig-date">${esc(admin.kotaKkpn || 'Jakarta')}, ${esc(admin.tanggalKkpn || '-')}</div>
            <div class="sig-role">Supervisor</div>
            <div class="sig-space"></div>
            <div class="sig-tte">${TTE_LABEL_TEXT}</div>
            <div class="sig-name">${esc(admin.supervisorName || '........................')}</div>
          </td>
        </tr>
      </table>
      ${pejabatBlock}
    </div>
  `;
}

function renderSignatureHtml(model: KkpnDocumentModel): string {
  // KKPn strictly displays Tim Penilai only (no Pejabat Mengetahui block)
  return renderTteSignatureHtml(model.admin, {
    includeBanner: true,
    bannerText: 'Dibuat oleh Tim Penilai',
    includePejabatMengetahui: false,
  });
}

export type KkpnPrintPageFilter =
  | 'all'
  | 'sampul'
  | 'bagian1'
  | 'bagian2'
  | 'bagian3'
  | 'bagian4'
  | 'lampiran4'
  | 'bagian5';

export function exportKkpnToPrintableHtml(
  model: KkpnDocumentModel,
  pageFilter: KkpnPrintPageFilter = 'all'
): string {
  const show = (id: Exclude<KkpnPrintPageFilter, 'all'>) =>
    pageFilter === 'all' || pageFilter === id;
  const s5 = model.bagianV.stage5Summary;

  const matrixBodyHtml = model.bagianII.groups
    .map(
      (grp) => `
      <tr class="gray-row"><td colspan="5">${esc(grp.headingPrefix)}<strong><u>${esc(grp.headingUnderline)}</u></strong></td></tr>
      ${grp.rows
        .map(
          (r) => `
        <tr class="${r.marked ? 'marked-row' : ''}">
          <td class="center">${r.no}.</td>
          <td>${esc(r.kategori)}</td>
          <td>${esc(r.kondisi)}</td>
          <td>${esc(r.pendekatan)}</td>
          <td class="center bold">${r.marked ? 'X' : ''}</td>
        </tr>`
        )
        .join('')}
    `
    )
    .join('');

  const b3RowsHtml = model.bagianIII.rows
    .map(
      (r) => `
      <tr>
        <td class="center">${r.no}.</td>
        <td>${esc(r.macroLabel)}</td>
        <td>${esc(r.industryLabel)}</td>
        <td>${esc(r.objectLabel)}</td>
        <td>${esc(r.keterangan)}</td>
      </tr>`
    )
    .join('');

  const b4CalcRowsHtml = model.bagianIV.calculationRows
    .map(
      (r) => `
      <tr class="${r.isHighlight ? 'gray-row bold' : ''}">
        <td class="${r.isBold ? 'bold' : ''} ${r.isItalic ? 'italic' : ''}">${esc(r.uraian)}</td>
        <td class="right ${r.isBold ? 'bold' : ''}">${esc(r.nilaiDisplay)}</td>
        <td class="right ${r.isBold ? 'bold' : ''}">${esc(r.faktorDiskontoDisplay)}</td>
        <td class="right ${r.isBold ? 'bold' : ''}">${esc(r.presentValueDisplay)}</td>
      </tr>`
    )
    .join('');

  const waccRowsHtml = model.bagianIV.waccLines
    .map(
      (l) => `
      <tr>
        <td>${esc(l.parameter)}</td>
        <td class="center">${esc(l.simbol)}</td>
        <td class="right bold">${esc(l.nilaiDisplay)}</td>
        <td>${esc(l.sumber)}</td>
      </tr>`
    )
    .join('');

  const s5BracketBulletsHtml =
    s5.bracketsProgressionFmv.length > 0
      ? `<ul style="margin:4px 0 0 16px;padding:0;">
          ${s5.bracketsProgressionFmv
            .map(
              (b) =>
                `<li>${esc(b.label)} (${b.ratePct}% &times; ${esc(formatIdInt(b.taxableInBracket))}) = <strong>${esc(formatIdInt(b.taxAmountInBracket))}</strong></li>`
            )
            .join('')}
        </ul>`
      : `<div style="margin-top:2px;">${esc(s5.taxRegimeExplanation)}</div>`;

  const s5ProgressiveTableHtml =
    s5.bracketsProgressionFmv.length > 0
      ? `
      <div class="box-title" style="margin-top:10px;display:flex;justify-content:space-between;align-items:baseline;">
        <span>Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021):</span>
        <span style="font-weight:normal;font-size:9pt;">Total Lapisan Terpakai: ${s5.bracketsProgressionFmv.length} dari 5</span>
      </div>
      <table class="tbl tbl-compact">
        <thead>
          <tr class="amber-row">
            <th style="width:22%;text-align:left;">Lapisan Tarif</th>
            <th style="width:34%;text-align:left;">Batas Bracket</th>
            <th style="width:10%;" class="center">Tarif (%)</th>
            <th style="width:17%;" class="right">Penghasilan Kena Pajak (Rp)</th>
            <th style="width:17%;" class="right">Potensi PPh Terutang (Rp)</th>
          </tr>
        </thead>
        <tbody>
          ${s5.bracketsProgressionFmv
            .map(
              (b) => `
            <tr>
              <td class="bold">${esc(b.label)}</td>
              <td>${esc(b.description)}</td>
              <td class="center bold">${b.ratePct}%</td>
              <td class="right">${esc(formatIdSignedInt(b.taxableInBracket))}</td>
              <td class="right bold">${esc(formatIdSignedInt(b.taxAmountInBracket))}</td>
            </tr>`
            )
            .join('')}
          <tr class="amber-row bold">
            <td colspan="2">Total PPh Progresif Terutang</td>
            <td class="center">${esc(formatIdPct(s5.tarifEfektifPct, 2))}</td>
            <td class="right">${esc(formatIdSignedInt(Math.max(0, s5.capitalGainFmv)))}</td>
            <td class="right">${esc(formatIdSignedInt(s5.potensiPphTerutang))}</td>
          </tr>
        </tbody>
      </table>`
      : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>KKPn SE-2/PJ/2026 — ${esc(model.bagianI.objNama)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm 14mm; }
  html, body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 11pt; line-height: 1.15; margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  p { margin: 0 0 8px 0; font-size: 11pt; line-height: 1.15; }
  .page { width: 100%; box-sizing: border-box; background: #fff; break-after: page; page-break-after: always; }
  .page:last-child { break-after: auto; page-break-after: auto; }
  .cover-page { min-height: 258mm; display: flex; flex-direction: column; justify-content: center; align-items: center; }
  .kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #000; padding-bottom: 8px; margin-bottom: 12px; }
  .kop-logo { width: 76px; height: 72px; object-fit: contain; flex-shrink: 0; }
  .kop-text { flex: 1; min-width: 0; text-align: center; padding-right: 10px; line-height: 1.15; }
  .kop-title { font-size: 13pt; font-weight: 700; letter-spacing: 0.2px; }
  .kop-sub { font-size: 11pt; font-weight: 700; }
  .kop-unit { font-size: 11pt; font-weight: 700; text-transform: uppercase; }
  .kop-addr { font-size: 7pt; letter-spacing: -0.01em; margin-top: 2px; line-height: 1.15; text-wrap: balance; }
  .sec-bar { background: #d9d9d9; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: 700; font-size: 13pt; line-height: 1.15; padding: 6px; margin-bottom: 12px; }
  .cover-box { border: 1.5px solid #000; width: 78%; margin: 48px auto; padding: 28px; text-align: center; font-size: 11pt; line-height: 1.15; }
  table.tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11pt; line-height: 1.15; }
  table.tbl-compact { font-size: 9pt; line-height: 1.15; }
  table.tbl th, table.tbl td { border: 1px solid #000; padding: 4px 6px; vertical-align: top; }
  table.tbl th, .gray-row td { background: #d9d9d9; }
  .amber-row th, .amber-row td { background: #fef3c7; }
  .marked-row td { background: #f3f4f6; font-weight: 700; }
  .box { border: 1px solid #000; padding: 6px 8px; margin-bottom: 8px; font-size: 11pt; line-height: 1.15; }
  .box-title { font-weight: 700; font-size: 11pt; line-height: 1.15; margin: 8px 0 3px; }
  .footnote { font-size: 9pt; font-style: italic; line-height: 1.15; }
  .info-tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; border: 1px solid #000; font-size: 11pt; line-height: 1.15; }
  .info-tbl th { background: #d9d9d9; border-bottom: 1px solid #000; text-align: left; padding: 4px 8px; font-size: 11pt; }
  .info-tbl td { padding: 3px 6px; font-size: 11pt; }
  .center { text-align: center; }
  .right { text-align: right; font-variant-numeric: tabular-nums; }
  .bold { font-weight: 700; }
  .italic { font-style: italic; }
  .sig-wrap { width: 100%; margin-top: 18px; break-inside: avoid; page-break-inside: avoid; }
  .sig-grid { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .sig-bar-cell { width: 100%; background: #d9d9d9; border: 1px solid #000; text-align: center; padding: 4px 8px; font-size: 11pt; line-height: 1.15; font-weight: 600; }
  .sig-col { width: 33.33%; vertical-align: top; text-align: left; padding: 10px 8px 4px 0; font-size: 11pt; line-height: 1.15; }
  .sig-col:last-child { padding-right: 0; }
  .sig-date { min-height: 16px; line-height: 1.15; }
  .sig-role { line-height: 1.15; padding-bottom: 6px; }
  .sig-space { min-height: 90px; height: 90px; }
  .sig-tte { font-size: 9pt; color: #888888; line-height: 1.15; margin-bottom: 3px; }
  .sig-name { font-weight: 700; font-size: 11pt; line-height: 1.15; }
  .sig-nip { font-size: 9pt; line-height: 1.15; margin-top: 2px; }
</style>
</head>
<body>
  ${
    show('sampul')
      ? `<div class="page cover-page">
    <div style="text-align:center;width:100%;">
      <img src="${KEMENKEU_LOGO_PATH}" alt="Lambang Kementerian Keuangan RI" style="width:124px;height:118px;object-fit:contain;margin-bottom:28px;" />
      <div style="font-size:15pt;font-weight:700;line-height:1.15;margin-bottom:6px;">KEMENTERIAN KEUANGAN REPUBLIK INDONESIA</div>
      <div style="font-size:13pt;font-weight:700;line-height:1.15;margin-bottom:46px;">DIREKTORAT JENDERAL PAJAK</div>
      <div style="font-size:17pt;font-weight:700;line-height:1.15;letter-spacing:0.5px;">KERTAS KERJA PENILAIAN</div>
      <div class="cover-box">
        <div>Penilaian untuk menentukan nilai:</div>
        <div style="font-weight:700;font-size:13pt;line-height:1.15;margin-top:4px;">Bisnis</div>
      </div>
    </div>
  </div>`
      : ''
  }

  ${
    show('bagian1')
      ? `<div class="page">
    ${renderKopHtml(model)}
    <div class="sec-bar">I. Rincian Surat Perintah Penilaian (SPPn)</div>
    <table class="info-tbl">
      <tr><th colspan="4">1. Surat Perintah Penilaian</th></tr>
      <tr><td style="width:28px;">a.</td><td style="width:170px;">Nomor</td><td style="width:12px;">:</td><td>${esc(model.bagianI.sppnNomor)}</td></tr>
      <tr><td>b.</td><td>Tanggal</td><td>:</td><td>${esc(model.bagianI.sppnTanggal)}</td></tr>
    </table>
    <table class="info-tbl">
      <tr><th colspan="4">2. Atas Wajib Pajak</th></tr>
      <tr><td style="width:28px;">a.</td><td style="width:170px;">Nama</td><td style="width:12px;">:</td><td>${esc(model.bagianI.wpNama)}</td></tr>
      <tr><td>b.</td><td>NPWP</td><td>:</td><td>${esc(model.bagianI.wpNpwp)}</td></tr>
      <tr><td>c.</td><td>Alamat</td><td>:</td><td>${esc(model.bagianI.wpAlamat)}</td></tr>
      <tr><td>d.</td><td>Tahun Pajak</td><td>:</td><td>${esc(model.bagianI.wpTahunPajak)}</td></tr>
    </table>
    <table class="info-tbl">
      <tr><th colspan="4">3. Atas Objek Penilaian</th></tr>
      <tr><td style="width:28px;">a.</td><td style="width:170px;">Jenis Penilaian</td><td style="width:12px;">:</td><td>${esc(model.bagianI.objJenisPenilaian)}</td></tr>
      <tr><td>b.</td><td>Objek Penilaian</td><td>:</td><td>${esc(model.bagianI.objPenilaian)}</td></tr>
      <tr><td>c.</td><td>Nama Objek Penilaian</td><td>:</td><td>${esc(model.bagianI.objNama)}</td></tr>
      <tr><td>d.</td><td>NPWP Objek Penilaian</td><td>:</td><td>${esc(model.bagianI.objNpwp)}</td></tr>
      <tr><td>e.</td><td>Alamat Objek Penilaian</td><td>:</td><td>${esc(model.bagianI.objAlamat)}</td></tr>
      <tr><td>f.</td><td>NOP</td><td>:</td><td>${esc(model.bagianI.objNop)}</td></tr>
    </table>
    ${renderSignatureHtml(model)}
  </div>`
      : ''
  }

  ${
    show('bagian2')
      ? `<div class="page">
    ${renderKopHtml(model)}
    <div class="sec-bar">II. Penentuan Pendekatan Penilaian</div>
    <p>${esc(model.bagianII.leadText)}</p>
    <table class="tbl tbl-compact">
      <thead>
        <tr>
          <th style="width:6%;">No.</th>
          <th style="width:22%;">Kategori Objek Penilaian</th>
          <th style="width:20%;">Kondisi terkait Objek</th>
          <th style="width:28%;">Pendekatan Penilaian</th>
          <th style="width:24%;">Beri tanda (x) pada baris yang sesuai*</th>
        </tr>
      </thead>
      <tbody>${matrixBodyHtml}</tbody>
    </table>
    <p class="footnote">*Pilih hanya salah satu baris yang sesuai.</p>
    ${renderSignatureHtml(model)}
  </div>`
      : ''
  }

  ${
    show('bagian3')
      ? `<div class="page">
    ${renderKopHtml(model)}
    <div class="sec-bar">III. Data yang Tersedia</div>
    <table class="tbl">
      <tr><td style="width:28px;">1.</td><td style="width:190px;">Objek Penilaian</td><td style="width:14px;" class="center">:</td><td class="bold">${esc(model.bagianIII.objekPenilaian)}</td></tr>
      <tr><td>2.</td><td>Kategori Objek Penilaian</td><td class="center">:</td><td class="bold">${esc(model.bagianIII.kategoriLabel)}</td></tr>
      <tr><td>3.</td><td>Kondisi terkait Objek</td><td class="center">:</td><td class="bold">${esc(model.bagianIII.kondisiLabel)}</td></tr>
    </table>
    <p style="margin-bottom:2px;">Data yang Tersedia</p>
    <p style="margin-top:0;">a. untuk objek Penilaian berupa bisnis</p>
    <table class="tbl tbl-compact">
      <thead>
        <tr>
          <th style="width:6%;">No.</th>
          <th style="width:22%;">Data Makro Ekonomi</th>
          <th style="width:21%;">Data Sektor Industri</th>
          <th style="width:29%;">Data Objek Penilaian</th>
          <th style="width:22%;">Keterangan</th>
        </tr>
      </thead>
      <tbody>${b3RowsHtml}</tbody>
    </table>
    ${renderSignatureHtml(model)}
  </div>`
      : ''
  }

  ${
    show('bagian4')
      ? `<div class="page">
    ${renderKopHtml(model)}
    <div class="sec-bar">IV. Penghitungan Nilai</div>
    <table class="tbl">
      <tr><td style="width:180px;">Tanggal Penilaian</td><td style="width:14px;" class="center">:</td><td class="bold">${esc(model.bagianIV.tanggalPenilaian)}</td></tr>
      <tr><td>Pendekatan</td><td class="center">:</td><td class="bold">${esc(model.bagianIV.pendekatan)}</td></tr>
    </table>
    <div class="box-title">Sumber Data</div>
    <div class="box">${model.bagianIV.sumberDataLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    <div class="box-title">Metode Penilaian</div>
    <div class="box">${esc(model.bagianIV.metodePenilaianText)}</div>
    <div class="box-title">Asumsi dan Kondisi Pembatas</div>
    <div class="box">${model.bagianIV.asumsiPembatasLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    <div class="box-title">Perhitungan</div>
    <table class="tbl">
      <thead>
        <tr>
          <th style="width:42%;">URAIAN</th>
          <th style="width:22%;">NILAI (Rp)</th>
          <th style="width:14%;">FAKTOR DISKONTO</th>
          <th style="width:22%;">PRESENT VALUE (Rp)</th>
        </tr>
      </thead>
      <tbody>${b4CalcRowsHtml}</tbody>
    </table>
    ${renderSignatureHtml(model)}
  </div>`
      : ''
  }

  ${
    show('lampiran4')
      ? `<div class="page">
    ${renderKopHtml(model)}
    <div class="sec-bar">Lampiran Bagian IV — Rincian WACC, DLOC, dan DLOM</div>
    <div class="box-title">A. Rincian Tingkat Diskonto (WACC / CAPM — Basis T-1 Tahun ${model.bagianIV.waccBasisYear})</div>
    <table class="tbl tbl-compact">
      <thead><tr><th>Parameter</th><th class="center">Simbol</th><th class="right">Nilai</th><th>Sumber / Formula</th></tr></thead>
      <tbody>${waccRowsHtml}</tbody>
    </table>
    <div class="box-title">B. Skoring DLOC (${esc(model.bagianIV.dlocSummary.profil)}) — Diterapkan: ${esc(formatIdPct(model.bagianIV.dlocSummary.appliedPct, 2))}</div>
    <table class="tbl tbl-compact">
      <thead><tr><th style="width:7%;">No.</th><th>Faktor</th><th>Pilihan Penilai</th><th style="width:12%;" class="center">Skor</th></tr></thead>
      <tbody>
        ${model.bagianIV.dlocSummary.factors.map((f) => `<tr><td class="center">${f.no}.</td><td>${esc(f.faktor)}</td><td>${esc(f.pilihan)}</td><td class="center">${f.skor}</td></tr>`).join('')}
        <tr class="gray-row bold"><td colspan="3">Total Skor DLOC (Indikasi ${esc(formatIdPct(model.bagianIV.dlocSummary.computedPct, 2))})</td><td class="center">${model.bagianIV.dlocSummary.totalScore} / ${model.bagianIV.dlocSummary.maxScore}</td></tr>
      </tbody>
    </table>
    <div class="box-title">C. Skoring DLOM (${esc(model.bagianIV.dlomSummary.kodeGrid)} / ${esc(model.bagianIV.dlomSummary.kodeMnemonic)}) — Diterapkan: ${esc(formatIdPct(model.bagianIV.dlomSummary.appliedPct, 2))}</div>
    <table class="tbl tbl-compact">
      <thead><tr><th style="width:7%;">No.</th><th>Faktor</th><th>Pilihan Penilai</th><th style="width:12%;" class="center">Skor</th></tr></thead>
      <tbody>
        ${model.bagianIV.dlomSummary.factors.map((f) => `<tr><td class="center">${f.no}.</td><td>${esc(f.faktor)}</td><td>${esc(f.pilihan)}</td><td class="center">${f.skor}</td></tr>`).join('')}
        <tr class="gray-row bold"><td colspan="3">Total Skor DLOM (Indikasi ${esc(formatIdPct(model.bagianIV.dlomSummary.computedPct, 2))})</td><td class="center">${model.bagianIV.dlomSummary.totalScore} / ${model.bagianIV.dlomSummary.maxScore}</td></tr>
      </tbody>
    </table>
    ${renderSignatureHtml(model)}
  </div>`
      : ''
  }

  ${
    show('bagian5')
      ? `<div class="page">
    ${renderKopHtml(model)}
    <div class="sec-bar">V. Perbandingan Nilai</div>
    <table class="tbl">
      <thead>
        <tr>
          <th rowspan="2" style="width:38%;vertical-align:middle;">URAIAN</th>
          <th colspan="2">MENURUT</th>
          <th rowspan="2" style="width:20%;vertical-align:middle;">SELISIH (Rp.)</th>
        </tr>
        <tr>
          <th style="width:21%;">WAJIB PAJAK<br/>(Rp.)</th>
          <th style="width:21%;">PENILAI PAJAK<br/>(Rp.)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="padding:12px 8px;">
            <div class="bold">PENILAIAN BISNIS</div>
            <div class="bold">${esc(model.bagianV.uraianObjek)}</div>
          </td>
          <td class="right" style="vertical-align:middle;">${esc(formatIdSignedInt(model.bagianV.nilaiWajibPajak))}</td>
          <td class="right" style="vertical-align:middle;">${esc(formatIdSignedInt(model.bagianV.nilaiPenilaiPajak))}</td>
          <td class="right bold" style="vertical-align:middle;">${esc(formatIdSignedInt(model.bagianV.selisihNilai))}</td>
        </tr>
        <tr>
          <td class="bold">Selisih Nilai</td>
          <td></td>
          <td></td>
          <td class="right bold">${esc(formatIdSignedInt(model.bagianV.selisihNilai))}</td>
        </tr>
      </tbody>
    </table>
    <p class="footnote">Basis pembanding Wajib Pajak: ${esc(model.bagianV.wpBasisLabel)}.</p>
    <div class="box-title">Catatan Tambahan — Rincian Mekanisme Pengenaan Pajak Penghasilan (PPh) (Tahap 5):</div>
    <table class="tbl">
      <thead>
        <tr>
          <th style="width:28%;text-align:left;">URAIAN</th>
          <th style="width:52%;text-align:left;">KETERANGAN</th>
          <th style="width:20%;" class="right">NILAI (Rp)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="bold">1. Dasar Pengenaan Pajak (${s5.isGrossRegime ? 'Nilai Bruto FMV' : 'Capital Gain'})</td>
          <td>${esc(s5.dppDescription)}</td>
          <td class="right bold">${esc(formatIdSignedInt(s5.dppAmount))}</td>
        </tr>
        <tr>
          <td class="bold">2. Tarif PPh</td>
          <td>
            <div class="bold">${esc(s5.regimeShortLabel)} (Tarif Efektif Rata-Rata: ${esc(formatIdPct(s5.tarifEfektifPct, 2))})</div>
            ${s5BracketBulletsHtml}
          </td>
          <td class="right bold">${esc(formatIdPct(s5.tarifEfektifPct, 2))}</td>
        </tr>
        <tr class="gray-row bold">
          <td>3. PPh Terutang</td>
          <td>Total Potensi PPh Terutang atas ${s5.isGrossRegime ? 'Nilai Bruto Pengalihan Saham' : 'Capital Gain'}</td>
          <td class="right">${esc(formatIdSignedInt(s5.potensiPphTerutang))}</td>
        </tr>
      </tbody>
    </table>
    ${s5ProgressiveTableHtml}
    ${renderSignatureHtml(model)}
  </div>`
      : ''
  }
</body>
</html>`;
}
