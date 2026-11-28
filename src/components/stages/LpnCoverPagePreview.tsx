import React from 'react';
import { LpnCoverModel } from '../../tools/reportBuilder';

interface LpnCoverPagePreviewProps {
  cover: LpnCoverModel;
}

/**
 * Halaman Sampul / Cover Laporan Penilaian Bisnis Kriteria II
 * Mengacu pada format & petunjuk pengisian Lampiran SE-2/PJ/2026 (tanpa nomor halaman & tanpa judul lampiran).
 */
export const LpnCoverPagePreview: React.FC<LpnCoverPagePreviewProps> = ({ cover }) => {
  return (
    <section
      aria-label="Halaman Sampul Laporan Penilaian Bisnis"
      className="lpn-cover-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto p-5 sm:p-8 text-black print:border-0 print:shadow-none print:p-0 print:max-w-none"
      style={{
        fontFamily: 'Arial, Helvetica, sans-serif',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* Bingkai Ganda Resmi Halaman Sampul */}
      <div className="border-[4px] border-double border-black px-2 sm:px-3 py-8 sm:py-10 min-h-[960px] flex flex-col justify-between bg-white leading-[1.15]">
        {/* Bagian Atas Tengah: Lambang Kementerian Keuangan RI Berwarna */}
        <div className="pt-2 pb-6 flex justify-center">
          <img
            src={cover.logoDataUri}
            alt="Lambang Kementerian Keuangan Republik Indonesia"
            className="w-[152px] h-[145px] object-contain"
          />
        </div>

        {/* Bagian Judul: 4 Bar Hitam Horizontal Sesuai Format Resmi DJP */}
        <div className="w-full space-y-[7px]">
          {/* Bar dekoratif atas */}
          <div
            className="w-full h-[18px] bg-black"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          />

          {/* Bar Judul Utama (Nomor 1: jenis Penilaian = Bisnis) — 21pt (ganjil) */}
          <div
            className="w-full bg-black text-white text-center font-bold uppercase tracking-[0.04em] text-[19pt] sm:text-[21pt] leading-[1.15] py-2.5 px-4"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          >
            {cover.judulLaporan}
          </div>

          {/* Bar Nomor Laporan (Nomor 2) — 13pt (ganjil) */}
          <div
            className="w-full bg-black text-white text-center font-bold text-[13pt] leading-[1.15] py-2 px-4"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          >
            {cover.nomorLaporanLine}
          </div>

          {/* Bar dekoratif bawah */}
          <div
            className="w-full h-[12px] bg-black"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          />
        </div>

        {/* Bagian Tengah: Kotak Identitas Ringkas (Nomor 3 s.d. 8) — Arial 11pt, line-height 1.15 */}
        <div className="my-10 mx-4 sm:mx-10 border-[3px] border-double border-black bg-white">
          {/* Blok Atas: Tanggal Laporan, Nama WP, NPWP, Objek Penilaian */}
          <table className="w-full border-collapse text-[11pt] leading-[1.15] font-bold text-black">
            <tbody>
              <tr>
                <td className="w-[175px] sm:w-[190px] align-top py-2 pl-4 pr-2">Tanggal Laporan</td>
                <td className="w-[16px] align-top py-2 text-center">:</td>
                <td className="align-top py-2 pl-2 pr-4">{cover.tanggalLaporan}</td>
              </tr>
              <tr>
                <td className="w-[175px] sm:w-[190px] align-top py-2 pl-4 pr-2">Nama Wajib Pajak</td>
                <td className="w-[16px] align-top py-2 text-center">:</td>
                <td className="align-top py-2 pl-2 pr-4">{cover.namaWajibPajak}</td>
              </tr>
              <tr>
                <td className="w-[175px] sm:w-[190px] align-top py-2 pl-4 pr-2">NPWP</td>
                <td className="w-[16px] align-top py-2 text-center">:</td>
                <td className="align-top py-2 pl-2 pr-4 font-bold">{cover.npwpWajibPajak}</td>
              </tr>
              <tr>
                <td className="w-[175px] sm:w-[190px] align-top py-2 pb-3 pl-4 pr-2">Objek Penilaian</td>
                <td className="w-[16px] align-top py-2 pb-3 text-center">:</td>
                <td className="align-top py-2 pb-3 pl-2 pr-4">{cover.objekPenilaian}</td>
              </tr>
            </tbody>
          </table>

          {/* Garis Pembatas Horizontal */}
          <div className="border-t border-black" />

          {/* Blok Bawah: Tanggal Penilaian & Untuk Tahun Pajak */}
          <table className="w-full border-collapse text-[11pt] leading-[1.15] font-bold text-black">
            <tbody>
              <tr>
                <td className="w-[175px] sm:w-[190px] align-top pt-3 pb-2 pl-4 pr-2">Tanggal Penilaian</td>
                <td className="w-[16px] align-top pt-3 pb-2 text-center">:</td>
                <td className="align-top pt-3 pb-2 pl-2 pr-4">{cover.tanggalPenilaian}</td>
              </tr>
              <tr>
                <td className="w-[175px] sm:w-[190px] align-top py-2 pb-3 pl-4 pr-2">Untuk Tahun Pajak</td>
                <td className="w-[16px] align-top py-2 pb-3 text-center">:</td>
                <td className="align-top py-2 pb-3 pl-2 pr-4">{cover.untukTahunPajak}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Bagian Bawah: Footer Instansi (Nomor 9 & 10) — 13pt/15pt (ganjil) */}
        <div className="pt-8 pb-4 px-4 text-center font-bold uppercase text-[13pt] sm:text-[15pt] leading-[1.15] tracking-[0.01em] text-black space-y-1">
          <div>KEMENTERIAN KEUANGAN REPUBLIK INDONESIA</div>
          <div>DIREKTORAT JENDERAL PAJAK</div>
          <div>{cover.kanwilDjpUpper}</div>
          <div>{cover.unitKerjaUpper}</div>
          <div className="pt-0.5">TAHUN {cover.tahunLaporan}</div>
        </div>
      </div>
    </section>
  );
};
