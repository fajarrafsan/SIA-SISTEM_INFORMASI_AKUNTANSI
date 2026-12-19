/**
 * Format angka dan tanggal gaya Indonesia.
 *
 * Ditulis manual, bukan lewat Intl, agar hasilnya sama persis di Android, iOS,
 * dan web: dukungan locale Intl di mesin JavaScript Hermes berbeda-beda antar
 * platform dan versi.
 */

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const BULAN_SINGKAT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

function kelompokRibuan(digit: string): string {
  return digit.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Angka dengan pemisah ribuan titik dan desimal koma, contoh 1.250.000,5 */
export function angka(nilai: number | null | undefined, desimal = 0): string {
  const n = Number(nilai ?? 0);
  if (!Number.isFinite(n)) return '0';
  const tanda = n < 0 ? '-' : '';
  const [bulat, pecahan] = Math.abs(n).toFixed(desimal).split('.');
  return tanda + kelompokRibuan(bulat) + (pecahan ? ',' + pecahan : '');
}

/**
 * Rupiah, contoh Rp1.250.000. Sen hanya ditampilkan bila ada, sehingga
 * nominal bulat tetap ringkas namun nilai bersen tidak tampak dibulatkan.
 */
export function rupiah(nilai: number | null | undefined): string {
  const n = Number(nilai ?? 0);
  const adaSen = Math.round(Math.abs(n) * 100) % 100 !== 0;
  const teks = angka(Math.abs(n), adaSen ? 2 : 0);
  return (n < 0 ? '-Rp' : 'Rp') + teks;
}

/** Rupiah ringkas untuk kartu dan grafik, contoh Rp1,2 jt atau Rp3,4 M. */
export function rupiahRingkas(nilai: number | null | undefined): string {
  const n = Number(nilai ?? 0);
  const mutlak = Math.abs(n);
  const tanda = n < 0 ? '-' : '';
  const satuan: [number, string][] = [
    [1e12, ' T'],
    [1e9, ' M'],
    [1e6, ' jt'],
    [1e3, ' rb'],
  ];
  for (const [batas, akhiran] of satuan) {
    if (mutlak >= batas) {
      const hasil = mutlak / batas;
      return `${tanda}Rp${angka(hasil, hasil < 10 ? 1 : 0).replace(/,0$/, '')}${akhiran}`;
    }
  }
  return tanda + 'Rp' + angka(mutlak);
}

function urai(iso: string): { tahun: number; bulan: number; hari: number } | null {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!cocok) return null;
  return { tahun: Number(cocok[1]), bulan: Number(cocok[2]), hari: Number(cocok[3]) };
}

/** 5 Agu 2026 */
export function tanggal(iso: string | null | undefined): string {
  const t = iso ? urai(iso) : null;
  if (!t) return '-';
  return `${t.hari} ${BULAN_SINGKAT[t.bulan - 1]} ${t.tahun}`;
}

/** 5 Agustus 2026 */
export function tanggalPanjang(iso: string | null | undefined): string {
  const t = iso ? urai(iso) : null;
  if (!t) return '-';
  return `${t.hari} ${NAMA_BULAN[t.bulan - 1]} ${t.tahun}`;
}

/** 5 Agu 2026, 14.05 — dari LocalDateTime ISO. */
export function waktu(iso: string | null | undefined): string {
  if (!iso) return '-';
  const jam = /T(\d{2}):(\d{2})/.exec(iso);
  return tanggal(iso) + (jam ? `, ${jam[1]}.${jam[2]}` : '');
}

export function labelPeriode(tahun: number, bulan: number): string {
  return `${NAMA_BULAN[bulan - 1]} ${tahun}`;
}

function duaDigit(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/** Tanggal hari ini (zona waktu perangkat) dalam format ISO YYYY-MM-DD. */
export function hariIniIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${duaDigit(d.getMonth() + 1)}-${duaDigit(d.getDate())}`;
}

/** Memeriksa tanggal YYYY-MM-DD yang benar-benar ada di kalender. */
export function tanggalSah(iso: string): boolean {
  const t = urai(iso);
  if (!t || iso.length !== 10) return false;
  const d = new Date(t.tahun, t.bulan - 1, t.hari);
  return d.getFullYear() === t.tahun && d.getMonth() === t.bulan - 1 && d.getDate() === t.hari;
}

/**
 * Merapikan ketikan nominal selagi diketik: hanya angka dan satu koma desimal
 * (maksimal dua digit), bagian bulatnya diberi titik ribuan.
 */
export function rapikanNominal(teks: string): string {
  const bersih = teks.replace(/[^\d,]/g, '');
  const [bulat, ...sisa] = bersih.split(',');
  const bulatRapi = kelompokRibuan(bulat.replace(/^0+(?=\d)/, ''));
  if (sisa.length === 0) return bulatRapi;
  return `${bulatRapi || '0'},${sisa.join('').slice(0, 2)}`;
}

/** Kebalikan rapikanNominal: "1.250.000,5" menjadi 1250000.5 */
export function uraiNominal(teks: string): number {
  if (!teks) return 0;
  const n = Number(teks.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/** Penjumlahan uang dalam satuan sen agar terhindar dari galat pecahan biner. */
export function jumlahkan(nilai: number[]): number {
  return nilai.reduce((total, n) => total + Math.round(n * 100), 0) / 100;
}

/** Saldo beserta sisinya, contoh "Rp1.250.000 D" atau "Rp300.000 K". */
export function saldoSisi(nilai: number | null | undefined, sisi: 'DEBIT' | 'KREDIT'): string {
  const n = Math.abs(Number(nilai ?? 0));
  if (n === 0) return rupiah(0);
  return `${rupiah(n)} ${sisi === 'DEBIT' ? 'D' : 'K'}`;
}

const NAMA_HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function keDate(iso: string): Date {
  const [t, b, h] = iso.slice(0, 10).split('-').map(Number);
  return new Date(t, b - 1, h);
}

function keIso(d: Date): string {
  return `${d.getFullYear()}-${duaDigit(d.getMonth() + 1)}-${duaDigit(d.getDate())}`;
}

/** Tanggal ISO yang digeser sejumlah hari. */
export function geserHari(iso: string, selisih: number): string {
  const d = keDate(iso);
  d.setDate(d.getDate() + selisih);
  return keIso(d);
}

/** "Hari ini", "Kemarin", atau "Sen, 10 Des 2026". */
export function labelHari(iso: string): string {
  const hariIni = hariIniIso();
  if (iso === hariIni) return 'Hari ini';
  if (iso === geserHari(hariIni, -1)) return 'Kemarin';
  return `${NAMA_HARI_SINGKAT[keDate(iso).getDay()]}, ${tanggal(iso)}`;
}

/** Nama hari singkat, contoh "Sen". */
export function hariSingkat(iso: string): string {
  return NAMA_HARI_SINGKAT[keDate(iso).getDay()];
}

/** Jam dari LocalDateTime ISO, contoh "14.05". */
export function jam(iso: string | null | undefined): string {
  const cocok = iso ? /T(\d{2}):(\d{2})/.exec(iso) : null;
  return cocok ? `${cocok[1]}.${cocok[2]}` : '';
}
