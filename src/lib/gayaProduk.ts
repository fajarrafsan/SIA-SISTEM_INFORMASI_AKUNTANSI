import type { NamaIkon } from '@/components/ui';
import type { Nada } from '@/lib/theme';
import type { JenisProduk } from '@/lib/types';

export interface GayaProduk {
  ikon: NamaIkon;
  skema: Nada;
}

export const GAYA_PULSA: GayaProduk = { ikon: 'phone-portrait-outline', skema: 'biru' };
export const GAYA_JASA: GayaProduk = { ikon: 'receipt-outline', skema: 'netral' };
export const GAYA_UMUM: GayaProduk = { ikon: 'receipt-outline', skema: 'netral' };
export const GAYA_BARANG: GayaProduk = { ikon: 'cube-outline', skema: 'netral' };

const ATURAN: [RegExp, GayaProduk][] = [
  [/pln|token|listrik/, { ikon: 'flash-outline', skema: 'kuning' }],
  [/kabel|charger|casing|headset|earphone|aksesori/, { ikon: 'headset-outline', skema: 'netral' }],
  [/perdana|kartu/, { ikon: 'card-outline', skema: 'netral' }],
  [/dana|ovo|gopay|shopee|e-?wallet|saldo|top ?up/, { ikon: 'wallet-outline', skema: 'hijau' }],
  [/kuota|internet|\d+ ?gb/, { ikon: 'wifi-outline', skema: 'ungu' }],
];

/** Ikon dan warna untuk produk berdasarkan nama/kategorinya, misalnya token PLN kuning dan kuota ungu. */
export function gayaProduk(teks: string, cadangan: GayaProduk = GAYA_UMUM): GayaProduk {
  const kecil = teks.toLowerCase();
  return ATURAN.find(([pola]) => pola.test(kecil))?.[1] ?? cadangan;
}

/** Gaya untuk satu produk: dari nama dan kategorinya, dengan cadangan sesuai jenis produk. */
export function gayaJenis(nama: string, kategori: string | null, jenis: JenisProduk): GayaProduk {
  const cadangan = jenis === 'ELEKTRIK' ? GAYA_PULSA : jenis === 'FISIK' ? GAYA_BARANG : GAYA_JASA;
  return gayaProduk(`${nama} ${kategori ?? ''}`, cadangan);
}
