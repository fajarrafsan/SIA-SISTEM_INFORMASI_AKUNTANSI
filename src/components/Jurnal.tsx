import { View } from 'react-native';

import { rupiah } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import type { BarisJurnal } from '@/lib/types';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar } from './Daftar';

/** Semua baris di satu sisi jurnal, debit atau kredit, beserta totalnya. */
export function SisiJurnal({ judul, total, baris, nilai }: { judul: string; total: number; baris: BarisJurnal[]; nilai: (b: BarisJurnal) => number }) {
  return (
    <View style={gayaLayar.bagian}>
      <JudulSeksi kanan={rupiah(total)}>{judul}</JudulSeksi>
      <KartuDaftar>
        {baris.map((b, i) => {
          const { ikon, skema } = gayaAkun(b.noReff);
          return (
            <BarisDaftar
              key={b.id ?? i}
              garis={i > 0}
              ikon={ikon}
              skema={skema}
              judul={b.namaAkun}
              sub={`Akun ${b.noReff}`}
              nilai={rupiah(nilai(b))}
              label={`${judul}, ${b.namaAkun}, akun ${b.noReff}, ${rupiah(nilai(b))}`}
            />
          );
        })}
      </KartuDaftar>
    </View>
  );
}
