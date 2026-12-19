import { ambilServer } from './api';
import { baca, kunciDraf, simpan } from './storage';
import type { CaraBayar } from './types';

/** Pesanan yang lebih lama dari ini dianggap sudah tidak dipakai. */
const UMUR_MAKS = 12 * 60 * 60 * 1000;

/** Isi halaman Jual yang belum menjadi transaksi. */
export interface DrafJual {
  /** Pasangan id produk dan jumlahnya; ringkas karena penyimpanan aman di HP dibatasi sekitar 2 KB. */
  item: [produkId: number, qty: number][];
  nomorTujuan: string;
  caraBayar: CaraBayar;
  pelangganId: number | null;
  catatan: string;
  /** Kosong berarti hari saat pesanannya dibuka lagi. */
  tanggal: string | null;
  /** Terisi bila pesanannya sempat dikirim tetapi belum pasti diterima server. */
  kunci: string | null;
}

// Penulisan diantrekan supaya penghapusan setelah transaksi tersimpan tidak didahului penulisan sebelumnya.
let antrean: Promise<void> = Promise.resolve();

export function simpanDraf(penggunaId: number, draf: DrafJual | null): Promise<void> {
  const isi = draf && JSON.stringify({ ...draf, server: ambilServer(), pada: Date.now() });
  antrean = antrean.then(() => simpan(kunciDraf(penggunaId), isi));
  return antrean;
}

/** Pesanan terakhir yang belum tersimpan milik pengguna ini di server yang sedang dipakai. */
export async function bacaDraf(penggunaId: number): Promise<DrafJual | null> {
  await antrean;
  const isi = await baca(kunciDraf(penggunaId));
  if (!isi) return null;
  try {
    const draf = JSON.parse(isi) as DrafJual & { server: string; pada: number };
    const berlaku = draf.server === ambilServer() && Date.now() - draf.pada < UMUR_MAKS && Array.isArray(draf.item);
    return berlaku ? draf : null;
  } catch {
    return null;
  }
}
