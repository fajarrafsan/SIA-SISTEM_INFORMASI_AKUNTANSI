import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { tekan } from '@/components/Daftar';
import type { NamaIkon } from '@/components/ui';
import { warna } from '@/lib/theme';

export type IsianTeks = ComponentRef<typeof TextInput>;

const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/** Isian satu baris berukuran besar dengan ikon, dipakai halaman masuk, daftar, dan pengaturan. */
export function Kolom({ ref, label, ikon, galat, petunjuk, aksesori, ...props }: TextInputProps & {
  ref?: Ref<IsianTeks>;
  label: string;
  ikon: NamaIkon;
  galat?: string;
  /** Keterangan di bawah isian; digantikan oleh {@code galat} bila ada. */
  petunjuk?: string;
  aksesori?: ReactNode;
}) {
  const [fokus, setFokus] = useState(false);
  return (
    <View>
      <Text style={gaya.label}>{label}</Text>
      <View style={[gaya.kolom, fokus && gaya.kolomFokus, galat && gaya.kolomGalat]}>
        <Ionicons name={ikon} size={20} color={fokus ? warna.utamaTua : warna.teksRedup} accessible={false} />
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={galat ?? petunjuk}
          placeholderTextColor={warna.teksSamar}
          {...props}
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          style={[gaya.isian, tanpaGarisFokus]}
        />
        {aksesori}
      </View>
      {galat ? <Text style={gaya.teksGalat}>{galat}</Text> : petunjuk ? <Text style={gaya.petunjuk}>{petunjuk}</Text> : null}
    </View>
  );
}

/** Tombol ikon di ujung kanan {@link Kolom}. */
export function TombolKolom({ ikon, label, onPress }: { ikon: NamaIkon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [gaya.aksesori, pressed && { opacity: 0.7 }]}>
      <Ionicons name={ikon} size={21} color={warna.teksRedup} accessible={false} />
    </Pressable>
  );
}

export function TombolMata({ terlihat, onUbah }: { terlihat: boolean; onUbah: (terlihat: boolean) => void }) {
  return (
    <TombolKolom
      ikon={terlihat ? 'eye-off-outline' : 'eye-outline'}
      label={terlihat ? 'Sembunyikan password' : 'Tampilkan password'}
      onPress={() => onUbah(!terlihat)}
    />
  );
}

export function TombolKedua({ judul, ikon, onPress, memuat }: { judul: string; ikon: NamaIkon; onPress: () => void; memuat?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={memuat} accessibilityRole="button" accessibilityLabel={judul} accessibilityState={{ disabled: memuat, busy: memuat }} style={(s) => [gaya.tombolKedua, tekan(s)]}>
      {memuat ? (
        <ActivityIndicator color={warna.utamaTua} />
      ) : (
        <>
          <Ionicons name={ikon} size={18} color={warna.utamaTua} accessible={false} />
          <Text style={gaya.teksKedua} numberOfLines={1}>{judul}</Text>
        </>
      )}
    </Pressable>
  );
}

const gaya = StyleSheet.create({
  label: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  kolom: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 56, paddingLeft: 16, paddingRight: 6, borderRadius: 18, backgroundColor: warna.latarLembut, borderWidth: 1, borderColor: warna.garisInput },
  kolomFokus: { borderColor: warna.utama, backgroundColor: warna.putih, boxShadow: `0 0 0 3px ${warna.utamaMuda}` },
  kolomGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  isian: { flex: 1, minWidth: 0, height: '100%', color: warna.teks, fontSize: 16, fontWeight: '600' },
  teksGalat: { color: warna.merahTua, fontSize: 12, lineHeight: 17, marginTop: 5 },
  petunjuk: { color: warna.teksRedup, fontSize: 12, lineHeight: 17, marginTop: 5 },
  aksesori: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },

  tombolKedua: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: warna.utamaMuda },
  teksKedua: { flexShrink: 1, color: warna.utamaTua, fontSize: 14, fontWeight: '800' },
});
