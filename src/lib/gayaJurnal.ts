import type { NamaIkon } from '@/components/ui';

import type { Nada } from './theme';
import type { JurnalRingkas } from './types';

export interface TampilanJurnal {
  judul: string;
  sub: string;
  ikon: NamaIkon;
  skema: Nada;
  /**
   * Diisi bila jurnalnya hanya bayangan dari catatan lain. Membalik jurnalnya
   * saja membuat catatan asalnya tidak lagi sejalan dengan pembukuan.
   */
  peringatanBalik?: string;
}

const gabung = (...bagian: (string | null | undefined)[]) => bagian.filter(Boolean).join(' · ');

const hurufBesar = (teks: string) => teks.charAt(0).toUpperCase() + teks.slice(1);

/**
 * Keterangan jurnal otomatis ditulis untuk pembukuan ("Penjualan FJ-… kepada
 * Budi (kredit) ke 0812…"). Di daftar ponsel kalimat itu selalu terpotong, jadi
 * dipecah menjadi judul pendek dan rinciannya. Keterangan lain tampil apa adanya.
 */
export function tampilanJurnal(j: Pick<JurnalRingkas, 'keterangan' | 'noBukti' | 'tipe'>): TampilanJurnal {
  const teks = j.keterangan?.trim() ?? '';

  if (j.tipe === 'PENUTUP') {
    return { judul: teks || 'Jurnal penutup', sub: j.noBukti, ikon: 'lock-closed-outline', skema: 'ungu' };
  }
  if (j.tipe === 'PENYESUAIAN') {
    return { judul: teks || 'Jurnal penyesuaian', sub: gabung('Penyesuaian', j.noBukti), ikon: 'options-outline', skema: 'biru' };
  }

  if (/^Menutup /.test(teks)) {
    return { judul: teks, sub: j.noBukti, ikon: 'lock-closed-outline', skema: 'ungu' };
  }

  const jual = /^Penjualan (\S+) kepada (.+?) \((tunai|kredit)\)/.exec(teks);
  if (jual) {
    const kasbon = jual[3] === 'kredit';
    return {
      judul: kasbon ? 'Penjualan kasbon' : 'Penjualan tunai',
      sub: gabung(jual[2] === 'Pelanggan Umum' ? null : jual[2], jual[1]),
      ikon: 'cart-outline',
      skema: 'hijau',
    };
  }

  const balik = /^Pembalik (\S+)(?: — (?:batal )?(.+))?$/.exec(teks);
  if (balik) {
    return { judul: 'Pembatalan', sub: hurufBesar(balik[2] ?? balik[1]), ikon: 'return-up-back-outline', skema: 'merah' };
  }

  const kasbon = /^Pembayaran kasbon (.+?)(?: — (.+))?$/.exec(teks);
  if (kasbon) {
    return {
      judul: 'Kasbon dibayar',
      sub: gabung(kasbon[1], kasbon[2] ?? j.noBukti),
      ikon: 'wallet-outline',
      skema: 'biru',
    };
  }

  const deposit = /^Isi saldo deposit(?: — (.+))?$/.exec(teks);
  if (deposit) {
    return { judul: 'Isi saldo deposit', sub: deposit[1] ?? j.noBukti, ikon: 'phone-portrait-outline', skema: 'ungu' };
  }

  const keluar = /^Pengeluaran (.+?)(?: — (.+))?$/.exec(teks);
  if (keluar) {
    return { judul: `Pengeluaran ${keluar[1]}`, sub: keluar[2] ?? j.noBukti, ikon: 'remove-circle-outline', skema: 'merah' };
  }

  const stok = /^(Stok awal|Tambah stok) (?:\S+ — )?(.+?) sebanyak (\S+ \S+)/.exec(teks);
  if (stok) {
    return {
      judul: stok[1],
      sub: gabung(stok[2], stok[3]),
      ikon: 'cube-outline',
      skema: 'kuning',
      peringatanBalik: 'Hanya pembukuannya yang dibalik. Jumlah stok di halaman Produk tidak ikut berubah.',
    };
  }

  return { judul: teks || j.noBukti, sub: j.noBukti, ikon: 'document-text-outline', skema: 'netral' };
}
