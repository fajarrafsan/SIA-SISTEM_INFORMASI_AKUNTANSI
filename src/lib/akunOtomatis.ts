import type { Akun } from './types';

const NAMA_DEPOSIT = 'saldo deposit';

/** Nomor akun yang dirujuk langsung oleh backend (BaganAkunStandar), beserta kegunaannya. */
const KEGUNAAN: Record<string, string> = {
  '111': 'mencatat uang tunai dari penjualan, kasbon, dan pengeluaran',
  '112': 'mencatat penjualan kasbon',
  '113': 'mencatat stok barang',
  '211': 'mencatat belanja yang dibayar nanti',
  '311': 'mencatat modal dan menutup buku',
  '312': 'menghitung pengambilan pribadi saat menutup buku',
  '313': 'menutup buku',
  '411': 'mencatat setiap penjualan',
  '511': 'mencatat harga modal barang yang terjual',
};

export interface AkunOtomatis {
  kegunaan: string;
  /** Isian yang dipakai backend untuk mengenali akunnya. */
  dikenaliDari: 'nomor' | 'nama';
}

/** Keterangan bila akun ini dipakai aplikasi secara otomatis; null untuk akun biasa. */
export function akunOtomatis(akun: Pick<Akun, 'noReff' | 'namaReff'>): AkunOtomatis | null {
  if (akun.namaReff.trim().toLowerCase() === NAMA_DEPOSIT) {
    return { kegunaan: 'mencatat saldo di server pulsa', dikenaliDari: 'nama' };
  }
  const kegunaan = KEGUNAAN[akun.noReff];
  return kegunaan ? { kegunaan, dikenaliDari: 'nomor' } : null;
}
