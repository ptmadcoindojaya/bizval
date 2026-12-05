import React from 'react';
import { LpnFrontMatterModel } from '../../tools/lpnFrontMatterBuilder';

interface LpnFrontMatterPreviewProps {
  model: LpnFrontMatterModel;
}

/**
 * Pratinjau Halaman Daftar Isi (tanpa nomor halaman),
 * Bagian I. PENDAHULUAN Subbagian A s.d. G (Halaman 1 s.d. 4),
 * Bagian II. INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN Subbagian A s.d. C (Halaman 5 s.d. 6),
 * Bagian III. ANALISIS DATA Subbagian A s.d. D (Halaman 7 s.d. 10), dan
 * Bagian IV. PENILAIAN Subbagian A s.d. B beserta Pengesahan Tim Penilai & Mengetahui (Halaman 11 s.d. 12)
 * sesuai format & petunjuk pengisian Nomor (11)–(46) Lampiran SE-2/PJ/2026.
 *
 * Standar Tipografi Dokumen:
 * - Utama (paragraf & tabel): Arial 11pt, line spacing 1,15
 * - Non-isi utama (judul bab, daftar isi, kesimpulan nilai, tabel rasio multi-tahun padat, label TTE, nomor halaman): angka ganjil (9pt, 13pt)
 */
export const LpnFrontMatterPreview: React.FC<LpnFrontMatterPreviewProps> = ({ model }) => {
  const { tocEntries, pendahuluan, bagianII, bagianIII, bagianIV } = model;
  const rn = pendahuluan.ringkasanNilai;
  const obj = bagianII.informasiObjekPenilaian;
  const b4 = bagianIV;
  const ratioTableFontClass =
    bagianIII.objekPenilaian.ratioYears.length > 3 ? 'text-[9pt]' : 'text-[11pt]';

  return (
    <>
      {/* HALAMAN DAFTAR ISI — TANPA NOMOR HALAMAN */}
      <section
        aria-label="Daftar Isi Laporan Penilaian Bisnis"
        className="lpn-toc-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 py-12 min-h-[980px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div>
          <h2 className="text-center text-[13pt] leading-[1.15] font-bold uppercase tracking-[0.05em] mb-7 text-black">
            DAFTAR ISI
          </h2>

          <div className="space-y-1.5 text-[11pt] leading-[1.15] text-black">
            {tocEntries.map((entry) => {
              const isLevel1 = entry.level === 1;
              return (
                <div
                  key={entry.id}
                  className={`flex items-baseline gap-2 ${
                    isLevel1 ? 'pt-2.5 font-bold' : 'pl-7 font-normal'
                  }`}
                >
                  <div className="flex items-baseline gap-1.5 shrink-0 max-w-[85%]">
                    {entry.code && (
                      <span
                        className={isLevel1 ? 'inline-block w-7 shrink-0' : 'inline-block w-6 shrink-0'}
                      >
                        {entry.code}
                      </span>
                    )}
                    <span>{entry.title}</span>
                  </div>
                  {entry.page !== null ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="flex-1 border-b border-dotted border-black/75 mx-1 translate-y-[-3px]"
                      />
                      <span className="shrink-0 w-7 text-right tabular-nums font-normal">
                        {entry.page}
                      </span>
                    </>
                  ) : (
                    <span className="flex-1" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
        {/* Daftar Isi sengaja tanpa nomor halaman sesuai ketentuan SE-2/PJ/2026 */}
        <div className="h-4" />
      </section>

      {/* HALAMAN 1 — I. PENDAHULUAN: A. Sertifikasi Nilai & B. Ringkasan Nilai */}
      <section
        aria-label="Bagian I. Pendahuluan — Halaman 1"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-4 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[13pt] leading-[1.15]">
            <span>I.</span>
            <span>PENDAHULUAN</span>
          </div>

          {/* A. Sertifikasi Nilai */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>A.</span>
              <span>Sertifikasi Nilai</span>
            </div>
            <div className="pl-[28px] space-y-1.5">
              <p className="text-justify">{pendahuluan.sertifikasiLead}</p>
              <div className="space-y-1">
                {pendahuluan.sertifikasiItems.map((item) => (
                  <div key={item.letter} className="grid grid-cols-[20px_1fr] gap-1 text-justify">
                    <span>{item.letter}</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* B. Ringkasan Nilai */}
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>B.</span>
              <span>Ringkasan Nilai</span>
            </div>
            <div className="pl-[28px] space-y-3.5">
              <table className="w-full border-collapse text-[11pt] leading-[1.15] text-black">
                <tbody>
                  <tr>
                    <td className="w-[185px] align-top py-1">Objek Penilaian</td>
                    <td className="w-[14px] align-top py-1 text-center">:</td>
                    <td className="align-top py-1">{rn.objekPenilaian}</td>
                  </tr>
                  <tr>
                    <td className="align-top py-1 pb-3">Lokasi Objek Penilaian</td>
                    <td className="align-top py-1 pb-3 text-center">:</td>
                    <td className="align-top py-1 pb-3">{rn.lokasiObjekPenilaian}</td>
                  </tr>

                  <tr>
                    <td colSpan={3} className="align-top pt-1 pb-0.5">
                      Atas Nama Wajib Pajak,
                    </td>
                  </tr>
                  <tr>
                    <td className="align-top py-1">NPWP</td>
                    <td className="align-top py-1 text-center">:</td>
                    <td className="align-top py-1">{rn.wpNpwp}</td>
                  </tr>
                  <tr>
                    <td className="align-top py-1">Nama</td>
                    <td className="align-top py-1 text-center">:</td>
                    <td className="align-top py-1">{rn.wpNama}</td>
                  </tr>
                  <tr>
                    <td className="align-top py-1 pb-3">Alamat</td>
                    <td className="align-top py-1 pb-3 text-center">:</td>
                    <td className="align-top py-1 pb-3">{rn.wpAlamat}</td>
                  </tr>

                  <tr>
                    <td className="align-top py-1 pb-2">Gambaran Umum</td>
                    <td className="align-top py-1 pb-2 text-center">:</td>
                    <td className="align-top py-1 pb-2 text-justify">{rn.gambaranUmum}</td>
                  </tr>
                  <tr>
                    <td className="align-top py-1">Tanggal Penilaian</td>
                    <td className="align-top py-1 text-center">:</td>
                    <td className="align-top py-1">{rn.tanggalPenilaian}</td>
                  </tr>
                </tbody>
              </table>

              {/* Kesimpulan Nilai Bisnis Objek Penilaian */}
              <div className="pt-3 pb-2 text-center space-y-1 leading-[1.15]">
                <div className="font-bold text-[11pt]">{rn.kesimpulanJudul}</div>
                <div className="text-[11pt]">{rn.kesimpulanSubjudul}</div>
                <div className="pt-2 font-bold text-[13pt] tracking-[0.01em] tabular-nums">
                  {rn.kesimpulanNilaiFormatted}
                </div>
                <div className="text-[11pt] font-medium px-4">{rn.kesimpulanNilaiTerbilang}</div>
              </div>
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          1
        </footer>
      </section>

      {/* HALAMAN 2 — C. Pernyataan dan Syarat yang Membatasi */}
      <section
        aria-label="Bagian I.C Pernyataan dan Syarat yang Membatasi — Halaman 2"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-2.5 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
            <span>C.</span>
            <span>Pernyataan dan Syarat yang Membatasi</span>
          </div>

          <div className="pl-[28px] space-y-2.5">
            {/* Butir 1 (a–g) */}
            <div className="space-y-1">
              <div className="grid grid-cols-[20px_1fr] gap-1">
                <span>1.</span>
                <span>{pendahuluan.pernyataanPembatas.butir1Lead}</span>
              </div>
              <div className="pl-[20px] space-y-1">
                {pendahuluan.pernyataanPembatas.butir1Items.map((item) => (
                  <div key={item.letter} className="grid grid-cols-[20px_1fr] gap-1 text-justify">
                    <span>{item.letter}</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Butir 2 (a–k) */}
            <div className="space-y-1 pt-1">
              <div className="grid grid-cols-[20px_1fr] gap-1">
                <span>2.</span>
                <span>{pendahuluan.pernyataanPembatas.butir2Lead}</span>
              </div>
              <div className="pl-[20px] space-y-1">
                {pendahuluan.pernyataanPembatas.butir2Items.map((item) => (
                  <div key={item.letter} className="grid grid-cols-[20px_1fr] gap-1 text-justify">
                    <span>{item.letter}</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          2
        </footer>
      </section>

      {/* HALAMAN 3 — D. Dasar Penugasan, E. Peninjauan Lapangan, F. Data dan Informasi */}
      <section
        aria-label="Bagian I.D sampai I.F — Halaman 3"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-4 text-[11pt] leading-[1.15] text-black">
          {/* D. Dasar Penugasan dan Tujuan Penilaian */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>D.</span>
              <span>Dasar Penugasan dan Tujuan Penilaian</span>
            </div>
            <div className="pl-[28px] space-y-1.5">
              {pendahuluan.dasarPenugasan.items.map((item) => (
                <div key={item.num} className="grid grid-cols-[22px_1fr] gap-1 text-justify">
                  <span>{item.num}.</span>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* E. Peninjauan Lapangan dan Tanggal Penilaian */}
          <div className="space-y-1.5 pt-1">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>E.</span>
              <span>Peninjauan Lapangan dan Tanggal Penilaian</span>
            </div>
            <div className="pl-[28px] space-y-1.5">
              {pendahuluan.peninjauanLapangan.items.map((item) => (
                <div key={item.num} className="grid grid-cols-[22px_1fr] gap-1 text-justify">
                  <span>{item.num}.</span>
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* F. Data dan Informasi yang Digunakan */}
          <div className="space-y-1.5 pt-1">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>F.</span>
              <span>Data dan Informasi yang Digunakan</span>
            </div>
            <div className="pl-[28px] space-y-1.5">
              <p className="text-justify">{pendahuluan.dataDigunakan.lead}</p>
              <div className="space-y-1.5">
                {pendahuluan.dataDigunakan.items.map((item) => (
                  <div key={item.num} className="grid grid-cols-[22px_1fr] gap-1 text-justify">
                    <span>{item.num}.</span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          3
        </footer>
      </section>

      {/* HALAMAN 4 — G. Daftar Istilah */}
      <section
        aria-label="Bagian I.G Daftar Istilah — Halaman 4"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-2.5 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
            <span>G.</span>
            <span>Daftar Istilah</span>
          </div>
          <div className="pl-[28px] space-y-1.5">
            {pendahuluan.daftarIstilah.items.map((item) => (
              <div key={item.num} className="grid grid-cols-[24px_1fr] gap-1 text-justify">
                <span>{item.num}.</span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          4
        </footer>
      </section>

      {/* HALAMAN 5 — II. INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN (A & B — Nomor 30 & 31) */}
      <section
        aria-label="Bagian II. Informasi Transaksi dan Wajib Pajak — Halaman 5"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-4 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[13pt] leading-[1.15]">
            <span>II.</span>
            <span>INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN</span>
          </div>

          {/* A. Informasi Transaksi (Nomor 30) */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>A.</span>
              <span>Informasi Transaksi</span>
            </div>
            <div className="pl-[28px] space-y-1.5">
              {bagianII.informasiTransaksi.items.map((item) => (
                <React.Fragment key={item.num}>
                  <div className="grid grid-cols-[22px_1fr] gap-1 text-justify">
                    <span>{item.num}.</span>
                    <span>{item.text}</span>
                  </div>

                  {item.num === 1 && bagianII.informasiTransaksi.ahuTable && (
                    <div className="pt-2 pb-2">
                      <div className="text-center font-bold text-[9pt] leading-[1.15] text-black mb-1.5">
                        {bagianII.informasiTransaksi.ahuTable.title}
                      </div>
                      <table className="w-full table-fixed border-collapse border border-black text-[6.5pt] leading-[1.15] text-black">
                        <colgroup>
                          <col style={{ width: '3%' }} />
                          <col style={{ width: '12%' }} />
                          <col style={{ width: '13%' }} />
                          <col style={{ width: '11%' }} />
                          <col style={{ width: '7%' }} />
                          <col style={{ width: '8%' }} />
                          <col style={{ width: '11%' }} />
                          <col style={{ width: '4.5%' }} />
                          <col style={{ width: '7%' }} />
                          <col style={{ width: '8%' }} />
                          <col style={{ width: '11%' }} />
                          <col style={{ width: '4.5%' }} />
                        </colgroup>
                        <thead>
                          <tr>
                            <th
                              rowSpan={3}
                              className="border border-black px-[2px] py-[3px] text-center font-normal align-middle break-words"
                            >
                              No
                            </th>
                            <th
                              rowSpan={3}
                              className="border border-black px-[3px] py-[3px] text-center font-normal align-middle break-words"
                            >
                              Nama Pemegang Saham
                            </th>
                            <th
                              rowSpan={3}
                              className="border border-black px-[3px] py-[3px] text-center font-normal align-middle break-words"
                            >
                              Alamat
                            </th>
                            <th
                              rowSpan={3}
                              className="border border-black px-[3px] py-[3px] text-center font-normal align-middle break-words"
                            >
                              NPWP
                            </th>
                            <th
                              colSpan={4}
                              className="border border-black px-[3px] py-[2.5px] text-center font-normal align-middle break-words"
                            >
                              {bagianII.informasiTransaksi.ahuTable.akta1GroupTitle}
                            </th>
                            <th
                              colSpan={4}
                              className="border border-black px-[3px] py-[2.5px] text-center font-normal align-middle break-words"
                            >
                              {bagianII.informasiTransaksi.ahuTable.akta2GroupTitle}
                            </th>
                          </tr>
                          <tr>
                            <th
                              colSpan={4}
                              className="border border-black px-[3px] py-[2px] text-center font-normal align-middle break-words"
                            >
                              {bagianII.informasiTransaksi.ahuTable.akta1DateDisplay}
                            </th>
                            <th
                              colSpan={4}
                              className="border border-black px-[3px] py-[2px] text-center font-normal align-middle break-words"
                            >
                              {bagianII.informasiTransaksi.ahuTable.akta2DateDisplay}
                            </th>
                          </tr>
                          <tr>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle break-words">
                              Jabatan
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle break-words">
                              Jml Saham (Lembar)
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle break-words">
                              Modal Disetor (Rp)
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle">
                              %
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle break-words">
                              Jabatan
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle break-words">
                              Jml Saham (Lembar)
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle break-words">
                              Modal Disetor (Rp)
                            </th>
                            <th className="border border-black px-[2px] py-[2.5px] text-center font-normal align-middle">
                              %
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {bagianII.informasiTransaksi.ahuTable.rows.map((row) => {
                            const rowBg =
                              row.highlightRole === 'menyerahkan'
                                ? 'bg-[#fee2e2] text-black'
                                : row.highlightRole === 'menerima'
                                  ? 'bg-[#dcfce7] text-black'
                                  : row.isHighlighted
                                    ? 'bg-[#fef3c7] text-black'
                                    : '';
                            const exactPrintStyle = rowBg
                              ? ({
                                  WebkitPrintColorAdjust: 'exact',
                                  printColorAdjust: 'exact',
                                } as React.CSSProperties)
                              : undefined;
                            return (
                              <tr
                                key={`lpn-ahu-row-${row.no}`}
                                className={rowBg}
                                style={exactPrintStyle}
                              >
                                <td className="border border-black px-[2px] py-[3px] text-center align-middle tabular-nums">
                                  {row.no}
                                </td>
                                <td className="border border-black px-[3px] py-[3px] text-left align-middle break-words">
                                  {row.nama}
                                </td>
                                <td className="border border-black px-[3px] py-[3px] text-left align-middle break-words">
                                  {row.alamat}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-center align-middle break-all tabular-nums">
                                  {row.npwp}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-left align-middle break-words">
                                  {row.jabatan1}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                                  {row.saham1}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                                  {row.modal1}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums">
                                  {row.persen1}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-left align-middle break-words">
                                  {row.jabatan2}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                                  {row.saham2}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                                  {row.modal2}
                                </td>
                                <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums">
                                  {row.persen2}
                                </td>
                              </tr>
                            );
                          })}
                          <tr className="font-bold">
                            <td
                              colSpan={4}
                              className="border border-black px-[3px] py-[3px] text-center align-middle"
                            >
                              Total
                            </td>
                            <td className="border border-black px-[2px] py-[3px]" />
                            <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                              {bagianII.informasiTransaksi.ahuTable.totalSaham1}
                            </td>
                            <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                              {bagianII.informasiTransaksi.ahuTable.totalModal1}
                            </td>
                            <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums">
                              {bagianII.informasiTransaksi.ahuTable.totalPersen1}
                            </td>
                            <td className="border border-black px-[2px] py-[3px]" />
                            <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                              {bagianII.informasiTransaksi.ahuTable.totalSaham2}
                            </td>
                            <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums break-words">
                              {bagianII.informasiTransaksi.ahuTable.totalModal2}
                            </td>
                            <td className="border border-black px-[2px] py-[3px] text-right align-middle tabular-nums">
                              {bagianII.informasiTransaksi.ahuTable.totalPersen2}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* B. Informasi Wajib Pajak (Nomor 31) */}
          <div className="space-y-2 pt-2">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>B.</span>
              <span>Informasi Wajib Pajak</span>
            </div>
            <div className="pl-[28px] space-y-2">
              <p className="text-justify">{bagianII.informasiWajibPajak.intro}</p>
              <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                <tbody>
                  {bagianII.informasiWajibPajak.rows.map((row) => (
                    <tr key={row.label}>
                      <td className="w-[34%] border border-black py-1.5 px-2.5 align-top font-bold bg-[#f3f4f6]">
                        {row.label}
                      </td>
                      <td className="w-[66%] border border-black py-1.5 px-2.5 align-top text-justify">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          5
        </footer>
      </section>

      {/* HALAMAN 6 — II.C. Informasi Objek Penilaian (Nomor 32) */}
      <section
        aria-label="Bagian II.C Informasi Objek Penilaian — Halaman 6"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-3.5 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
            <span>C.</span>
            <span>Informasi Objek Penilaian</span>
          </div>

          <div className="pl-[28px] space-y-3.5">
            <p className="text-justify">{obj.intro}</p>

            {/* 1. Identitas & Profil Entitas Objek Penilaian */}
            <div className="space-y-1">
              <div className="font-bold">1. Profil Entitas Objek Penilaian</div>
              <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                <tbody>
                  {obj.identitasRows.map((row) => (
                    <tr key={row.label}>
                      <td className="w-[38%] border border-black py-1 px-2 align-top font-bold bg-[#f3f4f6]">
                        {row.label}
                      </td>
                      <td className="w-[62%] border border-black py-1 px-2 align-top">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 2. Struktur Modal & Porsi Saham */}
            <div className="space-y-1">
              <div className="font-bold">2. Struktur Modal dan Porsi Saham yang Dinilai</div>
              <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                <tbody>
                  {obj.strukturSahamRows.map((row) => (
                    <tr key={row.label}>
                      <td className="w-[38%] border border-black py-1 px-2 align-top font-bold bg-[#f3f4f6]">
                        {row.label}
                      </td>
                      <td className="w-[62%] border border-black py-1 px-2 align-top">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 3. Ringkasan Posisi Keuangan & Kondisi Usaha Historis */}
            {obj.financialYears.length > 0 && (
              <div className="space-y-1">
                <div className="font-bold">
                  3. Ringkasan Posisi Keuangan dan Kinerja Historis (dalam Rupiah, kecuali rasio)
                </div>
                <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="border border-black py-1 px-2 text-left font-bold">
                        Pos Keuangan / Rasio Kunci
                      </th>
                      {obj.financialYears.map((yr) => (
                        <th
                          key={yr}
                          className="border border-black py-1 px-2 text-right font-bold tabular-nums whitespace-nowrap"
                        >
                          Tahun {yr}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {obj.financialRows.map((row) => (
                      <tr key={row.label} className={row.isBold ? 'font-bold bg-[#f9fafb]' : ''}>
                        <td className="border border-black py-1 px-2">{row.label}</td>
                        {row.values.map((val, idx) => (
                          <td
                            key={idx}
                            className="border border-black py-1 px-2 text-right tabular-nums whitespace-nowrap"
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-justify pt-1">{obj.kondisiUsahaNote}</p>
              </div>
            )}
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          6
        </footer>
      </section>

      {/* HALAMAN 7 — III. ANALISIS DATA: A. Analisis Ekonomi Makro (Nomor 33) */}
      <section
        aria-label="Bagian III.A Analisis Ekonomi Makro — Halaman 7"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-4 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[13pt] leading-[1.15]">
            <span>III.</span>
            <span>ANALISIS DATA</span>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>A.</span>
              <span>Analisis Ekonomi Makro</span>
            </div>

            <div className="pl-[28px] space-y-2.5">
              {bagianIII.ekonomiMakro.paragraphs.map((para, idx) => (
                <p key={idx} className="text-justify">
                  {para}
                </p>
              ))}

              <div className="pt-1 space-y-1.5">
                <div className="font-bold">
                  Ringkasan Indikator Ekonomi Makro Indonesia (Basis T-1 Tahun{' '}
                  {bagianIII.referenceYear})
                </div>
                <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="w-[46%] border border-black py-1.5 px-2 text-left font-bold">
                        Indikator Ekonomi Makro
                      </th>
                      <th className="w-[22%] border border-black py-1.5 px-2 text-right font-bold whitespace-nowrap">
                        Nilai Basis T-1
                      </th>
                      <th className="w-[32%] border border-black py-1.5 px-2 text-left font-bold">
                        Sumber Data
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {bagianIII.ekonomiMakro.indicatorRows.map((row) => (
                      <tr key={row.indicator}>
                        <td className="border border-black py-1.5 px-2 align-top">
                          {row.indicator}
                        </td>
                        <td className="border border-black py-1.5 px-2 align-top text-right font-bold tabular-nums whitespace-nowrap">
                          {row.value}
                        </td>
                        <td className="border border-black py-1.5 px-2 align-top">{row.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          7
        </footer>
      </section>

      {/* HALAMAN 8 — III.B. Analisis Sektor Industri (Nomor 34) */}
      <section
        aria-label="Bagian III.B Analisis Sektor Industri — Halaman 8"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-3.5 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
            <span>B.</span>
            <span>Analisis Sektor Industri</span>
          </div>

          <div className="pl-[28px] space-y-3">
            <div className="space-y-2">
              <div className="font-bold">1. Gambaran Umum Sektor dan Siklus Hidup Bisnis</div>
              {bagianIII.sektorIndustri.overviewParagraphs.map((para, idx) => (
                <p key={idx} className="text-justify">
                  {para}
                </p>
              ))}
              <p className="text-justify">{bagianIII.sektorIndustri.siklusHidupParagraph}</p>

              {bagianIII.sektorIndustri.sectorSummaryRows.length > 0 && (
                <div className="pt-1.5 space-y-1">
                  <div className="font-bold">
                    Ringkasan Parameter Sektor Industri dan Siklus Hidup Bisnis
                  </div>
                  <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                    <tbody>
                      {bagianIII.sektorIndustri.sectorSummaryRows.map((row) => (
                        <tr key={row.label}>
                          <td className="w-[42%] border border-black py-1.5 px-2.5 align-top font-bold bg-[#f3f4f6]">
                            {row.label}
                          </td>
                          <td className="w-[58%] border border-black py-1.5 px-2.5 align-top text-justify">
                            {row.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="font-bold">2. Analisis Persaingan Industri (Five Forces Porter)</div>
              {bagianIII.sektorIndustri.fiveForcesParagraphs.map((para, idx) => (
                <p key={idx} className="text-justify">
                  {para}
                </p>
              ))}

              {bagianIII.sektorIndustri.fiveForcesRows.length > 0 && (
                <div className="pt-1.5 space-y-1">
                  <div className="font-bold">
                    Matriks Analisis Persaingan Industri (Five Forces Porter)
                  </div>
                  <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                    <thead>
                      <tr className="bg-[#d9d9d9] font-bold">
                        <th className="w-[26%] border border-black py-1.5 px-2.5 text-left align-middle">
                          Aspek Kekuatan Persaingan
                        </th>
                        <th className="w-[18%] border border-black py-1.5 px-2 text-center align-middle">
                          Tingkat Tekanan
                        </th>
                        <th className="w-[56%] border border-black py-1.5 px-2.5 text-left align-middle">
                          Faktor Utama dan Implikasi bagi Entitas
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {bagianIII.sektorIndustri.fiveForcesRows.map((row) => (
                        <tr key={row.aspect}>
                          <td className="border border-black py-1.5 px-2.5 align-top font-bold bg-[#f9fafb]">
                            {row.aspect}
                          </td>
                          <td className="border border-black py-1.5 px-2 align-top text-center font-bold">
                            {row.intensity}
                          </td>
                          <td className="border border-black py-1.5 px-2.5 align-top text-justify">
                            {row.keyFactorsAndImplication}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="font-bold">
                3. Analisis Kekuatan, Kelemahan, Peluang, dan Ancaman (SWOT)
              </div>
              {bagianIII.sektorIndustri.swotParagraphs.map((para, idx) => (
                <p key={idx} className="text-justify">
                  {para}
                </p>
              ))}

              {bagianIII.sektorIndustri.swotMatrix && (
                <div className="pt-1.5 space-y-1">
                  <div className="font-bold">
                    Matriks Analisis Kekuatan, Kelemahan, Peluang, dan Ancaman (SWOT)
                  </div>
                  <table className="w-full table-fixed border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                    <tbody>
                      <tr className="bg-[#d9d9d9] font-bold">
                        <td className="w-1/2 border border-black py-1.5 px-2.5 text-left align-middle">
                          Kekuatan (Strengths)
                        </td>
                        <td className="w-1/2 border border-black py-1.5 px-2.5 text-left align-middle">
                          Kelemahan (Weaknesses)
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black py-1.5 px-2.5 align-top">
                          <ul className="list-disc pl-4 space-y-1 text-justify">
                            {bagianIII.sektorIndustri.swotMatrix.strengths.map((pt, idx) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </td>
                        <td className="border border-black py-1.5 px-2.5 align-top">
                          <ul className="list-disc pl-4 space-y-1 text-justify">
                            {bagianIII.sektorIndustri.swotMatrix.weaknesses.map((pt, idx) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                      <tr className="bg-[#d9d9d9] font-bold">
                        <td className="w-1/2 border border-black py-1.5 px-2.5 text-left align-middle">
                          Peluang (Opportunities)
                        </td>
                        <td className="w-1/2 border border-black py-1.5 px-2.5 text-left align-middle">
                          Ancaman (Threats)
                        </td>
                      </tr>
                      <tr>
                        <td className="border border-black py-1.5 px-2.5 align-top">
                          <ul className="list-disc pl-4 space-y-1 text-justify">
                            {bagianIII.sektorIndustri.swotMatrix.opportunities.map((pt, idx) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </td>
                        <td className="border border-black py-1.5 px-2.5 align-top">
                          <ul className="list-disc pl-4 space-y-1 text-justify">
                            {bagianIII.sektorIndustri.swotMatrix.threats.map((pt, idx) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          8
        </footer>
      </section>

      {/* HALAMAN 9 — III.C. Analisis Objek Penilaian (Nomor 35) */}
      <section
        aria-label="Bagian III.C Analisis Objek Penilaian — Halaman 9"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-3 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
            <span>C.</span>
            <span>Analisis Objek Penilaian</span>
          </div>

          <div className="pl-[28px] space-y-2.5">
            {bagianIII.objekPenilaian.performanceParagraphs.map((para, idx) => (
              <p key={idx} className="text-justify">
                {para}
              </p>
            ))}

            {bagianIII.objekPenilaian.ratioYears.length > 0 && (
              <div className="pt-1 space-y-1">
                <div className="font-bold">
                  Ringkasan Rasio Keuangan Historis Objek Penilaian
                </div>
                <table
                  className={`w-full border-collapse border border-black ${ratioTableFontClass} leading-[1.15] text-black`}
                >
                  <thead>
                    <tr className="bg-[#d9d9d9]">
                      <th className="border border-black py-1 px-2 text-left font-bold">
                        Indikator Rasio Keuangan
                      </th>
                      {bagianIII.objekPenilaian.ratioYears.map((yr) => (
                        <th
                          key={yr}
                          className="border border-black py-1 px-2 text-right font-bold tabular-nums whitespace-nowrap"
                        >
                          {yr}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bagianIII.objekPenilaian.ratioRows.map((row) =>
                      row.isSectionHeader ? (
                        <tr key={row.label} className="bg-[#f3f4f6] font-bold">
                          <td
                            colSpan={bagianIII.objekPenilaian.ratioYears.length + 1}
                            className="border border-black py-1 px-2"
                          >
                            {row.label}
                          </td>
                        </tr>
                      ) : (
                        <tr key={row.label} className={row.isBold ? 'font-bold bg-[#f9fafb]' : ''}>
                          <td className="border border-black py-1 px-2">{row.label}</td>
                          {row.values.map((val, idx) => (
                            <td
                              key={idx}
                              className="border border-black py-1 px-2 text-right tabular-nums whitespace-nowrap"
                            >
                              {val}
                            </td>
                          ))}
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {bagianIII.objekPenilaian.ratioInterpretationParagraphs.map((para, idx) => (
              <p key={idx} className="text-justify pt-0.5">
                {para}
              </p>
            ))}
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          9
        </footer>
      </section>

      {/* HALAMAN 10 — III.D. Analisis Lainnya (Nomor 36) */}
      <section
        aria-label="Bagian III.D Analisis Lainnya — Halaman 10"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-3.5 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
            <span>D.</span>
            <span>Analisis Lainnya</span>
          </div>

          <div className="pl-[28px] space-y-3">
            {bagianIII.analisisLainnya.paragraphs.map((para, idx) => (
              <p key={idx} className="text-justify">
                {para}
              </p>
            ))}
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          10
        </footer>
      </section>

      {/* HALAMAN 11 — IV. PENILAIAN: A. Proses Penilaian (Nomor 37 s.d. 41) */}
      <section
        aria-label="Bagian IV.A Proses Penilaian — Halaman 11"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-4 text-[11pt] leading-[1.15] text-black">
          <div className="grid grid-cols-[28px_1fr] font-bold text-[13pt] leading-[1.15]">
            <span>IV.</span>
            <span>PENILAIAN</span>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>A.</span>
              <span>Proses Penilaian</span>
            </div>

            <div className="pl-[28px] space-y-2.5">
              <p className="text-justify indent-8">{b4.prosesPenilaian.paragrafPembuka}</p>
              <p className="text-justify indent-8">{b4.prosesPenilaian.paragrafPendekatanMetode}</p>
              {b4.prosesPenilaian.pelaksanaanParagraphs.map((para, idx) => (
                <p key={idx} className="text-justify indent-8">
                  {para}
                </p>
              ))}

              <div className="pt-1.5 space-y-1.5">
                <div className="font-bold">
                  Ringkasan Parameter dan Hasil Perhitungan Penilaian
                </div>
                <table className="w-full border-collapse border border-black text-[11pt] leading-[1.15] text-black">
                  <tbody>
                    {b4.prosesPenilaian.summaryRows.map((row, idx) => {
                      const isLast = idx === b4.prosesPenilaian.summaryRows.length - 1;
                      return (
                        <tr key={row.label} className={isLast ? 'font-bold bg-[#f9fafb]' : ''}>
                          <td className="w-[44%] border border-black py-1.5 px-2 align-top font-bold bg-[#f3f4f6]">
                            {row.label}
                          </td>
                          <td className="w-[56%] border border-black py-1.5 px-2 align-top text-justify">
                            {row.value}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          11
        </footer>
      </section>

      {/* HALAMAN 12 — IV.B. Kesimpulan Nilai & Pengesahan Tim Penilai + Mengetahui (Nomor 42 s.d. 46) */}
      <section
        aria-label="Bagian IV.B Kesimpulan Nilai dan Pengesahan — Halaman 12"
        className="lpn-body-sheet bg-white border border-slate-300 shadow-sm max-w-[820px] mx-auto px-10 sm:px-14 pt-10 pb-8 min-h-[1000px] flex flex-col justify-between text-black print:border-0 print:shadow-none print:max-w-none"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <div className="space-y-5 text-[11pt] leading-[1.15] text-black">
          <div className="space-y-3">
            <div className="grid grid-cols-[28px_1fr] font-bold text-[11pt] leading-[1.15]">
              <span>B.</span>
              <span>Kesimpulan Nilai</span>
            </div>

            <div className="pl-[28px] space-y-4">
              <p className="text-justify indent-8">{b4.kesimpulanNilai.statementParagraph}</p>

              <div className="py-2 text-center space-y-1.5 leading-[1.15]">
                <div className="font-bold text-[13pt] tracking-[0.01em] tabular-nums">
                  {b4.kesimpulanNilai.nilaiFormatted}
                </div>
                <div className="text-[11pt] font-medium px-4">
                  {b4.kesimpulanNilai.nilaiTerbilang}
                </div>
              </div>
            </div>
          </div>

          {/* Blok Tanda Tangan Tim Penilai & Pejabat Mengetahui (Nomor 46 SE-2/PJ/2026) */}
          <div className="tte-signature-block pt-4 w-full text-black leading-[1.15]">
            <div className="text-center font-bold text-[11pt] leading-[1.15] mb-3">
              Tim Penilai
            </div>

            <table className="w-full border-collapse table-fixed">
              <tbody>
                <tr>
                  <td className="w-1/3 align-top text-left pt-1 pr-3 pb-1 pl-0 text-[11pt] leading-[1.15]">
                    <div className="leading-[1.15] pb-2">Anggota Tim</div>
                    <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
                    <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                      Ditandatangani secara elektronik
                    </div>
                    <div className="font-bold text-[11pt] leading-[1.15]">
                      {b4.pengesahan.anggotaName}
                    </div>
                  </td>
                  <td className="w-1/3 align-top text-left pt-1 pr-3 pb-1 pl-0 text-[11pt] leading-[1.15]">
                    <div className="leading-[1.15] pb-2">Ketua Tim</div>
                    <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
                    <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                      Ditandatangani secara elektronik
                    </div>
                    <div className="font-bold text-[11pt] leading-[1.15]">
                      {b4.pengesahan.ketuaName}
                    </div>
                  </td>
                  <td className="w-1/3 align-top text-left pt-1 pr-0 pb-1 pl-0 text-[11pt] leading-[1.15]">
                    <div className="leading-[1.15] pb-2">Supervisor</div>
                    <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
                    <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                      Ditandatangani secara elektronik
                    </div>
                    <div className="font-bold text-[11pt] leading-[1.15]">
                      {b4.pengesahan.supervisorName}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Pejabat Mengetahui (Nomor 46 — sesuai tingkat UPPn: KPP / Kanwil DJP / Direktorat KPDJP) */}
            <table className="w-full border-collapse table-fixed mt-8">
              <tbody>
                <tr>
                  <td className="w-1/2 align-top text-left pt-1 pr-3 pb-1 pl-0 text-[11pt] leading-[1.15]">
                    <div className="leading-[1.15]">Mengetahui,</div>
                    <div className="leading-[1.15] pb-2">{b4.pengesahan.mengetahuiJabatan}</div>
                    <div className="tte-space min-h-[90px] w-full" aria-hidden="true" />
                    <div className="text-[9pt] leading-[1.15] text-[#888888] mb-1">
                      Ditandatangani secara elektronik
                    </div>
                    <div className="font-bold text-[11pt] leading-[1.15]">
                      {b4.pengesahan.mengetahuiName}
                    </div>
                  </td>
                  <td className="w-1/2" />
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <footer className="lpn-page-num pt-6 text-center text-[9pt] leading-[1.15] text-black tabular-nums">
          12
        </footer>
      </section>
    </>
  );
};
