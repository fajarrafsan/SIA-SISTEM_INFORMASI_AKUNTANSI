import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/lib/theme';
import type { SlugTahap, Tahap } from '@/lib/types';

import { ChipSaring, gayaLayar } from './Daftar';

const TAHAP: { nilai: SlugTahap; label: string }[] = [
  { nilai: 'sebelum-penyesuaian', label: 'Sebelum penyesuaian' },
  { nilai: 'setelah-penyesuaian', label: 'Setelah penyesuaian' },
  { nilai: 'setelah-penutupan', label: 'Setelah penutupan' },
];

/**
 * Pilihan tahap saldo: sebelum penyesuaian, setelah penyesuaian, atau setelah
 * penutupan. {@code sisi} adalah jarak tepi layar, agar deretnya bisa digulir
 * sampai ke tepi; {@code tahap} dari server dipakai untuk keterangannya.
 */
export function PemilihTahap({ nilai, onUbah, sisi, tahap }: {
  nilai: SlugTahap;
  onUbah: (tahap: SlugTahap) => void;
  sisi: number;
  tahap?: Tahap;
}) {
  const keterangan = tahap && !TAHAP.some((t) => t.label === tahap.keterangan) ? tahap.keterangan : null;
  return (
    <View style={gaya.wadah}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -sisi }}
        contentContainerStyle={[gayaLayar.deret, { paddingHorizontal: sisi }]}
      >
        {TAHAP.map((t) => (
          <ChipSaring key={t.nilai} label={t.label} aktif={t.nilai === nilai} onPress={() => onUbah(t.nilai)} />
        ))}
      </ScrollView>
      {keterangan && <Text style={gaya.keterangan}>{keterangan}</Text>}
    </View>
  );
}

const gaya = StyleSheet.create({
  wadah: { gap: 8 },
  keterangan: { color: warna.teksRedup, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
});
