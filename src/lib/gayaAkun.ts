import type { NamaIkon } from '@/components/ui';

import { gayaPengeluaran } from './gayaPengeluaran';
import type { Nada } from './theme';

export interface GayaAkun {
  ikon: NamaIkon;
  skema: Nada;
}

/** Ikon menurut nomor akun baku. */
const GAYA: Record<string, GayaAkun> = {
  '111': { ikon: 'cash-outline', skema: 'hijau' },
  '112': { ikon: 'wallet-outline', skema: 'kuning' },
  '113': { ikon: 'cube-outline', skema: 'biru' },
  '114': { ikon: 'bag-handle-outline', skema: 'hijau' },
  '115': { ikon: 'home-outline', skema: 'biru' },
  '116': { ikon: 'phone-portrait-outline', skema: 'ungu' },
  '411': { ikon: 'cart-outline', skema: 'hijau' },
  '412': { ikon: 'return-down-back-outline', skema: 'merah' },
  '413': { ikon: 'construct-outline', skema: 'hijau' },
  '511': { ikon: 'cube-outline', skema: 'biru' },
  '525': { ikon: 'trending-down-outline', skema: 'netral' },
};

/** Akun buatan sendiri mengikuti golongannya, yaitu angka pertama nomor akun. */
const GAYA_GOLONGAN: Record<string, GayaAkun> = {
  '1': { ikon: 'business-outline', skema: 'biru' },
  '2': { ikon: 'document-text-outline', skema: 'kuning' },
  '3': { ikon: 'person-outline', skema: 'ungu' },
  '4': { ikon: 'trending-up-outline', skema: 'hijau' },
};

export function gayaAkun(noReff: string): GayaAkun {
  return GAYA[noReff] ?? GAYA_GOLONGAN[noReff.charAt(0)] ?? gayaPengeluaran(noReff);
}
