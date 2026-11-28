import { EXACT_SEKI_VII1_ROWS } from './sekiVII1Data';

export interface KluLookupResult {
  code: string;
  description: string;
  sekiSectorId: number;
  sekiSectorName: string;
  damodaranSector: string;
  isExactMatch: boolean;
}

interface RawKluMapping {
  description: string;
  sekiSectorId: number;
  damodaranSector: string;
}

/**
 * Kamus Lengkap Kode KLU (Klasifikasi Lapangan Usaha DJP / KBLI 2020) 5 Digit di Indonesia
 * Terpetakan secara akurat ke:
 * 1. Deskripsi Sektor Industri Resmi (KLU DJP / KBLI)
 * 2. Sektor Lapangan Usaha SEKI Tabel VII.1 Bank Indonesia (No. 1 s.d. 61)
 * 3. Sektor Industri Damodaran (Global Industry Beta & ERP Dataset)
 */
export const KLU_5DIGIT_DICTIONARY: Record<string, RawKluMapping> = {
  // =========================================================================
  // A. PERTANIAN, KEHUTANAN, DAN PERIKANAN (SEKI No. 1 - 9)
  // =========================================================================
  '01111': {
    description: 'Pertanian Jagung',
    sekiSectorId: 3,
    damodaranSector: 'Farming/Agriculture',
  },
  '01112': {
    description: 'Pertanian Gandum dan Serealia Lainnya',
    sekiSectorId: 3,
    damodaranSector: 'Farming/Agriculture',
  },
  '01113': {
    description: 'Pertanian Kedelai dan Kacang-kacangan',
    sekiSectorId: 3,
    damodaranSector: 'Farming/Agriculture',
  },
  '01121': {
    description: 'Pertanian Padi Hibrida dan Inbrida',
    sekiSectorId: 3,
    damodaranSector: 'Farming/Agriculture',
  },
  '01122': {
    description: 'Pertanian Padi Lainnya',
    sekiSectorId: 3,
    damodaranSector: 'Farming/Agriculture',
  },
  '01131': {
    description: 'Pertanian Hortikultura Sayuran Daun dan Buah',
    sekiSectorId: 4,
    damodaranSector: 'Farming/Agriculture',
  },
  '01140': {
    description: 'Perkebunan Tebu',
    sekiSectorId: 5,
    damodaranSector: 'Farming/Agriculture',
  },
  '01150': {
    description: 'Perkebunan Tembakau',
    sekiSectorId: 5,
    damodaranSector: 'Tobacco',
  },
  '01261': {
    description: 'Perkebunan Buah Kelapa',
    sekiSectorId: 5,
    damodaranSector: 'Farming/Agriculture',
  },
  '01262': {
    description: 'Perkebunan Buah Kelapa Sawit',
    sekiSectorId: 5,
    damodaranSector: 'Farming/Agriculture',
  },
  '01270': {
    description: 'Perkebunan Tanaman Kopi, Teh, dan Kakao',
    sekiSectorId: 5,
    damodaranSector: 'Farming/Agriculture',
  },
  '01281': {
    description: 'Perkebunan Lada, Cengkeh, dan Tanaman Rempah',
    sekiSectorId: 5,
    damodaranSector: 'Farming/Agriculture',
  },
  '01291': {
    description: 'Perkebunan Karet dan Tanaman Penghasil Getah',
    sekiSectorId: 5,
    damodaranSector: 'Farming/Agriculture',
  },
  '01411': {
    description: 'Pembibitan dan Budidaya Sapi Potong',
    sekiSectorId: 6,
    damodaranSector: 'Farming/Agriculture',
  },
  '01461': {
    description: 'Budidaya Ayam Ras Pedaging (Broiler)',
    sekiSectorId: 6,
    damodaranSector: 'Farming/Agriculture',
  },
  '01462': {
    description: 'Budidaya Ayam Ras Petelur (Layer)',
    sekiSectorId: 6,
    damodaranSector: 'Farming/Agriculture',
  },
  '01611': {
    description: 'Jasa Pengolahan Lahan dan Penunjang Pertanian',
    sekiSectorId: 7,
    damodaranSector: 'Farming/Agriculture',
  },
  '02111': {
    description: 'Pengusahaan Hutan Tanaman Industri (HTI)',
    sekiSectorId: 8,
    damodaranSector: 'Paper/Forest Products',
  },
  '02201': {
    description: 'Pemanfaatan dan Penebangan Kayu Hutan Alam',
    sekiSectorId: 8,
    damodaranSector: 'Paper/Forest Products',
  },
  '03111': {
    description: 'Penangkapan Pisces/Ikan Bersirip di Laut',
    sekiSectorId: 9,
    damodaranSector: 'Farming/Agriculture',
  },
  '03211': {
    description: 'Pembesaran dan Budidaya Ikan Laut / Tambak Udang',
    sekiSectorId: 9,
    damodaranSector: 'Farming/Agriculture',
  },
  '03221': {
    description: 'Pembesaran Ikan Air Tawar di Kolam',
    sekiSectorId: 9,
    damodaranSector: 'Farming/Agriculture',
  },

  // =========================================================================
  // B. PERTAMBANGAN DAN PENGGALIAN (SEKI No. 10 - 14)
  // =========================================================================
  '05100': {
    description: 'Pertambangan Batu Bara',
    sekiSectorId: 12,
    damodaranSector: 'Coal & Related Energy',
  },
  '05101': {
    description: 'Pertambangan Batu Bara dan Penggalian Gambut',
    sekiSectorId: 12,
    damodaranSector: 'Coal & Related Energy',
  },
  '05200': {
    description: 'Pertambangan Lignit',
    sekiSectorId: 12,
    damodaranSector: 'Coal & Related Energy',
  },
  '06100': {
    description: 'Pertambangan Minyak Bumi',
    sekiSectorId: 11,
    damodaranSector: 'Oil/Gas (Production and Exploration)',
  },
  '06201': {
    description: 'Pertambangan Gas Alam',
    sekiSectorId: 11,
    damodaranSector: 'Oil/Gas (Production and Exploration)',
  },
  '06202': {
    description: 'Pengusahaan Tenaga Panas Bumi (Geothermal)',
    sekiSectorId: 11,
    damodaranSector: 'Green & Renewable Energy',
  },
  '07101': {
    description: 'Pertambangan Pasir Besi dan Bijih Besi',
    sekiSectorId: 13,
    damodaranSector: 'Metals & Mining',
  },
  '07291': {
    description: 'Pertambangan Bijih Timah',
    sekiSectorId: 13,
    damodaranSector: 'Metals & Mining',
  },
  '07293': {
    description: 'Pertambangan Bijih Bauksit / Aluminium',
    sekiSectorId: 13,
    damodaranSector: 'Metals & Mining',
  },
  '07294': {
    description: 'Pertambangan Bijih Tembaga',
    sekiSectorId: 13,
    damodaranSector: 'Metals & Mining',
  },
  '07295': {
    description: 'Pertambangan Bijih Nikel',
    sekiSectorId: 13,
    damodaranSector: 'Metals & Mining',
  },
  '07301': {
    description: 'Pertambangan Emas dan Perak',
    sekiSectorId: 13,
    damodaranSector: 'Precious Metals',
  },
  '08101': {
    description: 'Penggalian Batu Hias dan Batu Bangunan (Andesit/Granit)',
    sekiSectorId: 14,
    damodaranSector: 'Metals & Mining',
  },
  '08102': {
    description: 'Penggalian Batu Kapur / Gamping',
    sekiSectorId: 14,
    damodaranSector: 'Building Materials',
  },
  '08104': {
    description: 'Penggalian Pasir dan Kerikil',
    sekiSectorId: 14,
    damodaranSector: 'Building Materials',
  },
  '09100': {
    description: 'Aktivitas Penunjang Pertambangan Minyak Bumi dan Gas Alam',
    sekiSectorId: 11,
    damodaranSector: 'Oilfield Svcs/Equip.',
  },
  '09900': {
    description: 'Aktivitas Penunjang Pertambangan dan Penggalian Lainnya (Kontraktor Tambang)',
    sekiSectorId: 12,
    damodaranSector: 'Metals & Mining',
  },

  // =========================================================================
  // C. INDUSTRI PENGOLAHAN / MANUFAKTUR (SEKI No. 15 - 31)
  // =========================================================================
  '10130': {
    description: 'Industri Pengolahan dan Pengawetan Produk Daging dan الدواجن/Unggas',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10211': {
    description: 'Industri Penggaraman, Pengeringan, dan Pembekuan Ikan',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10311': {
    description: 'Industri Pengolahan dan Pengawetan Buah-buahan dan Sayuran',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10411': {
    description: 'Industri Minyak Mentah dan Lemak Nabati',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10431': {
    description: 'Industri Minyak Mentah Kelapa Sawit (Crude Palm Oil / CPO)',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10432': {
    description: 'Industri Minyak Goreng Kelapa Sawit (Refined Palm Oil)',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10510': {
    description: 'Industri Pengolahan Susu Segar dan Krim',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10611': {
    description: 'Industri Penggilingan Gandum dan Tepung Terigu',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10631': {
    description: 'Industri Penggilingan Padi dan Penyosohan Beras',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10710': {
    description: 'Industri Produk Roti dan Kue',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10721': {
    description: 'Industri Gula Pasir dan Rafinasi',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10731': {
    description: 'Industri Kakao dan Cokelat',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10740': {
    description: 'Industri Makaroni, Mie, dan Produk Sejenisnya',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10761': {
    description: 'Industri Pengolahan Kopi dan Teh',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10771': {
    description: 'Industri Kecap, Saus, dan Bumbu Masak',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10799': {
    description: 'Industri Pengolahan Makanan & Minuman (Produk Makanan Lainnya)',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '10801': {
    description: 'Industri Ransum dan Pakan Ternak',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '11010': {
    description: 'Industri Minuman Beralkohol',
    sekiSectorId: 17,
    damodaranSector: 'Beverage (Alcoholic)',
  },
  '11040': {
    description: 'Industri Minuman Ringan (Soft Drink)',
    sekiSectorId: 17,
    damodaranSector: 'Beverage (Soft)',
  },
  '11051': {
    description: 'Industri Air Kemasan dan Air Mineral',
    sekiSectorId: 17,
    damodaranSector: 'Beverage (Soft)',
  },
  '12011': {
    description: 'Industri Sigaret Kretek Tangan (SKT) dan Mesin (SKM)',
    sekiSectorId: 18,
    damodaranSector: 'Tobacco',
  },
  '12012': {
    description: 'Industri Rokok Putih dan Produk Tembakau Lainnya',
    sekiSectorId: 18,
    damodaranSector: 'Tobacco',
  },
  '13111': {
    description: 'Industri Pemintalan Benang Tekstil',
    sekiSectorId: 19,
    damodaranSector: 'Apparel',
  },
  '13121': {
    description: 'Industri Pertenunan Kain Tekstil',
    sekiSectorId: 19,
    damodaranSector: 'Apparel',
  },
  '13132': {
    description: 'Industri Pencelupan dan Penyempurnaan Kain',
    sekiSectorId: 19,
    damodaranSector: 'Apparel',
  },
  '14111': {
    description: 'Industri Pakaian Jadi (Konveksi / Garmen) dari Tekstil',
    sekiSectorId: 19,
    damodaranSector: 'Apparel',
  },
  '15111': {
    description: 'Industri Pengawetan dan Penyamakan Kulit',
    sekiSectorId: 20,
    damodaranSector: 'Shoe',
  },
  '15201': {
    description: 'Industri Alas Kaki dan Sepatu untuk Keperluan Sehari-hari',
    sekiSectorId: 20,
    damodaranSector: 'Shoe',
  },
  '16101': {
    description: 'Industri Penggergajian dan Pengawetan Kayu',
    sekiSectorId: 21,
    damodaranSector: 'Paper/Forest Products',
  },
  '16211': {
    description: 'Industri Kayu Lapis (Plywood) dan Veneer',
    sekiSectorId: 21,
    damodaranSector: 'Paper/Forest Products',
  },
  '17011': {
    description: 'Industri Bubur Kertas (Pulp) dan Kertas Budaya',
    sekiSectorId: 22,
    damodaranSector: 'Paper/Forest Products',
  },
  '17022': {
    description: 'Industri Kemasan dan Kotak dari Kertas dan Karton',
    sekiSectorId: 22,
    damodaranSector: 'Packaging & Container',
  },
  '18111': {
    description: 'Industri Pencetakan Umum dan Komersial',
    sekiSectorId: 22,
    damodaranSector: 'Publishing & Newspapers',
  },
  '19100': {
    description: 'Industri Produk dari Batu Bara (Briket / Kokas)',
    sekiSectorId: 16,
    damodaranSector: 'Coal & Related Energy',
  },
  '19211': {
    description: 'Industri Bahan Bakar dan Pengilangan Minyak dan Gas Bumi',
    sekiSectorId: 16,
    damodaranSector: 'Oil/Gas (Integrated)',
  },
  '20111': {
    description: 'Industri Kimia Dasar Anorganik dan Gas Industri',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Basic)',
  },
  '20114': {
    description: 'Industri Kimia Dasar Organik yang Bersumber dari Minyak Bumi dan Gas',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Basic)',
  },
  '20122': {
    description: 'Industri Pupuk Buatan dan Senyawa Nitrogen',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Basic)',
  },
  '20131': {
    description: 'Industri Damar Buatan (Resin Sintetis) dan Bahan Baku Plastik',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Specialty)',
  },
  '20211': {
    description: 'Industri Bahan Baku Pemberantas Hama (Pestisida & Agrokimia)',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Specialty)',
  },
  '20221': {
    description: 'Industri Cat, Pernis, dan Tinta Cetak',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Specialty)',
  },
  '20231': {
    description: 'Industri Sabun, Deterjen, dan Bahan Pembersih Rumah Tangga',
    sekiSectorId: 23,
    damodaranSector: 'Household Products',
  },
  '20232': {
    description: 'Industri Kosmetik, Parfum, dan Produk Perawatan Diri',
    sekiSectorId: 23,
    damodaranSector: 'Household Products',
  },
  '20299': {
    description: 'Industri Barang Kimia Lainnya',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Diversified)',
  },
  '21011': {
    description: 'Industri Bahan Farmasi untuk Manusia',
    sekiSectorId: 23,
    damodaranSector: 'Drugs (Pharmaceutical)',
  },
  '21012': {
    description: 'Industri Produk Farmasi dan Obat-obatan untuk Manusia',
    sekiSectorId: 23,
    damodaranSector: 'Drugs (Pharmaceutical)',
  },
  '21022': {
    description: 'Industri Produk Obat Tradisional dan Jamu',
    sekiSectorId: 23,
    damodaranSector: 'Drugs (Pharmaceutical)',
  },
  '22111': {
    description: 'Industri Ban Luar dan Ban Dalam Kendaraan',
    sekiSectorId: 24,
    damodaranSector: 'Rubber& Tires',
  },
  '22122': {
    description: 'Industri Karet Remah (Crumb Rubber)',
    sekiSectorId: 24,
    damodaranSector: 'Rubber& Tires',
  },
  '22210': {
    description: 'Industri Barang dari Plastik untuk Bangunan (Pipa PVC, Profil)',
    sekiSectorId: 24,
    damodaranSector: 'Building Materials',
  },
  '22220': {
    description: 'Industri Barang dari Plastik untuk Pengemasan',
    sekiSectorId: 24,
    damodaranSector: 'Packaging & Container',
  },
  '23111': {
    description: 'Industri Kaca Lembaran dan Kemasan Kaca',
    sekiSectorId: 25,
    damodaranSector: 'Packaging & Container',
  },
  '23921': {
    description: 'Industri Bahan Bangunan dari Tanah Liat dan Keramik',
    sekiSectorId: 25,
    damodaranSector: 'Building Materials',
  },
  '23941': {
    description: 'Industri Semen dan Kapur',
    sekiSectorId: 25,
    damodaranSector: 'Building Materials',
  },
  '23953': {
    description: 'Industri Barang dari Semen dan Beton Siap Pakai (Ready Mix)',
    sekiSectorId: 25,
    damodaranSector: 'Construction Supplies',
  },
  '24101': {
    description: 'Industri Besi dan Baja Dasar (Iron and Steel Making)',
    sekiSectorId: 26,
    damodaranSector: 'Steel',
  },
  '24102': {
    description: 'Industri Penggilingan Baja (Steel Rolling Mill)',
    sekiSectorId: 26,
    damodaranSector: 'Steel',
  },
  '24201': {
    description: 'Industri Pembuatan dan Pemurnian Logam Mulia & Smelter Non-Besi',
    sekiSectorId: 26,
    damodaranSector: 'Metals & Mining',
  },
  '25111': {
    description: 'Industri Barang dari Logam Siap Pasang untuk Bangunan (Konstruksi Baja)',
    sekiSectorId: 27,
    damodaranSector: 'Construction Supplies',
  },
  '25999': {
    description: 'Industri Barang Logam Lainnya',
    sekiSectorId: 27,
    damodaranSector: 'Machinery',
  },
  '26120': {
    description: 'Industri Semikonduktor dan Komponen Elektronik Lainnya',
    sekiSectorId: 27,
    damodaranSector: 'Semiconductor',
  },
  '26210': {
    description: 'Industri Komputer dan Perlengkapan Komputer',
    sekiSectorId: 27,
    damodaranSector: 'Computers/Peripherals',
  },
  '26320': {
    description: 'Industri Peralatan Telepon dan Komunikasi',
    sekiSectorId: 27,
    damodaranSector: 'Telecom. Equipment',
  },
  '26410': {
    description: 'Industri Televisi dan Peralatan Elektronik Konsumen',
    sekiSectorId: 27,
    damodaranSector: 'Electronics (Consumer & Office)',
  },
  '27111': {
    description: 'Industri Motor Listrik, Generator, dan Transformator',
    sekiSectorId: 27,
    damodaranSector: 'Electrical Equipment',
  },
  '27320': {
    description: 'Industri Kabel Listrik dan Elektronik',
    sekiSectorId: 27,
    damodaranSector: 'Electrical Equipment',
  },
  '27510': {
    description: 'Industri Peralatan Listrik Rumah Tangga',
    sekiSectorId: 27,
    damodaranSector: 'Household Products',
  },
  '28111': {
    description: 'Industri Mesin dan Turbin Penggunaan Umum',
    sekiSectorId: 28,
    damodaranSector: 'Machinery',
  },
  '28221': {
    description: 'Industri Mesin dan Peralatan Pertanian dan Kehutanan',
    sekiSectorId: 28,
    damodaranSector: 'Machinery',
  },
  '28240': {
    description: 'Industri Mesin Penambangan, Penggalian, dan Konstruksi',
    sekiSectorId: 28,
    damodaranSector: 'Machinery',
  },
  '29101': {
    description: 'Industri Kendaraan Bermotor Roda Empat atau Lebih',
    sekiSectorId: 29,
    damodaranSector: 'Auto & Truck',
  },
  '29200': {
    description: 'Industri Karoseri Kendaraan Bermotor dan Trailer',
    sekiSectorId: 29,
    damodaranSector: 'Auto & Truck',
  },
  '29300': {
    description: 'Industri Suku Cadang dan Aksesori Kendaraan Bermotor',
    sekiSectorId: 29,
    damodaranSector: 'Auto Parts',
  },
  '30111': {
    description: 'Industri Kapal dan Perahu',
    sekiSectorId: 29,
    damodaranSector: 'Shipbuilding & Marine',
  },
  '30300': {
    description: 'Industri Pesawat Terbang dan Komponennya',
    sekiSectorId: 29,
    damodaranSector: 'Aerospace/Defense',
  },
  '30911': {
    description: 'Industri Sepeda Motor Roda Dua dan Tiga',
    sekiSectorId: 29,
    damodaranSector: 'Auto & Truck',
  },
  '31001': {
    description: 'Industri Furnitur dari Kayu',
    sekiSectorId: 30,
    damodaranSector: 'Furn/Home Furnishings',
  },
  '31004': {
    description: 'Industri Furnitur dari Logam',
    sekiSectorId: 30,
    damodaranSector: 'Furn/Home Furnishings',
  },
  '32501': {
    description: 'Industri Peralatan Kedokteran dan Alat Kesehatan',
    sekiSectorId: 31,
    damodaranSector: 'Healthcare Products',
  },
  '33121': {
    description: 'Jasa Reparasi dan Pemasangan Mesin Industri',
    sekiSectorId: 31,
    damodaranSector: 'Machinery',
  },

  // =========================================================================
  // D. PENGADAAN LISTRIK DAN GAS (SEKI No. 32 - 34)
  // =========================================================================
  '35111': {
    description: 'Pembangkitan Tenaga Listrik (IPP / Power Plant)',
    sekiSectorId: 33,
    damodaranSector: 'Power',
  },
  '35112': {
    description: 'Transmisi dan Distribusi Tenaga Listrik',
    sekiSectorId: 33,
    damodaranSector: 'Power',
  },
  '35201': {
    description: 'Pengadaan dan Distribusi Gas Alam dan Buatan',
    sekiSectorId: 34,
    damodaranSector: 'Oil/Gas Distribution',
  },
  '35302': {
    description: 'Produksi Es dan Pengadaan Uap/Air Panas',
    sekiSectorId: 34,
    damodaranSector: 'Utility (General)',
  },

  // =========================================================================
  // E. PENGADAAN AIR DAN PENGELOLAAN LIMBAH (SEKI No. 35)
  // =========================================================================
  '36001': {
    description: 'Penampungan, Penjernihan, dan Penyaluran Air Minum',
    sekiSectorId: 35,
    damodaranSector: 'Utility (Water)',
  },
  '37021': {
    description: 'Pengelolaan dan Pengolahan Air Limbah',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },
  '38110': {
    description: 'Pengumpulan Limbah dan Sampah Tidak Berbahaya',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },
  '38220': {
    description: 'Pengelolaan dan Pembuangan Limbah Berbahaya (B3)',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },
  '38301': {
    description: 'Pemulihan Material dan Daur Ulang Barang Logam/Bukan Logam',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },

  // =========================================================================
  // F. KONSTRUKSI (SEKI No. 36)
  // =========================================================================
  '41011': {
    description: 'Konstruksi Gedung Hunian / Perumahan',
    sekiSectorId: 36,
    damodaranSector: 'Homebuilding',
  },
  '41012': {
    description: 'Konstruksi Gedung Perkantoran',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '41013': {
    description: 'Konstruksi Gedung Industri dan Pabrik',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '41014': {
    description: 'Konstruksi Gedung Perbelanjaan dan Komersial',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '42101': {
    description: 'Konstruksi Bangunan Sipil Jalan dan Jalan Tol',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '42102': {
    description: 'Konstruksi Bangunan Sipil Jembatan, Jalan Layang, dan Underpass',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '42201': {
    description: 'Konstruksi Jaringan Irigasi, Komunikasi, dan Limbah',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '42911': {
    description: 'Konstruksi Bangunan Prasarana Sumber Daya Air dan Pelabuhan',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '43120': {
    description: 'Penyiapan Lahan Konstruksi dan Pematangan Tanah',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '43211': {
    description: 'Instalasi Listrik, Mekanikal, dan Telekomunikasi Bangunan',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },

  // =========================================================================
  // G. PERDAGANGAN BESAR DAN ECERAN; REPARASI MOBIL & MOTOR (SEKI No. 37 - 39)
  // =========================================================================
  '45101': {
    description: 'Perdagangan Besar Mobil Baru',
    sekiSectorId: 38,
    damodaranSector: 'Retail (Automotive)',
  },
  '45103': {
    description: 'Perdagangan Eceran Mobil Baru dan Bekas',
    sekiSectorId: 38,
    damodaranSector: 'Retail (Automotive)',
  },
  '45201': {
    description: 'Reparasi dan Perawatan Mobil',
    sekiSectorId: 38,
    damodaranSector: 'Retail (Automotive)',
  },
  '45301': {
    description: 'Perdagangan Besar Suku Cadang dan Aksesori Mobil',
    sekiSectorId: 38,
    damodaranSector: 'Auto Parts',
  },
  '45401': {
    description: 'Perdagangan Besar dan Eceran Sepeda Motor serta Suku Cadangnya',
    sekiSectorId: 38,
    damodaranSector: 'Retail (Automotive)',
  },
  '46100': {
    description: 'Perdagangan Besar Atas Dasar Balas Jasa (Fee) atau Kontrak',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Distributors)',
  },
  '46201': {
    description: 'Perdagangan Besar Padi, Palawija, dan Hasil Pertanian',
    sekiSectorId: 39,
    damodaranSector: 'Food Wholesalers',
  },
  '46202': {
    description: 'Perdagangan Besar Buah Mengandung Minyak (Kelapa Sawit / Kopra)',
    sekiSectorId: 39,
    damodaranSector: 'Food Wholesalers',
  },
  '46311': {
    description: 'Perdagangan Besar Beras, Sayuran, dan Buah-buahan',
    sekiSectorId: 39,
    damodaranSector: 'Food Wholesalers',
  },
  '46321': {
    description: 'Perdagangan Besar Daging, Hasil Olahan Daging, dan Perikanan',
    sekiSectorId: 39,
    damodaranSector: 'Food Wholesalers',
  },
  '46331': {
    description: 'Perdagangan Besar Gula, Cokelat, dan Kembang Gula',
    sekiSectorId: 39,
    damodaranSector: 'Food Wholesalers',
  },
  '46339': {
    description: 'Perdagangan Besar Makanan dan Minuman Lainnya',
    sekiSectorId: 39,
    damodaranSector: 'Food Wholesalers',
  },
  '46411': {
    description: 'Perdagangan Besar Tekstil, Pakaian Jadi, dan Alas Kaki',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Distributors)',
  },
  '46441': {
    description: 'Perdagangan Besar Obat Farmasi dan Alat Kesehatan',
    sekiSectorId: 39,
    damodaranSector: 'Healthcare Products',
  },
  '46491': {
    description: 'Perdagangan Besar Peralatan dan Perlengkapan Rumah Tangga',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Distributors)',
  },
  '46511': {
    description: 'Perdagangan Besar Komputer, Perlengkapan Komputer, dan Piranti Lunak',
    sekiSectorId: 39,
    damodaranSector: 'Computers/Peripherals',
  },
  '46521': {
    description: 'Perdagangan Besar Suku Cadang Elektronik dan Peralatan Telekomunikasi',
    sekiSectorId: 39,
    damodaranSector: 'Electronics (General)',
  },
  '46591': {
    description: 'Perdagangan Besar Mesin Kantor, Industri, Pertambangan, dan Konstruksi',
    sekiSectorId: 39,
    damodaranSector: 'Machinery',
  },
  '46610': {
    description: 'Perdagangan Besar Bahan Bakar Padat, Cair, dan Gas (BBM & Batubara)',
    sekiSectorId: 39,
    damodaranSector: 'Oil/Gas Distribution',
  },
  '46620': {
    description: 'Perdagangan Besar Logam dan Bijih Logam',
    sekiSectorId: 39,
    damodaranSector: 'Metals & Mining',
  },
  '46631': {
    description: 'Perdagangan Besar Barang Logam untuk Bahan Konstruksi',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Building Supply)',
  },
  '46638': {
    description: 'Perdagangan Besar Berbagai Macam Material Bangunan',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Building Supply)',
  },
  '46651': {
    description: 'Perdagangan Besar Bahan dan Barang Kimia Dasar',
    sekiSectorId: 39,
    damodaranSector: 'Chemical (Basic)',
  },
  '46652': {
    description: 'Perdagangan Besar Pupuk dan Produk Agrokimia',
    sekiSectorId: 39,
    damodaranSector: 'Chemical (Specialty)',
  },
  '46900': {
    description: 'Perdagangan Besar Berbagai Macam Barang (General Trading)',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Distributors)',
  },
  '47111': {
    description: 'Perdagangan Eceran Berbagai Macam Barang (Supermarket / Minimarket)',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Grocery and Food)',
  },
  '47191': {
    description: 'Perdagangan Eceran Toserba (Department Store)',
    sekiSectorId: 39,
    damodaranSector: 'Retail (General)',
  },
  '47211': {
    description: 'Perdagangan Eceran Khusus Makanan, Minuman, dan Hasil Pertanian',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Grocery and Food)',
  },
  '47301': {
    description: 'Perdagangan Eceran Bahan Bakar Kendaraan di SPBU',
    sekiSectorId: 39,
    damodaranSector: 'Oil/Gas Distribution',
  },
  '47521': {
    description: 'Perdagangan Eceran Bahan Konstruksi dan Barang Besi/Bangunan',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Building Supply)',
  },
  '47711': {
    description: 'Perdagangan Eceran Pakaian, Alas Kaki, dan Pelengkap Busana',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Special Lines)',
  },
  '47721': {
    description: 'Perdagangan Eceran Barang Farmasi dan Obat di Apotek',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Special Lines)',
  },
  '47911': {
    description: 'Perdagangan Eceran Melalui Media / Internet (E-Commerce)',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Online)',
  },

  // =========================================================================
  // H. TRANSPORTASI DAN PERGUDANGAN (SEKI No. 40 - 46)
  // =========================================================================
  '49110': {
    description: 'Angkutan Jalan Rel untuk Penumpang dan Barang',
    sekiSectorId: 41,
    damodaranSector: 'Transportation (Railroads)',
  },
  '49211': {
    description: 'Angkutan Bus Antar Kota dan Angkutan Darat Penumpang',
    sekiSectorId: 42,
    damodaranSector: 'Transportation',
  },
  '49421': {
    description: 'Angkutan Taksi dan Angkutan Sewa Khusus',
    sekiSectorId: 42,
    damodaranSector: 'Transportation',
  },
  '49431': {
    description: 'Angkutan Bermotor untuk Barang Umum (Trucking & Hauling)',
    sekiSectorId: 42,
    damodaranSector: 'Trucking',
  },
  '49432': {
    description: 'Angkutan Bermotor untuk Barang Khusus (Tangki BBM, Alat Berat, Kontainer)',
    sekiSectorId: 42,
    damodaranSector: 'Trucking',
  },
  '50111': {
    description: 'Angkutan Laut Dalam Negeri untuk Penumpang',
    sekiSectorId: 43,
    damodaranSector: 'Shipbuilding & Marine',
  },
  '50131': {
    description: 'Angkutan Laut Dalam Negeri untuk Barang Umum (Pelayaran & Tongkang)',
    sekiSectorId: 43,
    damodaranSector: 'Shipbuilding & Marine',
  },
  '50141': {
    description: 'Angkutan Laut Luar Negeri untuk Barang',
    sekiSectorId: 43,
    damodaranSector: 'Shipbuilding & Marine',
  },
  '50211': {
    description: 'Angkutan Sungai, Danau, dan Penyeberangan (Feri)',
    sekiSectorId: 44,
    damodaranSector: 'Transportation',
  },
  '51101': {
    description: 'Angkutan Udara Niaga Berjadwal untuk Penumpang',
    sekiSectorId: 45,
    damodaranSector: 'Air Transport',
  },
  '51201': {
    description: 'Angkutan Udara Niaga untuk Kargo',
    sekiSectorId: 45,
    damodaranSector: 'Air Transport',
  },
  '52101': {
    description: 'Pergudangan dan Penyimpanan (Transportasi & Pergudangan Terintegrasi)',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '52102': {
    description: 'Aktivitas Cold Storage (Gudang Pendingin)',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '52211': {
    description: 'Jasa Pengelolaan Terminal Darat dan Jalan Tol',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '52221': {
    description: 'Jasa Kepelabuhanan Laut dan Bongkar Muat (Stevedoring)',
    sekiSectorId: 46,
    damodaranSector: 'Shipbuilding & Marine',
  },
  '52240': {
    description: 'Penanganan Kargo (Bongkar Muat Barang)',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '52291': {
    description: 'Jasa Pengurusan Transportasi (JPT / Freight Forwarding)',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '53201': {
    description: 'Aktivitas Kurir dan Ekspedisi Swasta',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },

  // =========================================================================
  // I. PENYEDIAAN AKOMODASI DAN MAKAN MINUM (SEKI No. 47 - 49)
  // =========================================================================
  '55110': {
    description: 'Penyediaan Akomodasi Hotel Bintang',
    sekiSectorId: 48,
    damodaranSector: 'Hotel/Gaming',
  },
  '55120': {
    description: 'Penyediaan Akomodasi Hotel Melati',
    sekiSectorId: 48,
    damodaranSector: 'Hotel/Gaming',
  },
  '55193': {
    description: 'Penyediaan Akomodasi Vila dan Apartemen Hotel',
    sekiSectorId: 48,
    damodaranSector: 'Hotel/Gaming',
  },
  '56101': {
    description: 'Restoran dan Rumah Makan',
    sekiSectorId: 49,
    damodaranSector: 'Restaurant/Dining',
  },
  '56210': {
    description: 'Jasa Boga untuk Suatu Event Tertentu (Event Catering)',
    sekiSectorId: 49,
    damodaranSector: 'Restaurant/Dining',
  },
  '56290': {
    description: 'Penyediaan Jasa Boga Periode Tertentu (Industrial Catering)',
    sekiSectorId: 49,
    damodaranSector: 'Restaurant/Dining',
  },
  '56303': {
    description: 'Rumah Minum / Kafe dan Kedai Kopi',
    sekiSectorId: 49,
    damodaranSector: 'Restaurant/Dining',
  },

  // =========================================================================
  // J. INFORMASI DAN KOMUNIKASI (SEKI No. 50)
  // =========================================================================
  '58110': {
    description: 'Penerbitan Buku, Direktori, dan Majalah',
    sekiSectorId: 50,
    damodaranSector: 'Publishing & Newspapers',
  },
  '58130': {
    description: 'Penerbitan Surat Kabar, Jurnal, dan Buletin',
    sekiSectorId: 50,
    damodaranSector: 'Publishing & Newspapers',
  },
  '58200': {
    description: 'Penerbitan Piranti Lunak (Software Publishing)',
    sekiSectorId: 50,
    damodaranSector: 'Software (System & Application)',
  },
  '59111': {
    description: 'Aktivitas Produksi Film, Video, dan Program Televisi',
    sekiSectorId: 50,
    damodaranSector: 'Entertainment',
  },
  '60201': {
    description: 'Aktivitas Penyiaran dan Pemrograman Televisi',
    sekiSectorId: 50,
    damodaranSector: 'Broadcasting',
  },
  '61100': {
    description: 'Aktivitas Telekomunikasi dengan Kabel dan Serat Optik',
    sekiSectorId: 50,
    damodaranSector: 'Telecom. Services',
  },
  '61200': {
    description: 'Aktivitas Telekomunikasi Tanpa Kabel (Seluler & Nirkabel)',
    sekiSectorId: 50,
    damodaranSector: 'Telecom (Wireless)',
  },
  '61921': {
    description: 'Internet Service Provider (ISP) dan Jasa Nilai Tambah Telekomunikasi',
    sekiSectorId: 50,
    damodaranSector: 'Telecom. Services',
  },
  '62011': {
    description: 'Aktivitas Pengembangan Video Game dan Hiburan Digital',
    sekiSectorId: 50,
    damodaranSector: 'Software (Entertainment)',
  },
  '62012': {
    description: 'Aktivitas Pengembangan Aplikasi Perdagangan Melalui Internet (E-Commerce App)',
    sekiSectorId: 50,
    damodaranSector: 'Software (Internet)',
  },
  '62019': {
    description: 'Aktivitas Pemrograman Komputer dan Pengembangan Sistem Aplikasi Lainnya',
    sekiSectorId: 50,
    damodaranSector: 'Software (System & Application)',
  },
  '62029': {
    description: 'Aktivitas Konsultasi Komputer dan Manajemen Fasilitas TI',
    sekiSectorId: 50,
    damodaranSector: 'Computer Services',
  },
  '63111': {
    description: 'Aktivitas Pengolahan Data, Hosting, dan Data Center',
    sekiSectorId: 50,
    damodaranSector: 'Information Services',
  },
  '63122': {
    description: 'Portal Web dan Platform Digital Komersial (Marketplace)',
    sekiSectorId: 50,
    damodaranSector: 'Software (Internet)',
  },

  // =========================================================================
  // K. JASA KEUANGAN DAN ASURANSI (SEKI No. 51 - 55)
  // =========================================================================
  '64121': {
    description: 'Bank Umum Konvensional',
    sekiSectorId: 52,
    damodaranSector: 'Bank (Money Center)',
  },
  '64122': {
    description: 'Bank Umum Syariah',
    sekiSectorId: 52,
    damodaranSector: 'Banks (Regional)',
  },
  '64131': {
    description: 'Bank Perkreditan Rakyat (BPR)',
    sekiSectorId: 52,
    damodaranSector: 'Banks (Regional)',
  },
  '64200': {
    description: 'Aktivitas Perusahaan Holding (Investment Holding Company)',
    sekiSectorId: 54,
    damodaranSector: 'Investments & Asset Management',
  },
  '64300': {
    description: 'Trust, Pembiayaan, dan Entitas Keuangan Sejenis',
    sekiSectorId: 54,
    damodaranSector: 'Investments & Asset Management',
  },
  '64911': {
    description: 'Perusahaan Pembiayaan (Multifinance & Sewa Guna Usaha)',
    sekiSectorId: 54,
    damodaranSector: 'Financial Svcs. (Non-bank & Insurance)',
  },
  '64951': {
    description: 'Layanan Pinjam Meminjam Uang Berbasis Teknologi Informasi (Fintech P2P)',
    sekiSectorId: 54,
    damodaranSector: 'Financial Svcs. (Non-bank & Insurance)',
  },
  '64991': {
    description: 'Perusahaan Modal Ventura dan Jasa Keuangan Lainnya',
    sekiSectorId: 54,
    damodaranSector: 'Financial Svcs. (Non-bank & Insurance)',
  },
  '65111': {
    description: 'Asuransi Jiwa',
    sekiSectorId: 53,
    damodaranSector: 'Insurance (Life)',
  },
  '65121': {
    description: 'Asuransi Umum dan Kerugian',
    sekiSectorId: 53,
    damodaranSector: 'Insurance (Prop/Cas.)',
  },
  '65201': {
    description: 'Reasuransi',
    sekiSectorId: 53,
    damodaranSector: 'Reinsurance',
  },
  '65301': {
    description: 'Dana Pensiun',
    sekiSectorId: 53,
    damodaranSector: 'Insurance (General)',
  },
  '66121': {
    description: 'Perantara Pedagang Efek dan Penjamin Emisi Efek (Sekuritas)',
    sekiSectorId: 55,
    damodaranSector: 'Brokerage & Investment Banking',
  },
  '66301': {
    description: 'Manajer Investasi dan Pengelolaan Dana',
    sekiSectorId: 55,
    damodaranSector: 'Investments & Asset Management',
  },

  // =========================================================================
  // L. REAL ESTAT (SEKI No. 56)
  // =========================================================================
  '68111': {
    description: 'Real Estat yang Dimiliki Sendiri atau Disewa (Pengembang Properti & Gedung)',
    sekiSectorId: 56,
    damodaranSector: 'Real Estate (Development)',
  },
  '68112': {
    description: 'Penyewaan Venue, Gedung Perkantoran, dan Pusat Perbelanjaan',
    sekiSectorId: 56,
    damodaranSector: 'Real Estate (Operations & Services)',
  },
  '68120': {
    description: 'Kawasan Pariwisata dan Kawasan Industri Terpadu',
    sekiSectorId: 56,
    damodaranSector: 'Real Estate (General/Diversified)',
  },
  '68200': {
    description: 'Real Estat Atas Dasar Balas Jasa (Fee) atau Kontrak (Agen & Manajemen Properti)',
    sekiSectorId: 56,
    damodaranSector: 'Real Estate (Operations & Services)',
  },

  // =========================================================================
  // M & N. JASA PROFESIONAL, ILMIAH, TEKNIS & JASA PERUSAHAAN (SEKI No. 57)
  // =========================================================================
  '69101': {
    description: 'Aktivitas Hukum dan Kantor Advokat/Konsultan Hukum',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '69201': {
    description: 'Aktivitas Akuntansi, Pembukuan, dan Pemeriksaan (KAP)',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '69202': {
    description: 'Aktivitas Konsultasi Pajak dan Penilai Bisnis (KJPP)',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '70100': {
    description: 'Aktivitas Kantor Pusat (Head Office Management)',
    sekiSectorId: 57,
    damodaranSector: 'Diversified',
  },
  '70209': {
    description: 'Aktivitas Konsultasi Manajemen Lainnya',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '71101': {
    description: 'Aktivitas Arsitektur dan Perencanaan Kota',
    sekiSectorId: 57,
    damodaranSector: 'Engineering/Construction',
  },
  '71102': {
    description: 'Aktivitas Keinsinyuran dan Konsultasi Teknis Rekayasa (Engineering)',
    sekiSectorId: 57,
    damodaranSector: 'Engineering/Construction',
  },
  '71202': {
    description: 'Jasa Pengujian Laboratorium dan Analisis Teknis',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '72101': {
    description: 'Penelitian dan Pengembangan Ilmu Pengetahuan Alam dan Teknologi',
    sekiSectorId: 57,
    damodaranSector: 'Drugs (Biotechnology)',
  },
  '73100': {
    description: 'Periklanan (Advertising Agency & Media Placement)',
    sekiSectorId: 57,
    damodaranSector: 'Advertising',
  },
  '73201': {
    description: 'Penelitian Pasar dan Jajak Pendapat Masyarakat',
    sekiSectorId: 57,
    damodaranSector: 'Information Services',
  },
  '77100': {
    description: 'Penyewaan dan Sewa Guna Usaha Tanpa Hak Opsi Mobil, Bus, dan Truk',
    sekiSectorId: 57,
    damodaranSector: 'Transportation',
  },
  '77392': {
    description: 'Penyewaan Mesin dan Peralatan Konstruksi, Pertambangan, dan Teknik Sipil',
    sekiSectorId: 57,
    damodaranSector: 'Machinery',
  },
  '78101': {
    description: 'Aktivitas Penyeleksian dan Penempatan Tenaga Kerja Dalam Negeri',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '78200': {
    description: 'Aktivitas Penyediaan Tenaga Kerja Waktu Tertentu (Outsourcing)',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '79121': {
    description: 'Aktivitas Biro Perjalanan Wisata (Tour & Travel)',
    sekiSectorId: 57,
    damodaranSector: 'Recreation',
  },
  '80100': {
    description: 'Aktivitas Keamanan Swasta (Jasa Satpam & Pengawalan)',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '81210': {
    description: 'Aktivitas Kebersihan Umum Bangunan dan Facility Management',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '82110': {
    description: 'Aktivitas Penyedia Gabungan Jasa Administrasi Kantor',
    sekiSectorId: 57,
    damodaranSector: 'Office Equipment & Services',
  },
  '82301': {
    description: 'Penyelenggara Pertemuan, Perjalanan Insentif, Konferensi dan Pameran (MICE)',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '82990': {
    description: 'Aktivitas Jasa Penunjang Usaha Lainnya',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },

  // =========================================================================
  // O, P, Q, R, S. PEMERINTAHAN, PENDIDIKAN, KESEHATAN, DAN JASA LAINNYA (SEKI No. 58 - 61)
  // =========================================================================
  '84111': {
    description: 'Administrasi Pemerintahan dan Kebijakan Ekonomi Umum',
    sekiSectorId: 58,
    damodaranSector: 'Business & Consumer Services',
  },
  '85121': {
    description: 'Pendidikan Dasar dan Menengah Swasta',
    sekiSectorId: 59,
    damodaranSector: 'Education',
  },
  '85321': {
    description: 'Pendidikan Tinggi Swasta (Universitas & Akademi)',
    sekiSectorId: 59,
    damodaranSector: 'Education',
  },
  '85491': {
    description: 'Jasa Pendidikan Manajemen, Perbankan, dan Pelatihan Kerja',
    sekiSectorId: 59,
    damodaranSector: 'Education',
  },
  '86103': {
    description: 'Aktivitas Rumah Sakit Swasta',
    sekiSectorId: 60,
    damodaranSector: 'Hospitals/Healthcare Facilities',
  },
  '86104': {
    description: 'Aktivitas Klinik Pratama dan Klinik Spesialis Swasta',
    sekiSectorId: 60,
    damodaranSector: 'Hospitals/Healthcare Facilities',
  },
  '86903': {
    description: 'Aktivitas Pelayanan Penunjang Kesehatan dan Laboratorium Medis',
    sekiSectorId: 60,
    damodaranSector: 'Healthcare Support Services',
  },
  '93111': {
    description: 'Pengelolaan Fasilitas Olahraga dan Kebugaran',
    sekiSectorId: 61,
    damodaranSector: 'Recreation',
  },
  '93211': {
    description: 'Taman Bertema atau Taman Hiburan dan Rekreasi',
    sekiSectorId: 61,
    damodaranSector: 'Recreation',
  },
  '95110': {
    description: 'Reparasi Komputer dan Peralatan Komunikasi',
    sekiSectorId: 61,
    damodaranSector: 'Computer Services',
  },
  '96111': {
    description: 'Aktivitas Pangkas Rambut, Salon Kecantikan, dan Spa',
    sekiSectorId: 61,
    damodaranSector: 'Business & Consumer Services',
  },
  '96200': {
    description: 'Aktivitas Binatu (Laundry & Dry Cleaning)',
    sekiSectorId: 61,
    damodaranSector: 'Business & Consumer Services',
  },
  '96999': {
    description: 'Aktivitas Jasa Perorangan Lainnya',
    sekiSectorId: 61,
    damodaranSector: 'Business & Consumer Services',
  },
};

/**
 * Fallback Golongan Pokok 2-Digit KBLI/KLU (01 s.d. 99)
 * Memastikan SETIAP kode KLU 5 digit yang diketik penilai tetap mendapatkan
 * deskripsi akurat serta rekomendasi SEKI VII.1 & Damodaran meskipun sub-kode spesifiknya
 * belum terdaftar secara eksplisit di kamus utama.
 */
export const KLU_2DIGIT_GOLONGAN_POKOK: Record<string, RawKluMapping> = {
  '01': {
    description: 'Pertanian Tanaman, Peternakan, Perburuan dan Kegiatan YBDI',
    sekiSectorId: 2,
    damodaranSector: 'Farming/Agriculture',
  },
  '02': {
    description: 'Kehutanan dan Penebangan Kayu',
    sekiSectorId: 8,
    damodaranSector: 'Paper/Forest Products',
  },
  '03': {
    description: 'Perikanan Tangkap dan Budidaya Perairan',
    sekiSectorId: 9,
    damodaranSector: 'Farming/Agriculture',
  },
  '05': {
    description: 'Pertambangan Batu Bara dan Lignit',
    sekiSectorId: 12,
    damodaranSector: 'Coal & Related Energy',
  },
  '06': {
    description: 'Pertambangan Minyak Bumi dan Gas Alam dan Panas Bumi',
    sekiSectorId: 11,
    damodaranSector: 'Oil/Gas (Production and Exploration)',
  },
  '07': {
    description: 'Pertambangan Bijih Logam',
    sekiSectorId: 13,
    damodaranSector: 'Metals & Mining',
  },
  '08': {
    description: 'Pertambangan dan Penggalian Lainnya',
    sekiSectorId: 14,
    damodaranSector: 'Metals & Mining',
  },
  '09': {
    description: 'Aktivitas Jasa Penunjang Pertambangan',
    sekiSectorId: 10,
    damodaranSector: 'Oilfield Svcs/Equip.',
  },
  '10': {
    description: 'Industri Makanan',
    sekiSectorId: 17,
    damodaranSector: 'Food Processing',
  },
  '11': {
    description: 'Industri Minuman',
    sekiSectorId: 17,
    damodaranSector: 'Beverage (Soft)',
  },
  '12': {
    description: 'Industri Pengolahan Tembakau',
    sekiSectorId: 18,
    damodaranSector: 'Tobacco',
  },
  '13': {
    description: 'Industri Tekstil',
    sekiSectorId: 19,
    damodaranSector: 'Apparel',
  },
  '14': {
    description: 'Industri Pakaian Jadi (Garmen)',
    sekiSectorId: 19,
    damodaranSector: 'Apparel',
  },
  '15': {
    description: 'Industri Kulit, Barang dari Kulit dan Alas Kaki',
    sekiSectorId: 20,
    damodaranSector: 'Shoe',
  },
  '16': {
    description: 'Industri Kayu, Barang dari Kayu dan Gabus (Tidak Termasuk Furnitur)',
    sekiSectorId: 21,
    damodaranSector: 'Paper/Forest Products',
  },
  '17': {
    description: 'Industri Kertas dan Barang dari Kertas',
    sekiSectorId: 22,
    damodaranSector: 'Paper/Forest Products',
  },
  '18': {
    description: 'Industri Pencetakan dan Reproduksi Media Rekaman',
    sekiSectorId: 22,
    damodaranSector: 'Publishing & Newspapers',
  },
  '19': {
    description: 'Industri Produk dari Batu Bara dan Pengilangan Minyak Bumi',
    sekiSectorId: 16,
    damodaranSector: 'Oil/Gas (Integrated)',
  },
  '20': {
    description: 'Industri Bahan Kimia dan Barang dari Bahan Kimia',
    sekiSectorId: 23,
    damodaranSector: 'Chemical (Basic)',
  },
  '21': {
    description: 'Industri Farmasi, Produk Obat Kimia dan Obat Tradisional',
    sekiSectorId: 23,
    damodaranSector: 'Drugs (Pharmaceutical)',
  },
  '22': {
    description: 'Industri Karet, Barang dari Karet dan Plastik',
    sekiSectorId: 24,
    damodaranSector: 'Packaging & Container',
  },
  '23': {
    description: 'Industri Barang Galian Bukan Logam (Semen, Keramik, Kaca)',
    sekiSectorId: 25,
    damodaranSector: 'Building Materials',
  },
  '24': {
    description: 'Industri Logam Dasar (Besi, Baja, & Smelter)',
    sekiSectorId: 26,
    damodaranSector: 'Steel',
  },
  '25': {
    description: 'Industri Barang Logam, Bukan Mesin dan Peralatannya',
    sekiSectorId: 27,
    damodaranSector: 'Construction Supplies',
  },
  '26': {
    description: 'Industri Komputer, Barang Elektronik dan Optik',
    sekiSectorId: 27,
    damodaranSector: 'Electronics (General)',
  },
  '27': {
    description: 'Industri Peralatan Listrik',
    sekiSectorId: 27,
    damodaranSector: 'Electrical Equipment',
  },
  '28': {
    description: 'Industri Mesin dan Perlengkapan YTDL',
    sekiSectorId: 28,
    damodaranSector: 'Machinery',
  },
  '29': {
    description: 'Industri Kendaraan Bermotor, Trailer dan Semi Trailer',
    sekiSectorId: 29,
    damodaranSector: 'Auto & Truck',
  },
  '30': {
    description: 'Industri Alat Angkutan Lainnya (Kapal, Pesawat, Sepeda Motor)',
    sekiSectorId: 29,
    damodaranSector: 'Auto & Truck',
  },
  '31': {
    description: 'Industri Furnitur',
    sekiSectorId: 30,
    damodaranSector: 'Furn/Home Furnishings',
  },
  '32': {
    description: 'Industri Pengolahan Lainnya',
    sekiSectorId: 31,
    damodaranSector: 'Healthcare Products',
  },
  '33': {
    description: 'Jasa Reparasi dan Pemasangan Mesin dan Peralatan',
    sekiSectorId: 31,
    damodaranSector: 'Machinery',
  },
  '35': {
    description: 'Pengadaan Listrik, Gas, Uap/Air Panas dan Udara Dingin',
    sekiSectorId: 32,
    damodaranSector: 'Power',
  },
  '36': {
    description: 'Treatment Air dan Penyaluran Air Bersih',
    sekiSectorId: 35,
    damodaranSector: 'Utility (Water)',
  },
  '37': {
    description: 'Treatment Air Limbah',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },
  '38': {
    description: 'Pengumpulan, Treatment, Pembuangan Limbah dan Daur Ulang',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },
  '39': {
    description: 'Aktivitas Remediasi dan Pengelolaan Limbah Lainnya',
    sekiSectorId: 35,
    damodaranSector: 'Environmental & Waste Services',
  },
  '41': {
    description: 'Konstruksi Gedung',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '42': {
    description: 'Konstruksi Bangunan Sipil',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '43': {
    description: 'Konstruksi Khusus (Instalasi Mekanikal, Elektrikal, Penyiapan Lahan)',
    sekiSectorId: 36,
    damodaranSector: 'Engineering/Construction',
  },
  '45': {
    description: 'Perdagangan, Reparasi dan Perawatan Mobil dan Sepeda Motor',
    sekiSectorId: 38,
    damodaranSector: 'Retail (Automotive)',
  },
  '46': {
    description: 'Perdagangan Besar, Bukan Mobil dan Sepeda Motor',
    sekiSectorId: 39,
    damodaranSector: 'Retail (Distributors)',
  },
  '47': {
    description: 'Perdagangan Eceran, Bukan Mobil dan Motor',
    sekiSectorId: 39,
    damodaranSector: 'Retail (General)',
  },
  '49': {
    description: 'Angkutan Darat dan Angkutan Melalui Saluran Pipa',
    sekiSectorId: 42,
    damodaranSector: 'Trucking',
  },
  '50': {
    description: 'Angkutan Perairan (Laut, Sungai, Danau & Penyeberangan)',
    sekiSectorId: 43,
    damodaranSector: 'Shipbuilding & Marine',
  },
  '51': {
    description: 'Angkutan Udara',
    sekiSectorId: 45,
    damodaranSector: 'Air Transport',
  },
  '52': {
    description: 'Pergudangan dan Aktivitas Penunjang Angkutan',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '53': {
    description: 'Aktivitas Pos dan Kurir',
    sekiSectorId: 46,
    damodaranSector: 'Transportation',
  },
  '55': {
    description: 'Penyediaan Akomodasi (Perhotelan & Penginapan)',
    sekiSectorId: 48,
    damodaranSector: 'Hotel/Gaming',
  },
  '56': {
    description: 'Penyediaan Makanan dan Minuman (Restoran & Jasa Boga)',
    sekiSectorId: 49,
    damodaranSector: 'Restaurant/Dining',
  },
  '58': {
    description: 'Aktivitas Penerbitan',
    sekiSectorId: 50,
    damodaranSector: 'Publishing & Newspapers',
  },
  '59': {
    description: 'Aktivitas Produksi Gambar Bergerak, Video, dan Musik',
    sekiSectorId: 50,
    damodaranSector: 'Entertainment',
  },
  '60': {
    description: 'Aktivitas Penyiaran dan Pemrograman Radio & Televisi',
    sekiSectorId: 50,
    damodaranSector: 'Broadcasting',
  },
  '61': {
    description: 'Telekomunikasi',
    sekiSectorId: 50,
    damodaranSector: 'Telecom. Services',
  },
  '62': {
    description: 'Aktivitas Pemrograman, Konsultasi Komputer dan Kegiatan YBDI',
    sekiSectorId: 50,
    damodaranSector: 'Software (System & Application)',
  },
  '63': {
    description: 'Aktivitas Jasa Informasi dan Portal Web',
    sekiSectorId: 50,
    damodaranSector: 'Information Services',
  },
  '64': {
    description: 'Aktivitas Jasa Keuangan, Bukan Asuransi dan Dana Pensiun',
    sekiSectorId: 52,
    damodaranSector: 'Financial Svcs. (Non-bank & Insurance)',
  },
  '65': {
    description: 'Asuransi, Penjaminan, Reasuransi dan Dana Pensiun',
    sekiSectorId: 53,
    damodaranSector: 'Insurance (General)',
  },
  '66': {
    description: 'Aktivitas Penunjang Jasa Keuangan, Asuransi dan Dana Pensiun',
    sekiSectorId: 55,
    damodaranSector: 'Brokerage & Investment Banking',
  },
  '68': {
    description: 'Real Estat',
    sekiSectorId: 56,
    damodaranSector: 'Real Estate (Development)',
  },
  '69': {
    description: 'Aktivitas Hukum dan Akuntansi',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '70': {
    description: 'Aktivitas Kantor Pusat dan Konsultasi Manajemen',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '71': {
    description: 'Aktivitas Arsitektur dan Keinsinyuran; Analisis dan Uji Teknis',
    sekiSectorId: 57,
    damodaranSector: 'Engineering/Construction',
  },
  '72': {
    description: 'Penelitian dan Pengembangan Ilmu Pengetahuan',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '73': {
    description: 'Periklanan dan Penelitian Pasar',
    sekiSectorId: 57,
    damodaranSector: 'Advertising',
  },
  '74': {
    description: 'Aktivitas Profesional, Ilmiah dan Teknis Lainnya',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '75': {
    description: 'Aktivitas Kesehatan Hewan',
    sekiSectorId: 57,
    damodaranSector: 'Healthcare Support Services',
  },
  '77': {
    description: 'Aktivitas Penyewaan dan Sewa Guna Usaha Tanpa Hak Opsi',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '78': {
    description: 'Aktivitas Ketenagakerjaan',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '79': {
    description: 'Aktivitas Agen Perjalanan, Penyelenggara Tur dan Jasa Reservasi',
    sekiSectorId: 57,
    damodaranSector: 'Recreation',
  },
  '80': {
    description: 'Aktivitas Keamanan dan Penyelidikan',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '81': {
    description: 'Aktivitas Penyedia Jasa untuk Gedung dan Pertamanan',
    sekiSectorId: 57,
    damodaranSector: 'Business & Consumer Services',
  },
  '82': {
    description: 'Aktivitas Administrasi Kantor dan Penunjang Usaha Lainnya',
    sekiSectorId: 57,
    damodaranSector: 'Office Equipment & Services',
  },
  '84': {
    description: 'Administrasi Pemerintahan, Pertahanan dan Jaminan Sosial Wajib',
    sekiSectorId: 58,
    damodaranSector: 'Business & Consumer Services',
  },
  '85': {
    description: 'Jasa Pendidikan',
    sekiSectorId: 59,
    damodaranSector: 'Education',
  },
  '86': {
    description: 'Aktivitas Kesehatan Manusia (Rumah Sakit & Klinik)',
    sekiSectorId: 60,
    damodaranSector: 'Hospitals/Healthcare Facilities',
  },
  '87': {
    description: 'Aktivitas Sosial di Dalam Panti',
    sekiSectorId: 60,
    damodaranSector: 'Healthcare Support Services',
  },
  '88': {
    description: 'Aktivitas Sosial Tanpa Akomodasi',
    sekiSectorId: 60,
    damodaranSector: 'Healthcare Support Services',
  },
  '90': {
    description: 'Aktivitas Hiburan, Kesenian dan Kreativitas',
    sekiSectorId: 61,
    damodaranSector: 'Entertainment',
  },
  '91': {
    description: 'Perpustakaan, Arsip, Museum dan Kegiatan Kebudayaan Lainnya',
    sekiSectorId: 61,
    damodaranSector: 'Recreation',
  },
  '92': {
    description: 'Aktivitas Perjudian dan Pertaruhan',
    sekiSectorId: 61,
    damodaranSector: 'Hotel/Gaming',
  },
  '93': {
    description: 'Aktivitas Olahraga dan Rekreasi Lainnya',
    sekiSectorId: 61,
    damodaranSector: 'Recreation',
  },
  '94': {
    description: 'Aktivitas Keanggotaan Organisasi',
    sekiSectorId: 61,
    damodaranSector: 'Business & Consumer Services',
  },
  '95': {
    description: 'Reparasi Komputer dan Barang Keperluan Pribadi dan Rumah Tangga',
    sekiSectorId: 61,
    damodaranSector: 'Business & Consumer Services',
  },
  '96': {
    description: 'Aktivitas Jasa Perorangan Lainnya',
    sekiSectorId: 61,
    damodaranSector: 'Business & Consumer Services',
  },
};

/**
 * Mengambil nama lengkap sektor SEKI VII.1 berdasarkan nomor urut baris
 */
export function resolveSekiSectorName(sekiSectorId: number): string {
  const found = EXACT_SEKI_VII1_ROWS.find((s) => s.no === sekiSectorId);
  if (found) {
    return found.nameId.replace(/^[—\s]+/, '');
  }
  return `[${sekiSectorId}] Sektor Lapangan Usaha SEKI VII.1`;
}

/**
 * Fungsi Utama Database Lookup Kode KLU 5 Digit Indonesia
 * Menerima input kode KLU dan mengembalikan:
 * - Deskripsi Sektor Industri (auto-fill)
 * - Rekomendasi Sektor SEKI Tabel VII.1 Bank Indonesia (ID & Nama)
 * - Rekomendasi Sektor Industri Damodaran
 */
export function lookupKluByCode(rawCode: string): KluLookupResult | null {
  const digits = (rawCode || '').replace(/\D/g, '');
  if (!digits || digits.length < 2) return null;

  // 1. Cek kecocokan persis 5 digit pada kamus utama KLU
  if (digits.length === 5 && KLU_5DIGIT_DICTIONARY[digits]) {
    const exact = KLU_5DIGIT_DICTIONARY[digits];
    return {
      code: digits,
      description: exact.description,
      sekiSectorId: exact.sekiSectorId,
      sekiSectorName: resolveSekiSectorName(exact.sekiSectorId),
      damodaranSector: exact.damodaranSector,
      isExactMatch: true,
    };
  }

  // 2. Jika 5 digit tetapi sub-kode spesifik belum ada di kamus eksplisit,
  // cari 3-digit prefix terdekat di kamus utama, lalu fallback ke Golongan Pokok 2-digit KBLI
  if (digits.length === 5) {
    const prefix3 = digits.slice(0, 3);
    const match3Key = Object.keys(KLU_5DIGIT_DICTIONARY).find((k) => k.startsWith(prefix3));
    const prefix2 = digits.slice(0, 2);
    const fallback2 = KLU_2DIGIT_GOLONGAN_POKOK[prefix2];

    if (fallback2) {
      const ref3 = match3Key ? KLU_5DIGIT_DICTIONARY[match3Key] : null;
      const sekiId = ref3 ? ref3.sekiSectorId : fallback2.sekiSectorId;
      const damoSec = ref3 ? ref3.damodaranSector : fallback2.damodaranSector;
      return {
        code: digits,
        description: fallback2.description,
        sekiSectorId: sekiId,
        sekiSectorName: resolveSekiSectorName(sekiId),
        damodaranSector: damoSec,
        isExactMatch: false,
      };
    }
  }

  return null;
}

/**
 * Mencari daftar saran KLU berdasarkan ketikan kode atau kata kunci deskripsi
 */
export function searchKluSuggestions(query: string, limit: number = 8): KluLookupResult[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [];

  const results: KluLookupResult[] = [];
  for (const [code, entry] of Object.entries(KLU_5DIGIT_DICTIONARY)) {
    if (code.includes(q) || entry.description.toLowerCase().includes(q)) {
      results.push({
        code,
        description: entry.description,
        sekiSectorId: entry.sekiSectorId,
        sekiSectorName: resolveSekiSectorName(entry.sekiSectorId),
        damodaranSector: entry.damodaranSector,
        isExactMatch: true,
      });
      if (results.length >= limit) break;
    }
  }
  return results;
}

/**
 * Konversi format tanggal ke dd/mm/yyyy (standar tampilan & input Tanggal Transaksi Pengalihan)
 */
export function normalizeToDdMmYyyy(input?: string): string {
  if (!input) return '';
  const trimmed = input.trim();
  // Jika sudah format dd/mm/yyyy
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  // Jika format ISO yyyy-mm-dd
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return trimmed;
}

/**
 * Konversi dd/mm/yyyy ke yyyy-mm-dd untuk sinkronisasi dengan elemen native <input type="date">
 */
export function ddMmYyyyToIsoDate(ddmmyyyy?: string): string {
  if (!ddmmyyyy) return '';
  const match = ddmmyyyy.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (match) {
    return `${match[3]}-${match[2]}-${match[1]}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(ddmmyyyy.trim())) {
    return ddmmyyyy.trim();
  }
  return '';
}

/**
 * Memformat Tanggal Transaksi Pengalihan (dd/mm/yyyy atau yyyy-mm-dd) menjadi teks resmi
 * Laporan Penilaian Bahasa Indonesia, misal: "31 Desember 2021 (31/12/2021)" atau sesuai input.
 */
export function formatOfficialValuationDate(rawDate?: string, fallbackYear?: number): string {
  const MONTHS_ID = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];

  if (!rawDate || !rawDate.trim()) {
    return `31 Desember ${fallbackYear || new Date().getFullYear() - 1}`;
  }

  const trimmed = rawDate.trim();

  // Cek dd/mm/yyyy
  const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const day = parseInt(dmy[1], 10);
    const monthIdx = parseInt(dmy[2], 10) - 1;
    const year = parseInt(dmy[3], 10);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      const dd = String(day).padStart(2, '0');
      const mm = String(monthIdx + 1).padStart(2, '0');
      return `${day} ${MONTHS_ID[monthIdx]} ${year} (${dd}/${mm}/${year})`;
    }
  }

  // Cek yyyy-mm-dd
  const ymd = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const year = parseInt(ymd[1], 10);
    const monthIdx = parseInt(ymd[2], 10) - 1;
    const day = parseInt(ymd[3], 10);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      const dd = String(day).padStart(2, '0');
      const mm = String(monthIdx + 1).padStart(2, '0');
      return `${day} ${MONTHS_ID[monthIdx]} ${year} (${dd}/${mm}/${year})`;
    }
  }

  return trimmed;
}
