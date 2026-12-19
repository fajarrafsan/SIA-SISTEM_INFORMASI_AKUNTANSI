import type { NamaIkon } from '@/components/ui';

import type { Nada } from './theme';

export interface GayaPengeluaran {
  ikon: NamaIkon;
  skema: Nada;
}

/** Ikon menurut nomor akun beban baku; akun buatan sendiri memakai ikon umum. */
const GAYA_AKUN: Record<string, GayaPengeluaran> = {
  '521': { ikon: 'people-outline', skema: 'ungu' },
  '522': { ikon: 'home-outline', skema: 'biru' },
  '523': { ikon: 'flash-outline', skema: 'kuning' },
  '524': { ikon: 'bag-handle-outline', skema: 'hijau' },
  '526': { ikon: 'megaphone-outline', skema: 'merah' },
  '529': { ikon: 'ellipsis-horizontal-circle-outline', skema: 'netral' },
};

const GAYA_UMUM: GayaPengeluaran = { ikon: 'receipt-outline', skema: 'netral' };

export function gayaPengeluaran(noReff: string | undefined): GayaPengeluaran {
  return (noReff && GAYA_AKUN[noReff]) || GAYA_UMUM;
}
