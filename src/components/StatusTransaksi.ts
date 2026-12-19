import type { NamaIkon } from '@/components/ui';
import type { Nada } from '@/lib/theme';
import type { CaraBayar, RingkasFaktur } from '@/lib/types';

export type StatusTransaksi = CaraBayar | 'BATAL';

export const tampilanStatus = {
  TUNAI: { label: 'Tunai', nadaWarna: 'hijau', ikon: 'cash-outline' },
  KREDIT: { label: 'Kasbon', nadaWarna: 'kuning', ikon: 'wallet-outline' },
  BATAL: { label: 'Dibatalkan', nadaWarna: 'merah', ikon: 'close-circle-outline' },
} as const satisfies Record<StatusTransaksi, { label: string; nadaWarna: Nada; ikon: NamaIkon }>;

export function statusTransaksi(faktur: Pick<RingkasFaktur, 'caraBayar' | 'dibatalkan'>): StatusTransaksi {
  return faktur.dibatalkan ? 'BATAL' : faktur.caraBayar;
}
