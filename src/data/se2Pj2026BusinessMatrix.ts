/**
 * Matriks Kategori, Kondisi, Pendekatan Penilaian & Rincian Data Wajib
 * Lampiran Surat Edaran Direktur Jenderal Pajak Nomor SE-2/PJ/2026
 * Tanggal 12 Maret 2026 — Pedoman Pelaksanaan Penilaian untuk Tujuan Perpajakan
 * Khusus Objek Penilaian: Bisnis (Penilaian Bisnis Kriteria II)
 */

export type Se2BusinessCategoryId = 'kategori_1' | 'kategori_2' | 'kategori_3';

export type Se2ApproachName =
  | 'Pendekatan Pendapatan'
  | 'Pendekatan Pasar'
  | 'Pendekatan Aset';

export type Se2DataGroup = 'macro' | 'industry' | 'object';

export interface Se2DataRequirementItem {
  id: string;
  group: Se2DataGroup;
  label: string;
  /** Optional hint key for lightweight auto-detection from existing local app state */
  autoDetectKey?:
    | 'seki_macro'
    | 'damodaran_erp_crp'
    | 'seki_industry'
    | 'damodaran_beta'
    | 'identity_share_tx'
    | 'stage1_8a_historical'
    | 'stage3_proforma';
}

export interface Se2BusinessConditionItem {
  id: string;
  categoryId: Se2BusinessCategoryId;
  conditionNumber: number;
  title: string;
  shortDescription: string;
  recommendedApproach: Se2ApproachName;
  objectConditions: string[];
  dataRequirements: {
    macro: Se2DataRequirementItem[];
    industry: Se2DataRequirementItem[];
    object: Se2DataRequirementItem[];
  };
}

export interface Se2BusinessCategoryMeta {
  id: Se2BusinessCategoryId;
  code: string;
  title: string;
  scopeDescription: string;
  conditionCount: number;
}

export interface Se2BusinessClassificationState {
  categoryId: Se2BusinessCategoryId;
  conditionNumber: number;
  recommendedApproach: Se2ApproachName;
  selectedApproach: Se2ApproachName;
  checklist: Record<string, boolean>;
  notes: string;
  updatedAt?: string;
}

export const SE2_PJ_2026_META = {
  regulationNumber: 'SE-2/PJ/2026',
  regulationDate: '12 Maret 2026',
  regulationTitle: 'Pedoman Pelaksanaan Penilaian untuk Tujuan Perpajakan',
  scopeLabel: 'Objek Penilaian: Bisnis (Penilaian Bisnis Kriteria II)',
};

export const SE2_BUSINESS_CATEGORIES: Se2BusinessCategoryMeta[] = [
  {
    id: 'kategori_1',
    code: 'Bisnis Kategori 1',
    title: 'Entitas Bisnis atau Penyertaan dalam Perusahaan (Saham)',
    scopeDescription:
      'Mencakup penilaian atas entitas bisnis secara keseluruhan atau penyertaan modal/saham dalam perusahaan (Kondisi 1 s.d. 5).',
    conditionCount: 5,
  },
  {
    id: 'kategori_2',
    code: 'Bisnis Kategori 2',
    title: 'Instrumen Keuangan',
    scopeDescription:
      'Mencakup penilaian atas instrumen keuangan baik yang tidak diperdagangkan maupun yang diperdagangkan di pasar terbuka (Kondisi 1 s.d. 2).',
    conditionCount: 2,
  },
  {
    id: 'kategori_3',
    code: 'Bisnis Kategori 3',
    title: 'Kewajaran Akun Akuntansi Terkait Aset',
    scopeDescription:
      'Mencakup pengujian kewajaran terhadap akun akuntansi pada laporan keuangan yang terkait aset, baik pendapatan maupun biaya (Kondisi 1 s.d. 3).',
    conditionCount: 3,
  },
];

export const SE2_BUSINESS_CONDITIONS: Se2BusinessConditionItem[] = [
  // =========================================================================
  // A. BISNIS KATEGORI 1 (Kondisi 1 s.d. 5)
  // =========================================================================
  {
    id: 'k1_c1',
    categoryId: 'kategori_1',
    conditionNumber: 1,
    title: 'Bisnis Kategori 1 — Kondisi 1',
    shortDescription:
      'Perusahaan rintisan, holding, investasi, menurun, atau pembubaran usaha dengan data rincian aset tersedia.',
    recommendedApproach: 'Pendekatan Aset',
    objectConditions: [
      'Merupakan perusahaan rintisan, perusahaan holding, perusahaan investasi, perusahaan menurun, atau pembubaran usaha; dan',
      'Tersedia data rincian aset perusahaan.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k1_c1_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
        { id: 'k1_c1_m2', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k1_c1_m3',
          group: 'macro',
          label: 'Tingkat inflasi dan Produk Domestik Bruto (PDB)',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k1_c1_m4', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k1_c1_i1',
          group: 'industry',
          label: 'Pertumbuhan sektor industri',
          autoDetectKey: 'seki_industry',
        },
      ],
      object: [
        {
          id: 'k1_c1_o1',
          group: 'object',
          label: 'Data pendirian dan perubahan kepemilikan perusahaan',
        },
        {
          id: 'k1_c1_o2',
          group: 'object',
          label: 'Data transaksi (pengalihan saham, aksi korporasi)',
          autoDetectKey: 'identity_share_tx',
        },
        {
          id: 'k1_c1_o3',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
        {
          id: 'k1_c1_o4',
          group: 'object',
          label: 'Data rincian aset perusahaan',
        },
      ],
    },
  },
  {
    id: 'k1_c2',
    categoryId: 'kategori_1',
    conditionNumber: 2,
    title: 'Bisnis Kategori 1 — Kondisi 2',
    shortDescription:
      'Perusahaan rintisan, holding, investasi, menurun, atau pembubaran usaha; rincian aset tidak tersedia namun terdapat objek pembanding sebanding.',
    recommendedApproach: 'Pendekatan Pasar',
    objectConditions: [
      'Terdapat data objek lain yang sebanding dan sejenis;',
      'Merupakan perusahaan rintisan, perusahaan holding, perusahaan investasi, perusahaan menurun, atau pembubaran usaha; dan',
      'Data rincian aset perusahaan tidak tersedia.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k1_c2_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
        { id: 'k1_c2_m2', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k1_c2_m3',
          group: 'macro',
          label: 'Tingkat inflasi dan Produk Domestik Bruto (PDB)',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k1_c2_m4', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k1_c2_i1',
          group: 'industry',
          label: 'Pertumbuhan sektor industri',
          autoDetectKey: 'seki_industry',
        },
      ],
      object: [
        {
          id: 'k1_c2_o1',
          group: 'object',
          label: 'Data pendirian dan perubahan kepemilikan perusahaan',
        },
        {
          id: 'k1_c2_o2',
          group: 'object',
          label: 'Data transaksi (pengalihan saham, aksi korporasi)',
          autoDetectKey: 'identity_share_tx',
        },
        {
          id: 'k1_c2_o3',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
      ],
    },
  },
  {
    id: 'k1_c3',
    categoryId: 'kategori_1',
    conditionNumber: 3,
    title: 'Bisnis Kategori 1 — Kondisi 3',
    shortDescription:
      'Perusahaan sedang tumbuh, pemecahan usaha, atau perusahaan stabil dengan laporan keuangan historis dan informasi keuangan prospektif tersedia.',
    recommendedApproach: 'Pendekatan Pendapatan',
    objectConditions: [
      'Merupakan perusahaan sedang tumbuh, pemecahan usaha, atau perusahaan stabil;',
      'Terdapat laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya; dan',
      'Terdapat informasi keuangan prospektif yang dapat berupa anggaran, perkiraan, dan/atau proyeksi.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k1_c3_m1', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k1_c3_m2',
          group: 'macro',
          label: 'Tingkat inflasi dan Produk Domestik Bruto (PDB)',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k1_c3_m3', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
        {
          id: 'k1_c3_m4',
          group: 'macro',
          label: 'Country risk premium',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k1_c3_m5',
          group: 'macro',
          label: 'Credit default spread',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k1_c3_m6',
          group: 'macro',
          label: 'Tingkat bebas risiko (Risk-Free Rate)',
          autoDetectKey: 'seki_macro',
        },
      ],
      industry: [
        {
          id: 'k1_c3_i1',
          group: 'industry',
          label: 'Pertumbuhan sektor industri',
          autoDetectKey: 'seki_industry',
        },
        {
          id: 'k1_c3_i2',
          group: 'industry',
          label: 'Tingkat risiko pasar (risk premium market)',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k1_c3_i3',
          group: 'industry',
          label: 'Data risiko sistematis (beta)',
          autoDetectKey: 'damodaran_beta',
        },
        {
          id: 'k1_c3_i4',
          group: 'industry',
          label: 'Equity premium industri',
          autoDetectKey: 'damodaran_erp_crp',
        },
      ],
      object: [
        {
          id: 'k1_c3_o1',
          group: 'object',
          label: 'Data pendirian dan perubahan kepemilikan perusahaan',
        },
        {
          id: 'k1_c3_o2',
          group: 'object',
          label: 'Data transaksi (pengalihan saham, aksi korporasi)',
          autoDetectKey: 'identity_share_tx',
        },
        {
          id: 'k1_c3_o3',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
        {
          id: 'k1_c3_o4',
          group: 'object',
          label: 'Informasi keuangan prospektif yang dapat berupa anggaran, perkiraan, dan/atau proyeksi',
          autoDetectKey: 'stage3_proforma',
        },
      ],
    },
  },
  {
    id: 'k1_c4',
    categoryId: 'kategori_1',
    conditionNumber: 4,
    title: 'Bisnis Kategori 1 — Kondisi 4',
    shortDescription:
      'Perusahaan sedang tumbuh, pemecahan usaha, atau stabil tanpa laporan historis/prospektif memadai, namun tersedia data pembanding sebanding & sejenis.',
    recommendedApproach: 'Pendekatan Pasar',
    objectConditions: [
      'Terdapat data objek lain yang sebanding dan sejenis;',
      'Merupakan perusahaan sedang tumbuh, pemecahan usaha, atau perusahaan stabil;',
      'Tidak terdapat laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya; dan',
      'Tidak terdapat informasi keuangan prospektif yang dapat berupa anggaran, perkiraan, dan/atau proyeksi.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k1_c4_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
        { id: 'k1_c4_m2', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k1_c4_m3',
          group: 'macro',
          label: 'Tingkat inflasi dan PDB',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k1_c4_m4', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k1_c4_i1',
          group: 'industry',
          label: 'Data pertumbuhan sektor industri',
          autoDetectKey: 'seki_industry',
        },
      ],
      object: [
        {
          id: 'k1_c4_o1',
          group: 'object',
          label: 'Data pendirian dan perubahan kepemilikan perusahaan',
        },
        {
          id: 'k1_c4_o2',
          group: 'object',
          label: 'Data transaksi (pengalihan saham, aksi korporasi)',
          autoDetectKey: 'identity_share_tx',
        },
        {
          id: 'k1_c4_o3',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
        {
          id: 'k1_c4_o4',
          group: 'object',
          label: 'Data laporan keuangan dan nilai pasar objek pembanding',
        },
      ],
    },
  },
  {
    id: 'k1_c5',
    categoryId: 'kategori_1',
    conditionNumber: 5,
    title: 'Bisnis Kategori 1 — Kondisi 5',
    shortDescription:
      'Perusahaan sedang tumbuh, pemecahan usaha, atau stabil tanpa pembanding, laporan historis, maupun proyeksi, namun terdapat data rincian aset perusahaan.',
    recommendedApproach: 'Pendekatan Aset',
    objectConditions: [
      'Tidak terdapat data objek lain yang sebanding dan sejenis;',
      'Merupakan perusahaan sedang tumbuh, pemecahan usaha, atau perusahaan stabil;',
      'Tidak terdapat laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya;',
      'Tidak terdapat informasi keuangan prospektif yang dapat berupa anggaran, perkiraan, dan/atau proyeksi; dan',
      'Terdapat data rincian aset perusahaan.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k1_c5_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
        { id: 'k1_c5_m2', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k1_c5_m3',
          group: 'macro',
          label: 'Tingkat inflasi dan PDB',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k1_c5_m4', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k1_c5_i1',
          group: 'industry',
          label: 'Data pertumbuhan sektor industri',
          autoDetectKey: 'seki_industry',
        },
      ],
      object: [
        {
          id: 'k1_c5_o1',
          group: 'object',
          label: 'Data pendirian dan perubahan kepemilikan perusahaan',
        },
        {
          id: 'k1_c5_o2',
          group: 'object',
          label: 'Data transaksi (pengalihan saham, aksi korporasi)',
          autoDetectKey: 'identity_share_tx',
        },
        {
          id: 'k1_c5_o3',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
        {
          id: 'k1_c5_o4',
          group: 'object',
          label: 'Data rincian aset perusahaan',
        },
      ],
    },
  },

  // =========================================================================
  // B. BISNIS KATEGORI 2 (Instrumen Keuangan — Kondisi 1 s.d. 2)
  // =========================================================================
  {
    id: 'k2_c1',
    categoryId: 'kategori_2',
    conditionNumber: 1,
    title: 'Bisnis Kategori 2 — Kondisi 1',
    shortDescription: 'Instrumen keuangan yang tidak diperdagangkan di pasar terbuka.',
    recommendedApproach: 'Pendekatan Pendapatan',
    objectConditions: ['Instrumen keuangan yang tidak diperdagangkan di pasar terbuka.'],
    dataRequirements: {
      macro: [
        { id: 'k2_c1_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
        { id: 'k2_c1_m2', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k2_c1_m3',
          group: 'macro',
          label: 'Tingkat inflasi dan Produk Domestik Bruto (PDB)',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k2_c1_m4', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
        {
          id: 'k2_c1_m5',
          group: 'macro',
          label: 'Country risk premium',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k2_c1_m6',
          group: 'macro',
          label: 'Credit default spread',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k2_c1_m7',
          group: 'macro',
          label: 'Tingkat bebas risiko (Risk-Free Rate)',
          autoDetectKey: 'seki_macro',
        },
      ],
      industry: [
        {
          id: 'k2_c1_i1',
          group: 'industry',
          label: 'Pertumbuhan sektor industri',
          autoDetectKey: 'seki_industry',
        },
        {
          id: 'k2_c1_i2',
          group: 'industry',
          label: 'Tingkat risiko pasar (risk premium market)',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k2_c1_i3',
          group: 'industry',
          label: 'Data risiko sistematis (beta)',
          autoDetectKey: 'damodaran_beta',
        },
        {
          id: 'k2_c1_i4',
          group: 'industry',
          label: 'Debt equity ratio industri',
          autoDetectKey: 'damodaran_beta',
        },
      ],
      object: [
        {
          id: 'k2_c1_o1',
          group: 'object',
          label: 'Bukti kepemilikan instrumen keuangan',
        },
      ],
    },
  },
  {
    id: 'k2_c2',
    categoryId: 'kategori_2',
    conditionNumber: 2,
    title: 'Bisnis Kategori 2 — Kondisi 2',
    shortDescription: 'Instrumen keuangan yang diperdagangkan di pasar terbuka.',
    recommendedApproach: 'Pendekatan Pasar',
    objectConditions: ['Instrumen keuangan yang diperdagangkan di pasar terbuka.'],
    dataRequirements: {
      macro: [
        { id: 'k2_c2_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
        { id: 'k2_c2_m2', group: 'macro', label: 'Nilai tukar mata uang', autoDetectKey: 'seki_macro' },
        {
          id: 'k2_c2_m3',
          group: 'macro',
          label: 'Tingkat inflasi dan Produk Domestik Bruto (PDB)',
          autoDetectKey: 'seki_macro',
        },
        { id: 'k2_c2_m4', group: 'macro', label: 'Tingkat suku bunga', autoDetectKey: 'seki_macro' },
        {
          id: 'k2_c2_m5',
          group: 'macro',
          label: 'Country risk premium',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k2_c2_m6',
          group: 'macro',
          label: 'Credit default spread',
          autoDetectKey: 'damodaran_erp_crp',
        },
        {
          id: 'k2_c2_m7',
          group: 'macro',
          label: 'Tingkat bebas risiko (Risk-Free Rate)',
          autoDetectKey: 'seki_macro',
        },
      ],
      industry: [
        {
          id: 'k2_c2_i1',
          group: 'industry',
          label: 'Data pasar instrumen keuangan yang sejenis',
        },
      ],
      object: [
        {
          id: 'k2_c2_o1',
          group: 'object',
          label: 'Bukti kepemilikan instrumen keuangan',
        },
      ],
    },
  },

  // =========================================================================
  // C. BISNIS KATEGORI 3 (Kewajaran Akun Akuntansi Terkait Aset — Kondisi 1 s.d. 3)
  // =========================================================================
  {
    id: 'k3_c1',
    categoryId: 'kategori_3',
    conditionNumber: 1,
    title: 'Bisnis Kategori 3 — Kondisi 1',
    shortDescription: 'Pengujian kewajaran akun akuntansi terkait aset untuk kewajaran pendapatan.',
    recommendedApproach: 'Pendekatan Pasar',
    objectConditions: ['Untuk kewajaran pendapatan.'],
    dataRequirements: {
      macro: [
        { id: 'k3_c1_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k3_c1_i1',
          group: 'industry',
          label: 'Data pasar akun yang sejenis',
        },
      ],
      object: [
        {
          id: 'k3_c1_o1',
          group: 'object',
          label: 'Data spesifikasi aset atas akun akuntansi yang diuji kewajaran nilainya',
        },
        {
          id: 'k3_c1_o2',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
      ],
    },
  },
  {
    id: 'k3_c2',
    categoryId: 'kategori_3',
    conditionNumber: 2,
    title: 'Bisnis Kategori 3 — Kondisi 2',
    shortDescription:
      'Pengujian kewajaran biaya dengan data objek lain yang sebanding dan sejenis tersedia.',
    recommendedApproach: 'Pendekatan Pasar',
    objectConditions: [
      'Untuk kewajaran biaya; dan',
      'Terdapat data objek lain yang sebanding dan sejenis.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k3_c2_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k3_c2_i1',
          group: 'industry',
          label: 'Data pasar akun yang sejenis',
        },
      ],
      object: [
        {
          id: 'k3_c2_o1',
          group: 'object',
          label: 'Data spesifikasi aset atas akun akuntansi yang diuji kewajaran nilainya',
        },
        {
          id: 'k3_c2_o2',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
      ],
    },
  },
  {
    id: 'k3_c3',
    categoryId: 'kategori_3',
    conditionNumber: 3,
    title: 'Bisnis Kategori 3 — Kondisi 3',
    shortDescription:
      'Pengujian kewajaran biaya tanpa data pembanding sebanding, namun terdapat data tingkat pengembalian atas aset terkait akun.',
    recommendedApproach: 'Pendekatan Pendapatan',
    objectConditions: [
      'Untuk kewajaran biaya;',
      'Tidak terdapat data objek lain yang sebanding dan sejenis; dan',
      'Terdapat data tingkat pengembalian atas aset yang terkait dengan akun akuntansi yang dinilai.',
    ],
    dataRequirements: {
      macro: [
        { id: 'k3_c3_m1', group: 'macro', label: 'Pertumbuhan ekonomi', autoDetectKey: 'seki_macro' },
      ],
      industry: [
        {
          id: 'k3_c3_i1',
          group: 'industry',
          label: 'Data pasar akun yang sejenis',
        },
      ],
      object: [
        {
          id: 'k3_c3_o1',
          group: 'object',
          label: 'Data spesifikasi aset atas akun akuntansi yang diuji kewajaran nilainya',
        },
        {
          id: 'k3_c3_o2',
          group: 'object',
          label: 'Laporan keuangan historis tahunan atau interim termasuk rasio utama dan data statistiknya',
          autoDetectKey: 'stage1_8a_historical',
        },
      ],
    },
  },
];

export function getSe2CategoryById(id?: Se2BusinessCategoryId): Se2BusinessCategoryMeta {
  return (
    SE2_BUSINESS_CATEGORIES.find((c) => c.id === id) ?? SE2_BUSINESS_CATEGORIES[0]
  );
}

export function getSe2ConditionsByCategory(
  categoryId: Se2BusinessCategoryId
): Se2BusinessConditionItem[] {
  return SE2_BUSINESS_CONDITIONS.filter((c) => c.categoryId === categoryId);
}

export function getSe2Condition(
  categoryId?: Se2BusinessCategoryId,
  conditionNumber?: number
): Se2BusinessConditionItem {
  const cat = categoryId ?? 'kategori_1';
  const condNum = conditionNumber ?? (cat === 'kategori_1' ? 3 : 1);
  return (
    SE2_BUSINESS_CONDITIONS.find(
      (c) => c.categoryId === cat && c.conditionNumber === condNum
    ) ??
    SE2_BUSINESS_CONDITIONS.find((c) => c.categoryId === cat) ??
    SE2_BUSINESS_CONDITIONS[2]
  );
}

export function getAllDataItemsForCondition(
  condition: Se2BusinessConditionItem
): Se2DataRequirementItem[] {
  return [
    ...condition.dataRequirements.macro,
    ...condition.dataRequirements.industry,
    ...condition.dataRequirements.object,
  ];
}

export function getDefaultSe2Classification(): Se2BusinessClassificationState {
  const defaultCond = getSe2Condition('kategori_1', 3);
  return {
    categoryId: defaultCond.categoryId,
    conditionNumber: defaultCond.conditionNumber,
    recommendedApproach: defaultCond.recommendedApproach,
    selectedApproach: defaultCond.recommendedApproach,
    checklist: {
      // Pre-mark core macro & industry benchmark items available from built-in SEKI & Damodaran T-1
      k1_c3_m1: true,
      k1_c3_m2: true,
      k1_c3_m3: true,
      k1_c3_m4: true,
      k1_c3_m5: true,
      k1_c3_m6: true,
      k1_c3_i1: true,
      k1_c3_i2: true,
      k1_c3_i3: true,
      k1_c3_i4: true,
    },
    notes: '',
  };
}

export interface Se2WorkspaceAvailabilityFlags {
  hasSekiMacro: boolean;
  hasDamodaranErpCrp: boolean;
  hasSekiIndustry: boolean;
  hasDamodaranBeta: boolean;
  hasIdentityShareTx: boolean;
  hasStage1Historical: boolean;
  hasStage3Proforma: boolean;
}

export function isItemAutoAvailable(
  item: Se2DataRequirementItem,
  flags: Se2WorkspaceAvailabilityFlags
): boolean {
  switch (item.autoDetectKey) {
    case 'seki_macro':
      return flags.hasSekiMacro;
    case 'damodaran_erp_crp':
      return flags.hasDamodaranErpCrp;
    case 'seki_industry':
      return flags.hasSekiIndustry;
    case 'damodaran_beta':
      return flags.hasDamodaranBeta;
    case 'identity_share_tx':
      return flags.hasIdentityShareTx;
    case 'stage1_8a_historical':
      return flags.hasStage1Historical;
    case 'stage3_proforma':
      return flags.hasStage3Proforma;
    default:
      return false;
  }
}

export function getAutoDetectSourceLabel(item: Se2DataRequirementItem): string | null {
  switch (item.autoDetectKey) {
    case 'seki_macro':
      return 'SEKI BI T-1';
    case 'damodaran_erp_crp':
      return 'Damodaran T-1';
    case 'seki_industry':
      return 'SEKI VII.2 T-1';
    case 'damodaran_beta':
      return 'Damodaran Beta T-1';
    case 'identity_share_tx':
      return 'Identitas WP';
    case 'stage1_8a_historical':
      return 'Lampiran 8A (Tahap 1)';
    case 'stage3_proforma':
      return 'Pro-Forma (Tahap 3)';
    default:
      return null;
  }
}

export interface Se2ChecklistEvaluationSummary {
  category: Se2BusinessCategoryMeta;
  condition: Se2BusinessConditionItem;
  recommendedApproach: Se2ApproachName;
  selectedApproach: Se2ApproachName;
  approachAlignedWithMatrix: boolean;
  totalItems: number;
  checkedCount: number;
  completionPct: number;
  checkedByGroup: {
    macro: string[];
    industry: string[];
    object: string[];
  };
  missingByGroup: {
    macro: string[];
    industry: string[];
    object: string[];
  };
  notes: string;
}

export function evaluateSe2ChecklistSummary(
  state?: Se2BusinessClassificationState
): Se2ChecklistEvaluationSummary {
  const effective = state ?? getDefaultSe2Classification();
  const category = getSe2CategoryById(effective.categoryId);
  const condition = getSe2Condition(effective.categoryId, effective.conditionNumber);
  const allItems = getAllDataItemsForCondition(condition);

  const checkedByGroup = { macro: [] as string[], industry: [] as string[], object: [] as string[] };
  const missingByGroup = { macro: [] as string[], industry: [] as string[], object: [] as string[] };

  for (const item of allItems) {
    if (effective.checklist?.[item.id]) {
      checkedByGroup[item.group].push(item.label);
    } else {
      missingByGroup[item.group].push(item.label);
    }
  }

  const checkedCount =
    checkedByGroup.macro.length + checkedByGroup.industry.length + checkedByGroup.object.length;
  const totalItems = allItems.length;
  const completionPct = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;

  return {
    category,
    condition,
    recommendedApproach: condition.recommendedApproach,
    selectedApproach: effective.selectedApproach ?? condition.recommendedApproach,
    approachAlignedWithMatrix:
      (effective.selectedApproach ?? condition.recommendedApproach) ===
      condition.recommendedApproach,
    totalItems,
    checkedCount,
    completionPct,
    checkedByGroup,
    missingByGroup,
    notes: effective.notes ?? '',
  };
}
