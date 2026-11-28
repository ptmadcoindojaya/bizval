import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum terkonfigurasi di lingkungan server. Silakan periksa pengaturan API key di panel Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AgentReasonRequest {
  mode: 'stage_review' | 'report_draft' | 'followup_qa';
  stageId: number;
  stageTitle: string;
  companyName: string;
  valuationYear: number;
  macroReferenceYear?: number;
  kluCode?: string;
  pmk79Context?: {
    jenisNilaiCode: string;
    jenisNilaiShortTitle: string;
    jenisNilaiOfficialText: string;
    penggunaanHasilCode: string;
    penggunaanHasilShortTitle: string;
    penggunaanHasilOfficialText: string;
  };
  deterministicOutput: unknown;
  userNote?: string;
  question?: string;
  previousCheckpoints?: Array<{
    stageId: number;
    status: string;
    summary: string;
    userApprovalNote?: string;
  }>;
}

function formatPmk79ContextLines(ctx?: AgentReasonRequest['pmk79Context']): string {
  if (!ctx) return '';
  return [
    'Dasar Penilaian PMK Nomor 79 Tahun 2023 Pasal 5 (Redaksi Resmi Terkunci):',
    `- Jenis Nilai — Pasal 5 ayat (1) huruf (${ctx.jenisNilaiCode}) [${ctx.jenisNilaiShortTitle}]: ${ctx.jenisNilaiOfficialText}.`,
    `- Penggunaan Hasil Penilaian — Pasal 5 ayat (2) huruf (${ctx.penggunaanHasilCode}) [${ctx.penggunaanHasilShortTitle}]: ${ctx.penggunaanHasilOfficialText}.`,
  ].join('\n');
}

const SYSTEM_INSTRUCTION_BASE = `Anda adalah Senior Tax Valuation AI Agent (Penilai Bisnis & Saham untuk Tujuan Perpajakan Indonesia, mengacu pada kaidah PMK/PER DJP tentang Tata Cara Penilaian untuk Tujuan Perpajakan dan SPI).

PRINSIP ARSITEKTUR WAJIB:
1. Semua perhitungan angka (neraca, rasio, proyeksi, WACC, DCF, multiples, NAV, capital gain, estimasi PPh) sudah dihitung oleh modul deterministik lokal di browser. JANGAN pernah mengarang angka baru yang bertentangan dengan output deterministik yang diberikan.
2. Peran Anda adalah:
   - Mengorkestrasi dan mengevaluasi kewajaran hasil perhitungan deterministik.
   - Mendeteksi anomali akuntansi, inkonsistensi asumsi, atau risiko kepatuhan perpajakan.
   - Menjelaskan keterkaitan ekonomi makro/KLU dengan kinerja historis dan proyeksi perusahaan.
   - Menyusun narasi profesional bahasa Indonesia yang siap direview oleh penilai manusia pada jeda Checkpoint.
3. Gunakan bahasa Indonesia formal, objektif, terstruktur, dan ringkas sesuai standar kertas kerja penilai pajak.`;

app.post('/api/agent/reason', async (req, res) => {
  try {
    const body = req.body as AgentReasonRequest;
    if (!body || typeof body.stageId !== 'number' || !body.mode) {
      res.status(400).json({ error: 'Payload permintaan agent tidak valid.' });
      return;
    }

    const ai = getGeminiClient();

    if (body.mode === 'stage_review') {
      const stageSpecificGuidance =
        body.stageId === 2
          ? [
              'FOKUS WAJIB REVIEW TAHAP 2 (MAKRO, SEKI, DAMODARAN & BIAYA MODAL BASIS T-1):',
              '1. Ulas perbandingan Beta Objek (re-levered Hamada dari struktur utang/ekuitas T-1) terhadap Unlevered Beta & Raw Beta Industri Damodaran, serta evaluasi kepatuhan DER akuntansi T-1 terhadap batas 4:1 PMK 169/2015.',
              '2. Ulas kewajaran Cost of Equity (Ke), estimasi Cost of Debt (Kd pre-tax & after-tax serta implied bunga Lampiran 8A), dan WACC objek terhadap Yield SBN 10Y (Rf), suku bunga kredit SEKI I.26 (KI/KMK), BI Rate, dan ERP/CRP Indonesia Damodaran pada Basis T-1.',
              '3. Ulas perbandingan pertumbuhan & margin historis objek (Gross Margin, EBITDA Margin, ROE vs Ke) terhadap PDB Nasional, PDB Riil Sektor SEKI VII.2, inflasi, dan rentang wajar KLU.',
              '4. Berikan catatan & rekomendasi asumsi konkret (dengan rentang angka yang terukur dan defensibel secara perpajakan) untuk Tahap 3 (Proyeksi Pro-Forma: laju pertumbuhan pendapatan Tahun T s.d. T+4, margin, bunga utang, dan terminal growth g) serta Tahap 4 (Valuasi: kewajaran WACC/Ke, SCRP/Size Premium, bobot pendekatan DCF/Multiples/NAV, dan DLOM).',
              '5. RINGKASAN ADMINISTRASI SE-2/PJ/2026 (se2BusinessClassification): Evaluasi kesesuaian Kategori & Kondisi Bisnis Kriteria II yang dipilih terhadap profil objek dan pendekatan penilaian yang direkomendasikan matriks (Pendekatan Pendapatan / Pasar / Aset), serta berikan catatan kelengkapan administrasi apakah data kunci yang dipersyaratkan kondisi tersebut (misalnya data proyeksi prospektif, data pembanding pasar sebanding, rincian aset, akta pendirian/perubahan kepemilikan, atau bukti instrumen) sudah dicentang tersedia atau masih perlu dilengkapi sebelum penyusunan KKPn Tahap 6.',
            ].join('\n')
          : body.stageId === 3
            ? [
                'FOKUS WAJIB REVIEW TAHAP 3 (PROYEKSI PENDAPATAN, LABA RUGI PRO-FORMA, NERACA PRO-FORMA & FCFF 5 TAHUN — BASIS T-1):',
                '1. PROYEKSI PENDAPATAN (revenueProjectionModule): Bandingkan CAGR Base Case (Tahun T s.d. T+4) terhadap CAGR historis Lampiran 8A (3-Yr / All / Latest YoY) serta pertumbuhan sektor SEKI VII.1 pada Basis T-1 (pastikan bebas hockey-stick bias & tidak melewati cut-off T-1), termasuk rentang 3 skenario (Pesimistis – Base – Optimistis) dan Mean Reversion.',
                '2. PROYEKSI LABA RUGI PRO-FORMA (proFormaIncomeModule): Evaluasi kewajaran proyeksi GPM, EBITDA Margin, EBIT Margin, dan Net Margin (EAT) terhadap rata-rata historis SPT Lampiran 8A (Basis T-1) dan rentang wajar KLU, termasuk HPP, dekomposisi OPEX, penyusutan, Pos 10 Pendapatan/(Beban) Lain-lain, beban bunga, koreksi fiskal positif, PhKP, dan tarif PPh Badan.',
                '3. PROYEKSI NERACA, MODAL KERJA & STRUKTUR MODAL (proFormaBalanceSheetModule):',
                '   a. Keseimbangan Neraca (Integritas 3-Statement SPI 330): Verifikasi apakah Total Aktiva ≡ Total Liabilitas + Ekuitas (selisihNeraca = Rp 0) di seluruh tahun (Basis T-1 s.d. T+4) dan pastikan saldo kas akhir tetap positif tanpa terpotong di Rp 0.',
                '   b. Pergerakan Modal Kerja (NWC, ΔNWC & CCC): Evaluasi kewajaran DSO, DIO, DPO, Cash Conversion Cycle (CCC) terhadap baseline historis T-1 & PMK 172/2023 (PKKU), serta periksa apakah fitur pengaman NWC Safety Guard (penanganan NWC T-1 non-positif & guardrail 50% EBIT) aktif atau terdapat lonjakan ΔNWC yang menekan arus kas.',
                '   c. Belanja Modal (CapEx) vs Penyusutan & Aset Tetap Bersih (Net PP&E): Nilai apakah CapEx (% Sales) memadai untuk menopang pertumbuhan pendapatan dan mempertahankan basis aset produktif (CapEx vs Depr).',
                '   d. Struktur Modal, Dividen & Kepatuhan DER (PMK 169/PMK.010/2015): Evaluasi kebijakan dividen (DPR), amortisasi/penambahan utang bank jangka pendek & panjang, Current Ratio minimum (≥ 1,50x), ROE, serta kepatuhan rasio DER maksimum terhadap batas fiskal 4:1 (4,00x) agar tidak memicu risiko koreksi fiskal beban bunga.',
                '4. RELEVANSI TERHADAP VALUASI TAHAP 4 (DCF / FCFF) & ENTITAS PASIF: Jelaskan dampak langsung pergerakan ΔNWC, CapEx, penyusutan, saldo kas, dan posisi utang berbunga terhadap proyeksi Free Cash Flow to Firm (FCFF) dan Nilai Ekuitas pada Tahap 4. Jika terdeteksi Perusahaan Pasif/Holding (isPassiveEntity = true), evaluasi penguncian penjualan 0% dan rekomendasi pembobotan pendekatan Aset (Adjusted NAV) di Tahap 4.',
              ].join('\n')
            : body.stageId === 4
              ? [
                  'FOKUS WAJIB REVIEW TAHAP 4 (BAGIAN 4A INDIKASI NILAI DASAR & BAGIAN 4B PENYESUAIAN DLOC/DLOM WATERFALL — BASIS T-1):',
                  '1. KEWAJARAN BIAYA MODAL & ARUS KAS DCF (part4A_BaseValuation):',
                  '   a. Evaluasi kewajaran WACC, Cost of Equity (Ke), Beta, Rf (SBN 10Y Basis T-1), MRP/ERP Damodaran Basis T-1, SCRP, dan Pre-Tax/After-Tax Kd serta kepatuhan perisai pajak terhadap batas DER 4:1 (PMK 169/2015).',
                  '   b. Evaluasi kualitas proyeksi arus kas 5 tahun (NOPAT, Depresiasi, CapEx, ΔNWC termasuk guardrail NWC jika aktif, Net Borrowing) serta perbedaan antara FCFF dan FCFE.',
                  '   c. Evaluasi kewajaran Terminal Growth Rate (g) dibandingkan PDB & inflasi Basis T-1 serta cek dominasi PV Terminal Value (% dari total EV — beri catatan kehati-hatian apabila proporsi PV TV > 80%) dan rentang sensitivitas 5×5.',
                  '2. PEMILIHAN PENDEKATAN & REKONSILIASI METODE (4A): Evaluasi ketepatan pendekatan yang dipilih (DCF FCFF/FCFE vs Pendekatan Aset NTAV bila entitas pasif/non-operasional vs Rekonsiliasi Multi-Metode DCF/Multiples/NTAV beserta kewajaran pembobotannya).',
                  '3. AUDIT DLOC, DLOM & WATERFALL (part4B_DlocDlomAndWaterfall):',
                  '   a. Evaluasi kesesuaian profil objek penilaian (Terbuka/Tertutup, Minoritas/Mayoritas berdasarkan persentase porsi saham dialihkan dari Identitas WP, serta status Pengendalian) terhadap matriks 8 kombinasi acuan.',
                  '   b. Evaluasi kewajaran skor kuesioner 5 faktor DLOC dan 10 faktor DLOM (atau angka override manual jika diaktifkan), termasuk penerapan diskon bertingkat Waterfall (DLOC terlebih dahulu → Marketable Minority Value → DLOM) dan besaran diskon efektif kumulatif agar tetap defensibel dan tidak berlebihan (arm\'s length sesuai SPI 330, PMK 79/2023 & PMK 172/2023).',
                  '   c. Jika Safety Floor SPT aktif (nilai DCF pasca-diskon ≤ 0 sehingga jatuh ke Nilai Buku Ekuitas SPT T-1), ulas implikasi fiskalnya secara jelas.',
                  '4. KESIAPAN LANJUT KE TAHAP 5 (CAPITAL GAIN & PPh): Konfirmasi apakah Nilai Wajar per Lembar dan Total Nilai Wajar Porsi Saham Dialihkan telah konsisten dengan struktur saham Identitas Wajib Pajak dan siap diuji pada Tahap 5.',
                ].join('\n')
              : body.stageId === 5
                ? [
                    'FOKUS WAJIB REVIEW TAHAP 5 (PENGHITUNGAN POTENSI CAPITAL GAIN & ESTIMASI PPh — KESIAPAN TAHAP 6):',
                    '1. RINGKASAN KOMPARASI NILAI WAJAR VS TRANSAKSI & DASAR PEROLEHAN: Ulas secara tepat perbandingan Nilai Pasar Wajar per lembar dan total porsi saham dialihkan (pasca-DLOC & DLOM dari Tahap 4) terhadap Harga Transaksi Dilaporkan WP dan Dasar Perolehan / Nilai Buku (Nilai Nominal vs Nilai Buku Ekuitas T-1 vs Kustom), termasuk besarnya valuation gap (selisih nilai wajar) per lembar dan total.',
                    '2. EVALUASI POTENSI CAPITAL GAIN & REZIM TARIF PPh: Evaluasi kewajaran perhitungan Capital Gain / Capital Loss neto (termasuk biaya penjualan jika ada) serta ketepatan rezim PPh terpilih — WP Badan Pasal 17 (22% atau fasilitas Pasal 31E diskon 50%), WP Orang Pribadi (progresi 5 lapisan Pasal 17 UU HPP 5%–35%, atau peringatan kritis jika simulasi PP 55/2022 0,5% dipilih atas saham non-bursa), Saham Bursa (PPh Final 0,1% PP 14/1997), atau WPLN (PPh Pasal 26 efektif 5% KMK 434/1999) — beserta besaran estimasi PPh terutang dan potensi koreksi / kurang bayar PPh.',
                    '3. POIN PENTING YANG WAJIB DITUANGKAN KE TAHAP 6 (DRAF LAPORAN PENILAIAN): Susun daftar hal-hal krusial yang harus didokumentasikan pada Bab VI Laporan Penilaian (hubungan istimewa Pasal 18 ayat (4) UU PPh, bukti historis akta/harga perolehan & biaya penjualan, konsistensi porsi saham dialihkan dengan Identitas WP, implikasi Safety Floor SPT bila aktif pada Tahap 4, serta mitigasi risiko sengketa/pengawasan/pemeriksaan sesuai PMK 79/2023 Pasal 5).',
                  ].join('\n')
                : 'Lakukan evaluasi menyeluruh atas hasil deterministik di atas untuk tahap ini, identifikasi anomali/risiko, berikan rekomendasi penyesuaian atau konfirmasi yang harus ditinjau penilai sebelum menyetujui Checkpoint.';

      const prompt = [
        `Tahap Aktif: Tahap ${body.stageId} — ${body.stageTitle}`,
        `Wajib Pajak / Perusahaan: ${body.companyName || '(Belum diisi)'}`,
        `Tahun Penilaian (T): ${body.valuationYear} · Basis SPT Terakhir & Rujukan Makro/Damodaran (T-1): ${body.macroReferenceYear ?? body.valuationYear - 1}`,
        body.kluCode ? `KLU: ${body.kluCode}` : '',
        formatPmk79ContextLines(body.pmk79Context),
        body.userNote ? `Catatan / Arahan Penilai: ${body.userNote}` : '',
        body.previousCheckpoints && body.previousCheckpoints.length > 0
          ? `Ringkasan Checkpoint Tahap Sebelumnya:\n${JSON.stringify(body.previousCheckpoints, null, 2)}`
          : '',
        `Output Modul Deterministik Lokal (Sumber Kebenaran Angka):\n${JSON.stringify(body.deterministicOutput, null, 2)}`,
        '',
        stageSpecificGuidance,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_BASE,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: {
                type: Type.STRING,
                description: 'Ringkasan analisis 2-4 kalimat atas output tahap ini.',
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    severity: {
                      type: Type.STRING,
                      description: 'Salah satu dari: info, warning, critical',
                    },
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['severity', 'title', 'detail'],
                },
                description: 'Temuan kewajaran, anomali, atau hal penting yang terdeteksi dari data deterministik.',
              },
              checkpointQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Daftar 2-4 poin konfirmasi konkret untuk ditinjau penilai sebelum menyetujui tahap ini.',
              },
              recommendedNextAction: {
                type: Type.STRING,
                description: 'Saran langkah selanjutnya atau hal yang perlu diperbaiki.',
              },
              narrativeDraft: {
                type: Type.STRING,
                description: 'Paragraf narasi siap pakai untuk kertas kerja / laporan penilaian pada tahap ini.',
              },
            },
            required: [
              'executiveSummary',
              'findings',
              'checkpointQuestions',
              'recommendedNextAction',
              'narrativeDraft',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({ ok: true, result: parsed });
      return;
    }

    if (body.mode === 'report_draft') {
      const prompt = [
        `Susun draf narasi Laporan Penilaian Saham/Bisnis untuk Tujuan Perpajakan secara terpadu (Bab I sampai Bab VI) berdasarkan seluruh data deterministik berikut.`,
        `Wajib Pajak / Objek: ${body.companyName}`,
        `Tahun Penilaian (T): ${body.valuationYear} · Basis SPT Terakhir & Rujukan Makro/Damodaran (T-1): ${body.macroReferenceYear ?? body.valuationYear - 1}`,
        formatPmk79ContextLines(body.pmk79Context),
        body.userNote ? `Arahan Penilai: ${body.userNote}` : '',
        `Data Terkonsolidasi Seluruh Tahap:\n${JSON.stringify(body.deterministicOutput, null, 2)}`,
        'Pastikan setiap angka yang dikutip identik 100% dengan data deterministik di atas, dan cantumkan redaksi resmi Jenis Nilai (PMK 79/2023 Pasal 5 ayat (1)) serta Penggunaan Hasil Penilaian (PMK 79/2023 Pasal 5 ayat (2)) secara akurat pada Bab I. Kembalikan JSON terstruktur untuk masing-masing bab.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_BASE,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'content'],
                },
              },
              complianceNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['executiveSummary', 'sections', 'complianceNotes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ ok: true, result: parsed });
      return;
    }

    if (body.mode === 'followup_qa') {
      const prompt = [
        `Tahap Aktif: Tahap ${body.stageId} — ${body.stageTitle}`,
        `Perusahaan: ${body.companyName} (Tahun Penilaian T: ${body.valuationYear}, Basis T-1: ${body.macroReferenceYear ?? body.valuationYear - 1})`,
        formatPmk79ContextLines(body.pmk79Context),
        `Data Deterministik Tahap Ini:\n${JSON.stringify(body.deterministicOutput, null, 2)}`,
        `Pertanyaan / Instruksi Penilai:\n${body.question || ''}`,
        'Berikan jawaban analitis yang jelas, ringkas, berbasis angka deterministik di atas, dan relevan dengan konteks penilaian pajak Indonesia.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_BASE,
        },
      });

      res.json({ ok: true, answer: (response.text ?? '').trim() });
      return;
    }

    res.status(400).json({ error: 'Mode agent tidak dikenal.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil layanan LLM.';
    const status =
      message.includes('API_KEY_INVALID') || message.includes('400')
        ? 400
        : message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : 500;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ValuasiPajak server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
