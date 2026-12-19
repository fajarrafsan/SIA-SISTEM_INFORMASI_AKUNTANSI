/**
 * Bentuk data JSON dari REST API backend (paket com.projekan.akuntansi.api).
 * Nilai uang dikirim sebagai angka; tanggal sebagai string ISO (YYYY-MM-DD).
 */

export type Role = 'STAF' | 'MANAJER';
export type TipeAkun = 'ASET' | 'KEWAJIBAN' | 'EKUITAS' | 'PENDAPATAN' | 'BEBAN';
export type SaldoNormal = 'DEBIT' | 'KREDIT';
export type JenisSaldo = 'DEBIT' | 'KREDIT';
export type TipeJurnal = 'UMUM' | 'PENYESUAIAN' | 'PENUTUP';
export type StatusJurnal = 'DRAFT' | 'POSTED';
export type StatusPeriode = 'TERBUKA' | 'TERTUTUP';
export type CaraBayar = 'TUNAI' | 'KREDIT';
export type SlugTahap = 'sebelum-penyesuaian' | 'setelah-penyesuaian' | 'setelah-penutupan';

export interface Pesan {
  pesan: string;
}

export interface Pengguna {
  id: number;
  username: string;
  email: string;
  role: Role;
  roleLabel: string;
  manajer: boolean;
}

export interface HasilMasuk {
  token: string;
  berlakuDetik: number;
  pengguna: Pengguna;
}

export interface HasilDaftar {
  pesan: string;
  emailTerkirim: boolean;
  tautanAktivasi: string | null;
  /** Akun staf baru harus disetujui manajer sebelum bisa masuk. */
  perluPersetujuan?: boolean;
}

export type StatusAkses = 'MENUNGGU' | 'AKTIF' | 'DICABUT';

export interface Staf {
  id: number;
  username: string;
  email: string;
  status: StatusAkses;
  statusLabel: string;
  emailTerverifikasi: boolean;
}

/** Password sementara untuk staf; hanya dikirim server satu kali. */
export interface SandiStaf {
  username: string;
  password: string;
}

export interface Periode {
  tahun: number;
  bulan: number;
  nilai: string;
  label: string;
  status: StatusPeriode;
  tertutup: boolean;
  jumlahJurnal: number;
  jumlahDraf: number;
}

export interface Tahap {
  slug: SlugTahap;
  label: string;
  keterangan: string;
}

export interface Akun {
  id: number;
  noReff: string;
  namaReff: string;
  keterangan: string | null;
  tipeAkun: TipeAkun;
  tipeAkunLabel: string;
  saldoNormal: SaldoNormal;
  aktif: boolean;
  kontra: boolean;
}

export interface BarisJurnal {
  id: number | null;
  accountId: number;
  noReff: string;
  namaAkun: string;
  jenisSaldo: JenisSaldo;
  debit: number;
  kredit: number;
}

export interface Jurnal {
  id: number | null;
  tanggal: string | null;
  noBukti: string | null;
  keterangan: string | null;
  tipe: TipeJurnal;
  tipeLabel: string;
  status: StatusJurnal;
  statusLabel: string;
  totalDebit: number;
  totalKredit: number;
  seimbang: boolean;
  jurnalAsalId: number | null;
  jurnalAsalNoBukti: string | null;
  dibuatOleh: string | null;
  dibuatPada: string | null;
  baris: BarisJurnal[];
  /** Tiga kolom ini hanya ada pada rincian satu jurnal, dan hanya bila terisi. */
  pembalikId?: number;
  pembalikNoBukti?: string;
  sumber?: SumberJurnal;
}

/** Catatan yang menurunkan sebuah jurnal. Untuk KASBON, id dan namanya milik pelanggan; untuk STOK, milik produk. */
export interface SumberJurnal {
  jenis: 'FAKTUR' | 'KASBON' | 'STOK';
  id: number;
  nama: string;
}

export interface JurnalRingkas {
  id: number;
  tanggal: string;
  noBukti: string;
  keterangan: string | null;
  tipe: TipeJurnal;
  status: StatusJurnal;
  total: number;
}

export interface DaftarJurnal {
  periode: Periode;
  jurnal: Jurnal[];
  jumlahJurnal: number;
  jumlahDraft: number;
  totalDebitPosted: number;
  totalKreditPosted: number;
}

export interface Tren {
  periode: string;
  label: string;
  pendapatan: number;
  beban: number;
}

export interface Dashboard {
  periode: Periode;
  totalPendapatan: number;
  totalBeban: number;
  labaBersih: number;
  margin: number | null;
  jumlahDraft: number;
  jumlahDraftPeriode: number;
  jurnalTerbaru: JurnalRingkas[];
  neracaSaldoDebit: number;
  neracaSaldoKredit: number;
  neracaSaldoSeimbang: boolean;
  tren: Tren[];
  jumlahAkun: number;
  jumlahAkunAktif: number;
}

export interface SaldoAkun {
  akun: Akun;
  totalDebit: number;
  totalKredit: number;
  saldo: number;
  sisi: SaldoNormal;
  nilaiDebit: number;
  nilaiKredit: number;
  anomali: boolean;
}

export interface NeracaSaldo {
  periode: Periode;
  tahap: Tahap;
  tahapList: Tahap[];
  judul: string;
  baris: SaldoAkun[];
  totalDebit: number;
  totalKredit: number;
  seimbang: boolean;
  selisih: number;
  jumlahAnomali: number;
  adaPenyesuaian: boolean;
  adaPenutup: boolean;
}

export interface NilaiAkun {
  accountId: number;
  noReff: string;
  namaReff: string;
  kontra: boolean;
  nilai: number;
}

export interface LabaRugi {
  pendapatan: NilaiAkun[];
  beban: NilaiAkun[];
  totalPendapatan: number;
  totalBeban: number;
  labaBersih: number;
  laba: boolean;
  istilahHasil: string;
  persenMargin: number;
  kosong: boolean;
}

export interface Neraca {
  aset: NilaiAkun[];
  kewajiban: NilaiAkun[];
  ekuitas: NilaiAkun[];
  labaBerjalan: number;
  tampilkanLabaBerjalan: boolean;
  totalAset: number;
  totalKewajiban: number;
  totalEkuitas: number;
  totalKewajibanDanEkuitas: number;
  seimbang: boolean;
  selisih: number;
}

export interface PerubahanModal {
  modalAwal: number;
  /** Negatif bila pemilik menarik modalnya langsung, bukan lewat prive. */
  setoranModal: number;
  labaBersih: number;
  prive: number;
  modalAkhir: number;
  laba: boolean;
  istilahHasil: string;
}

export interface Laporan {
  periode: Periode;
  labaRugi: LabaRugi;
  neraca: Neraca;
  perubahanModal: PerubahanModal;
}

export interface RingkasBukuBesar {
  akun: Akun;
  saldoAwal: number;
  sisiSaldoAwal: SaldoNormal;
  totalDebit: number;
  totalKredit: number;
  saldoAkhir: number;
  sisiSaldoAkhir: SaldoNormal;
  anomali: boolean;
}

export interface BarisBukuBesar {
  tanggal: string;
  jurnalId: number | null;
  noBukti: string;
  keterangan: string | null;
  debit: number;
  kredit: number;
  saldo: number;
  sisi: SaldoNormal;
  saldoAwal: boolean;
}

export interface DaftarBukuBesar {
  periode: Periode;
  tahap: Tahap;
  tahapList: Tahap[];
  akun: RingkasBukuBesar[];
}

export interface BukuBesar {
  periode: Periode;
  tahap: Tahap;
  tahapList: Tahap[];
  ringkasan: RingkasBukuBesar;
  baris: BarisBukuBesar[];
}

export interface PratinjauPenutupan {
  periode: Periode;
  tanggalPenutupan: string;
  sudahTertutup: boolean;
  jumlahDraft: number;
  bisaDitutup: boolean;
  penghalang: string[];
  totalPendapatan: number;
  totalBeban: number;
  labaBersih: number;
  prive: number;
  neracaSaldoSeimbang: boolean;
  jurnalPenutup: Jurnal[];
  ditutupPada: string | null;
  ditutupOleh: string | null;
}

export interface Pelanggan {
  id: number;
  kode: string;
  nama: string;
  alamat: string | null;
  telepon: string | null;
}

export type JenisProduk = 'FISIK' | 'ELEKTRIK' | 'JASA';
export type SumberDana = 'KAS' | 'UTANG' | 'MODAL';

export interface Produk {
  id: number;
  kode: string;
  nama: string;
  satuan: string | null;
  hargaJual: number;
  hargaPokok: number;
  stok: number;
  jenis: JenisProduk;
  jenisLabel: string;
  kategori: string | null;
  aktif: boolean;
  berstok: boolean;
  laba: number;
}

export type AlasanKoreksi = 'RUSAK' | 'HILANG' | 'SALAH_HITUNG' | 'SALAH_CATAT';

export interface KoreksiStok {
  id: number;
  tanggal: string;
  stokLama: number;
  stokBaru: number;
  /** Negatif bila stoknya berkurang. */
  selisih: number;
  alasan: AlasanKoreksi;
  alasanLabel: string;
  nilai: number;
  catatan: string | null;
  dibuatOleh: string | null;
  dibuatPada: string | null;
}

export interface ItemFaktur {
  id: number;
  produkId: number;
  kodeProduk: string;
  namaProduk: string;
  satuan: string | null;
  jenis: JenisProduk;
  kuantitas: number;
  hargaJual: number;
  hargaPokok: number;
  subtotal: number;
}

export interface RingkasFaktur {
  id: number;
  nomor: string;
  tanggal: string;
  pelanggan: Pelanggan;
  pelangganUmum: boolean;
  caraBayar: CaraBayar;
  caraBayarLabel: string;
  total: number;
  laba: number;
  jumlahItem: number;
  ringkasanItem: string;
  nomorTujuan: string | null;
  dibatalkan: boolean;
  jurnalId: number | null;
  jurnalNoBukti: string | null;
  dibuatPada: string | null;
}

export interface DaftarFaktur {
  tanggal: string;
  faktur: RingkasFaktur[];
  totalPenjualan: number;
  totalLaba: number;
  jumlahTunai: number;
  jumlahKredit: number;
  jumlahDibatalkan: number;
}

export interface Faktur {
  id: number;
  nomor: string;
  tanggal: string;
  pelanggan: Pelanggan;
  pelangganUmum: boolean;
  caraBayar: CaraBayar;
  caraBayarLabel: string;
  items: ItemFaktur[];
  total: number;
  totalPokok: number;
  labaKotor: number;
  nomorTujuan: string | null;
  catatan: string | null;
  dibuatOleh: string | null;
  dibuatPada: string | null;
  dibatalkan: boolean;
  dibatalkanPada: string | null;
  dibatalkanOleh: string | null;
  alasanBatal: string | null;
  jurnalBatalId: number | null;
  jurnalBatalNoBukti: string | null;
  jurnal: Jurnal | null;
}

export interface MutasiDeposit {
  tanggal: string;
  jurnalId: number | null;
  noBukti: string;
  keterangan: string | null;
  masuk: number;
  keluar: number;
  saldo: number;
}

export interface Deposit {
  saldo: number;
  riwayat: MutasiDeposit[];
}

export interface RingkasKasbon {
  pelanggan: Pelanggan;
  totalKasbon: number;
  totalBayar: number;
  sisa: number;
  terakhir: string | null;
}

export interface DaftarKasbon {
  totalSisa: number;
  jumlahBerutang: number;
  pelanggan: RingkasKasbon[];
}

export interface EntriKasbon {
  jenis: 'KASBON' | 'BAYAR';
  tanggal: string;
  waktu: string | null;
  keterangan: string;
  jumlah: number;
  fakturId: number | null;
  jurnalId: number | null;
  /** Hanya pada pembayaran. */
  pembayaranId: number | null;
  dibuatOleh: string | null;
  dibatalkan: boolean;
  alasanBatal: string | null;
}

export interface RincianKasbon {
  ringkasan: RingkasKasbon;
  riwayat: EntriKasbon[];
}

export interface RekapProduk {
  produkId: number;
  kode: string;
  nama: string;
  kategori: string | null;
  jenis: JenisProduk;
  kuantitas: number;
  omzet: number;
  laba: number;
}

export interface HariRekap {
  tanggal: string;
  omzet: number;
  laba: number;
  jumlahTransaksi: number;
}

export interface RekapHarian {
  tanggal: string;
  hariIni: boolean;
  jumlahTransaksi: number;
  jumlahDibatalkan: number;
  omzet: number;
  modal: number;
  laba: number;
  pengeluaran: number;
  /** Rugi dari barang rusak, hilang, atau selisih hitung; tidak ada pada server versi lama. */
  kerugianStok?: number;
  labaBersih: number;
  penjualanTunai: number;
  kasbonBaru: number;
  kasbonDiterima: number;
  kasMasuk: number;
  perProduk: RekapProduk[];
  saldoDeposit: number;
  totalKasbon: number;
  stokMenipis: Produk[];
  tren: HariRekap[];
}

export interface KategoriPengeluaran {
  akunId: number;
  noReff: string;
  nama: string;
  label: string;
}

export interface EntriPengeluaran {
  jurnalId: number;
  noBukti: string;
  tanggal: string;
  akunId: number;
  label: string;
  jumlah: number;
  keterangan: string | null;
  dibuatOleh: string | null;
  dibuatPada: string | null;
  dibatalkan: boolean;
}

export interface DaftarPengeluaran {
  periode: Periode;
  total: number;
  perKategori: { akunId: number; label: string; total: number }[];
  entri: EntriPengeluaran[];
}

export interface HasilPengeluaran {
  jurnalId: number;
  noBukti: string;
  pesan: string;
}

export const LABEL_JENIS_PRODUK: Record<JenisProduk, string> = {
  ELEKTRIK: 'Elektrik',
  FISIK: 'Barang',
  JASA: 'Jasa',
};

export const LABEL_SUMBER_DANA: Record<SumberDana, string> = {
  KAS: 'Kas toko',
  UTANG: 'Utang',
  MODAL: 'Uang pribadi',
};

/** Kategori yang lazim di konter pulsa; hanya saran, pengguna bebas mengetik sendiri. */
export const KATEGORI_UMUM = [
  'Telkomsel', 'Indosat', 'XL', 'Axis', 'Tri', 'Smartfren', 'by.U', 'PLN', 'E-wallet', 'Game', 'Aksesoris',
];

export const LABEL_TIPE_AKUN: Record<TipeAkun, string> = {
  ASET: 'Aset',
  KEWAJIBAN: 'Kewajiban',
  EKUITAS: 'Ekuitas',
  PENDAPATAN: 'Pendapatan',
  BEBAN: 'Beban',
};

/** Saldo normal yang lazim untuk setiap tipe; hanya usulan awal di form akun. */
export const SALDO_NORMAL_UMUM: Record<TipeAkun, SaldoNormal> = {
  ASET: 'DEBIT',
  KEWAJIBAN: 'KREDIT',
  EKUITAS: 'KREDIT',
  PENDAPATAN: 'KREDIT',
  BEBAN: 'DEBIT',
};

/** Digit awal nomor akun yang diwajibkan backend untuk setiap tipe. */
export const DIGIT_AWAL: Record<TipeAkun, string> = {
  ASET: '1',
  KEWAJIBAN: '2',
  EKUITAS: '3',
  PENDAPATAN: '4',
  BEBAN: '5',
};

export const LABEL_TIPE_JURNAL: Record<TipeJurnal, string> = {
  UMUM: 'Umum',
  PENYESUAIAN: 'Penyesuaian',
  PENUTUP: 'Penutup',
};
