import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableStateCallbackType,
} from 'react-native';

import { angka } from '@/lib/format';
import { nada, radius, warna, type Nada } from '@/lib/theme';

import { Kerangka } from './Kerangka';
import type { NamaIkon } from './ui';

/** Bagian daftar yang dipakai bersama oleh halaman-halaman pembukuan. */

export const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export function KartuDaftar({ children }: { children: ReactNode }) {
  return <View style={[gaya.kartu, gaya.daftar]}>{children}</View>;
}

/** Satu baris di dalam KartuDaftar; hanya bisa diketuk bila {@code onPress} diisi. */
export function BarisDaftar({ ikon, skema, judul, sub, nilai, warnaNilai, bawahNilai, garis, panah, label, petunjuk, onPress }: {
  ikon: NamaIkon;
  skema: Nada;
  judul: string;
  sub?: string | null;
  nilai?: string;
  warnaNilai?: string;
  /** Keterangan kecil atau lencana di bawah nilai. */
  bawahNilai?: ReactNode;
  garis?: boolean;
  panah?: boolean;
  label: string;
  petunjuk?: string;
  onPress?: () => void;
}) {
  const isi = (
    <>
      {garis && <View style={gaya.garis} />}
      <View style={[gaya.ikon, { backgroundColor: nada[skema].latar }]}>
        <Ionicons name={ikon} size={20} color={nada[skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <Text style={gaya.judul} numberOfLines={2}>{judul}</Text>
        {sub ? <Text style={gaya.sub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {(nilai !== undefined || bawahNilai) && (
        <View style={gaya.kanan}>
          {nilai !== undefined && <Text style={[gaya.nilai, !!warnaNilai && { color: warnaNilai }]}>{nilai}</Text>}
          {typeof bawahNilai === 'string' ? <Text style={gaya.sub}>{bawahNilai}</Text> : bawahNilai && <View style={nilai !== undefined && gaya.diBawahNilai}>{bawahNilai}</View>}
        </View>
      )}
      {panah && <Ionicons name="chevron-forward" size={18} color={warna.teksSamar} accessible={false} />}
    </>
  );
  if (!onPress) return <View style={gaya.baris} accessible accessibilityLabel={label}>{isi}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={petunjuk}
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {isi}
    </Pressable>
  );
}

export function PilKecil({ teks, skema }: { teks: string; skema: Nada }) {
  return (
    <View style={[gaya.pil, { backgroundColor: nada[skema].latar }]}>
      <Text style={[gaya.teksPil, { color: nada[skema].teks }]}>{teks}</Text>
    </View>
  );
}

export function JudulSeksi({ children, kanan, warnaKanan }: { children: string; kanan?: string; warnaKanan?: string }) {
  return (
    <View style={gaya.kepalaSeksi}>
      <Text accessibilityRole="header" aria-level={2} style={gaya.judulSeksi}>{children}</Text>
      {kanan !== undefined && <Text style={[gaya.kananSeksi, !!warnaKanan && { color: warnaKanan }]}>{kanan}</Text>}
    </View>
  );
}

export function ChipSaring({ label, jumlah, aktif, onPress }: { label: string; jumlah?: number; aktif: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: aktif }}
      accessibilityLabel={jumlah === undefined ? label : `${label}, ${jumlah}`}
      style={(s) => [gaya.chip, jumlah === undefined && gaya.chipPolos, aktif && gaya.chipAktif, tekan(s)]}
    >
      <Text style={[gaya.teksChip, aktif && gaya.teksChipAktif]}>{label}</Text>
      {jumlah !== undefined && (
        <View style={[gaya.hitung, aktif && gaya.hitungAktif]}>
          <Text style={[gaya.teksHitung, aktif && gaya.teksHitungAktif]}>{angka(jumlah)}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function KolomCari({ nilai, onUbah, placeholder }: { nilai: string; onUbah: (nilai: string) => void; placeholder: string }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={[gaya.cari, fokus && gaya.cariFokus]}>
      <Ionicons name="search-outline" size={19} color={warna.teksRedup} accessible={false} />
      <TextInput
        value={nilai}
        onChangeText={onUbah}
        placeholder={placeholder}
        placeholderTextColor={warna.teksSamar}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFokus(true)}
        onBlur={() => setFokus(false)}
        style={[gaya.isianCari, tanpaGarisFokus]}
      />
      {nilai.length > 0 && (
        <Pressable onPress={() => onUbah('')} accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={6} style={(s) => [gaya.hapusCari, tekan(s)]}>
          <Ionicons name="close-circle" size={20} color={warna.teksSamar} accessible={false} />
        </Pressable>
      )}
    </View>
  );
}

export function KartuKosong({ ikon, judul, teks }: { ikon: NamaIkon; judul: string; teks: string }) {
  return (
    <View style={[gaya.kartu, gaya.kosong]}>
      <View style={gaya.ikonKosong}>
        <Ionicons name={ikon} size={28} color={warna.utamaTua} accessible={false} />
      </View>
      <Text style={gaya.judulKosong}>{judul}</Text>
      <Text style={gaya.teksKosong}>{teks}</Text>
    </View>
  );
}

export function PitaInfo({ ikon, skema, children }: { ikon: NamaIkon; skema: Nada; children: string }) {
  return (
    <View style={[gaya.pita, { backgroundColor: nada[skema].latar }]}>
      <Ionicons name={ikon} size={19} color={nada[skema].teks} accessible={false} />
      <Text style={[gaya.teksPita, { color: nada[skema].teks }]}>{children}</Text>
    </View>
  );
}

/** Kartu putih berisi pasangan keterangan dan nilainya. */
export function KartuInfo({ children }: { children: ReactNode }) {
  return <View style={[gaya.kartu, gaya.kartuInfo]}>{children}</View>;
}

export function BarisInfo({ label, nilai, warnaNilai }: { label: string; nilai: string; warnaNilai?: string }) {
  return (
    <View style={gaya.barisInfo}>
      <Text style={gaya.labelInfo}>{label}</Text>
      <Text style={[gaya.nilaiInfo, !!warnaNilai && { color: warnaNilai }]} selectable>{nilai}</Text>
    </View>
  );
}

/** Daftar sebulan bisa ratusan baris; sisanya baru digambar setelah diminta. */
export function TombolLainnya({ sisa, onPress }: { sisa: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={(s) => [gaya.lainnya, tekan(s)]}>
      <Text style={gaya.teksLainnya}>Tampilkan {angka(sisa)} lainnya</Text>
      <Ionicons name="chevron-down" size={16} color={warna.utamaTua} accessible={false} />
    </Pressable>
  );
}

export function KerangkaDaftar({ baris = 3 }: { baris?: number }) {
  return (
    <KartuDaftar>
      {Array.from({ length: baris }, (_, i) => (
        <View key={i} style={gaya.baris}>
          {i > 0 && <View style={gaya.garis} />}
          <Kerangka style={gaya.kerangkaIkon} />
          <View style={gaya.tengah}>
            <Kerangka style={gaya.kerangkaJudul} />
            <Kerangka style={gaya.kerangkaSub} />
          </View>
        </View>
      ))}
    </KartuDaftar>
  );
}

/** Kerangka layar yang dipakai bersama; jarak tepinya menyesuaikan lebar layar. */
export const gayaLayar = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, gap: 18 },
  bagian: { gap: 12 },
  deret: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  kepalaHari: { color: warna.teksRedup, fontSize: 13, fontWeight: '700', paddingHorizontal: 6 },
  kelompok: { gap: 8 },
  kaki: { backgroundColor: warna.putih, borderTopWidth: 1, borderTopColor: warna.garis, paddingTop: 12, paddingHorizontal: 16 },
  isiKaki: { width: '100%', maxWidth: 688, alignSelf: 'center' },
});

const gaya = StyleSheet.create({
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garis: { position: 'absolute', top: 0, left: 68, right: 14, height: 1, backgroundColor: warna.garis },
  ikon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tengah: { flex: 1, minWidth: 0 },
  judul: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  sub: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  kanan: { alignItems: 'flex-end' },
  diBawahNilai: { marginTop: 4 },
  nilai: { color: warna.teks, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pil: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.penuh },
  teksPil: { fontSize: 11, fontWeight: '800' },

  kartuInfo: { paddingHorizontal: 16, paddingVertical: 6 },
  barisInfo: { flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 10 },
  labelInfo: { color: warna.teksRedup, fontSize: 13 },
  nilaiInfo: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 13, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },

  kepalaSeksi: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, paddingHorizontal: 2 },
  judulSeksi: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  kananSeksi: { flexShrink: 1, color: warna.teksSekunder, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },

  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 15, paddingRight: 8, borderRadius: radius.penuh, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garis },
  chipPolos: { paddingRight: 15 },
  chipAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },
  hitung: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  hitungAktif: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  teksHitung: { color: warna.teksRedup, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  teksHitungAktif: { color: '#a7f3d0' },

  cari: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingLeft: 16, paddingRight: 8, borderRadius: radius.penuh, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  cariFokus: { borderColor: warna.utama, boxShadow: `0 0 0 3px ${warna.utamaMuda}` },
  isianCari: { flex: 1, minWidth: 0, height: '100%', fontSize: 15, color: warna.teks },
  hapusCari: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },

  pita: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18 },
  teksPita: { flex: 1, minWidth: 0, fontSize: 13, fontWeight: '600', lineHeight: 19 },

  lainnya: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 48, borderRadius: 17, backgroundColor: warna.utamaMuda },
  teksLainnya: { color: warna.utamaTua, fontSize: 14, fontWeight: '800' },

  kerangkaIkon: { width: 42, height: 42, borderRadius: 14 },
  kerangkaJudul: { width: '55%', height: 14 },
  kerangkaSub: { width: '75%', height: 11, marginTop: 7 },
});
