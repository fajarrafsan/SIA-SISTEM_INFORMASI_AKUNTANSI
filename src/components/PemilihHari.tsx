import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { geserHari, hariIniIso, labelHari, tanggalPanjang } from '@/lib/format';
import { bayangan, radius, warna } from '@/lib/theme';

import { KalenderTanggal } from './KalenderTanggal';

/** Panah menggeser satu hari. Bagian tengah membuka kalender atau kembali ke hari ini. */
export function PemilihHari({ nilai, onUbah, denganKalender = false }: { nilai: string; onUbah: (iso: string) => void; denganKalender?: boolean }) {
  const [terbuka, setTerbuka] = useState(false);
  const hariIni = hariIniIso();
  const bisaMaju = nilai < hariIni;
  const tengahNonaktif = !denganKalender && !bisaMaju;
  const label = labelHari(nilai);
  const relatif = nilai === hariIni || nilai === geserHari(hariIni, -1);

  return (
    <View style={gaya.wadah}>
      <Pressable
        onPress={() => onUbah(geserHari(nilai, -1))}
        style={({ pressed }) => [gaya.panah, pressed && gaya.tekan]}
        accessibilityRole="button"
        accessibilityLabel="Hari sebelumnya"
      >
        <Ionicons name="chevron-back" size={18} color={warna.teksSekunder} />
      </Pressable>
      <Pressable
        onPress={() => denganKalender ? setTerbuka(true) : onUbah(hariIni)}
        disabled={tengahNonaktif}
        style={({ pressed }) => [gaya.tengah, denganKalender && gaya.tengahKalender, pressed && gaya.tekan]}
        accessibilityRole="button"
        accessibilityState={{ disabled: tengahNonaktif }}
        aria-expanded={denganKalender ? terbuka : undefined}
        accessibilityLabel={denganKalender ? 'Pilih tanggal, ' + tanggalPanjang(nilai) : label + (bisaMaju ? '. Kembali ke hari ini' : ', ' + tanggalPanjang(nilai))}
      >
        {denganKalender && <Ionicons name="calendar-outline" size={17} color={warna.utamaTua} accessible={false} />}
        <View style={gaya.teksTengah}>
          <Text style={gaya.label}>{label}</Text>
          {relatif ? (
            <Text style={gaya.sub}>{tanggalPanjang(nilai)}</Text>
          ) : !denganKalender ? (
            <Text style={gaya.sub}>Kembali ke hari ini</Text>
          ) : null}
        </View>
        {denganKalender && <Ionicons name="chevron-down" size={13} color={warna.teksRedup} accessible={false} />}
      </Pressable>
      <Pressable
        onPress={() => bisaMaju && onUbah(geserHari(nilai, 1))}
        disabled={!bisaMaju}
        style={({ pressed }) => [gaya.panah, pressed && gaya.tekan, !bisaMaju && { opacity: 0.35 }]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !bisaMaju }}
        accessibilityLabel="Hari berikutnya"
      >
        <Ionicons name="chevron-forward" size={18} color={warna.teksSekunder} />
      </Pressable>
      {terbuka && (
        <KalenderTanggal
          nilai={nilai}
          onTutup={() => setTerbuka(false)}
          onPilih={(iso) => {
            setTerbuka(false);
            onUbah(iso);
          }}
        />
      )}
    </View>
  );
}

const gaya = StyleSheet.create({
  wadah: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: warna.putih,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: warna.garis,
    paddingHorizontal: 2,
    minHeight: 54,
    ...bayangan,
  },
  panah: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  tengah: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingVertical: 5 },
  tengahKalender: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  teksTengah: { flexShrink: 1, minWidth: 0 },
  label: { fontSize: 14, fontWeight: '800', color: warna.teks, textAlign: 'center' },
  sub: { fontSize: 12, color: warna.teksRedup, marginTop: 1, textAlign: 'center' },
  tekan: { backgroundColor: warna.utamaMuda },
});
