import { useState, type ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { pesanGalat } from '@/lib/api';
import { warna, type Nada } from '@/lib/theme';

import { PitaGalat, TombolUtama } from './FormUang';
import { Lembar } from './Lembar';
import type { NamaIkon } from './ui';

/**
 * Langkah konfirmasi sebelum tindakan yang sulit dibatalkan. Lembarnya terkunci
 * selama {@code onYa} berjalan, dan tetap terbuka beserta pesannya bila gagal.
 */
export function LembarKonfirmasi({ judul, sub, ikon, skema, penjelasan, tombol, bahaya, onYa, onTutup, children }: {
  judul: string;
  sub?: string;
  ikon: NamaIkon;
  skema: Nada;
  penjelasan: string;
  tombol: string;
  bahaya?: boolean;
  onYa: () => Promise<void>;
  onTutup: () => void;
  children?: ReactNode;
}) {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const jalankan = async () => {
    setGalat(null);
    setSibuk(true);
    try {
      await onYa();
    } catch (e) {
      setGalat(pesanGalat(e));
      setSibuk(false);
    }
  };

  return (
    <Lembar
      judul={judul}
      sub={sub}
      ikon={ikon}
      skema={skema}
      onTutup={onTutup}
      terkunci={sibuk}
      kaki={
        <>
          {galat && <PitaGalat>{galat}</PitaGalat>}
          <TombolUtama judul={tombol} onPress={jalankan} memuat={sibuk} bahaya={bahaya} />
        </>
      }
    >
      <Text style={gaya.penjelasan}>{penjelasan}</Text>
      {children}
    </Lembar>
  );
}

const gaya = StyleSheet.create({
  penjelasan: { color: warna.teksSekunder, fontSize: 14, lineHeight: 21 },
});
