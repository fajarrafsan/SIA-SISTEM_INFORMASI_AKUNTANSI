import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tombol } from '@/components/ui';
import { hariIniIso, labelPeriode, tanggalPanjang } from '@/lib/format';
import { geserBulan } from '@/lib/periode';
import { radius, warna } from '@/lib/theme';

const NAMA_HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function KalenderTanggal({ nilai, onPilih, onTutup, bolehMendatang }: {
  nilai: string;
  onPilih: (iso: string) => void;
  onTutup: () => void;
  /** Tanggal setelah hari ini ikut bisa dipilih, misalnya jurnal penyesuaian akhir bulan. */
  bolehMendatang?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [periode, setPeriode] = useState(() => {
    const [tahun, bulan] = nilai.split('-').map(Number);
    return { tahun, bulan };
  });
  const { tahun, bulan } = periode;
  const bulanIso = `${String(tahun).padStart(4, '0')}-${String(bulan).padStart(2, '0')}`;
  const hariIni = hariIniIso();
  const bisaMaju = bolehMendatang || bulanIso < hariIni.slice(0, 7);
  const awalPekan = (new Date(tahun, bulan - 1, 1).getDay() + 6) % 7;
  const jumlahHari = new Date(tahun, bulan, 0).getDate();
  const jumlahPekan = Math.ceil((awalPekan + jumlahHari) / 7);
  const ringkas = width < 360;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onTutup}>
      <ScrollView
        style={gaya.latar}
        contentContainerStyle={[
          gaya.isi,
          { paddingHorizontal: ringkas ? 6 : 16, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <View style={gaya.kartu} accessibilityViewIsModal>
          <View style={gaya.kepala}>
            <Text accessibilityRole="header" style={gaya.judul}>Pilih tanggal transaksi</Text>
            <TombolKalender label="Tutup kalender" ikon="close" onPress={onTutup} />
          </View>
          <View style={gaya.periode}>
            <TombolKalender label="Bulan sebelumnya" ikon="chevron-back" onPress={() => setPeriode(geserBulan(tahun, bulan, -1))} />
            <Text style={gaya.namaBulan} accessibilityLiveRegion="polite">{labelPeriode(tahun, bulan)}</Text>
            <TombolKalender label="Bulan berikutnya" ikon="chevron-forward" nonaktif={!bisaMaju} onPress={() => setPeriode(geserBulan(tahun, bulan, 1))} />
          </View>
          <View style={ringkas ? undefined : gaya.kisi}>
            <View style={gaya.pekan}>
              {NAMA_HARI.map((nama) => <Text key={nama} style={gaya.namaHari}>{nama}</Text>)}
            </View>
            {Array.from({ length: jumlahPekan }, (_, pekan) => (
              <View key={pekan} style={gaya.pekan}>
                {NAMA_HARI.map((nama, kolom) => {
                  const hari = pekan * 7 + kolom + 1 - awalPekan;
                  if (hari < 1 || hari > jumlahHari) return <View key={nama} style={gaya.hari} />;

                  const iso = `${bulanIso}-${String(hari).padStart(2, '0')}`;
                  const terpilih = iso === nilai;
                  const nonaktif = !bolehMendatang && iso > hariIni;
                  return (
                    <Pressable
                      key={nama}
                      accessibilityRole="button"
                      accessibilityLabel={tanggalPanjang(iso) + (terpilih ? ', dipilih' : '')}
                      accessibilityState={{ selected: terpilih, disabled: nonaktif }}
                      disabled={nonaktif}
                      onPress={() => onPilih(iso)}
                      style={({ pressed }) => [gaya.hari, pressed && gaya.ditekan]}
                    >
                      <View style={[gaya.nomorHari, iso === hariIni && gaya.hariIni, terpilih && gaya.terpilih]}>
                        <Text style={[gaya.angkaHari, nonaktif && gaya.nonaktif, terpilih && gaya.angkaTerpilih]}>{hari}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
          <View style={gaya.kaki}>
            <Tombol judul="Hari ini" ikon="today-outline" varian="kedua" onPress={() => onPilih(hariIni)} />
          </View>
        </View>
      </ScrollView>
    </Modal>
  );
}

function TombolKalender({ label, ikon, onPress, nonaktif }: {
  label: string;
  ikon: 'close' | 'chevron-back' | 'chevron-forward';
  onPress: () => void;
  nonaktif?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={nonaktif}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: nonaktif }}
      style={({ pressed }) => [gaya.panah, pressed && gaya.ditekan, nonaktif && gaya.nonaktif]}
    >
      <Ionicons name={ikon} size={21} color={warna.teksSekunder} accessible={false} />
    </Pressable>
  );
}

const gaya = StyleSheet.create({
  latar: { flex: 1, backgroundColor: 'rgba(16, 24, 49, 0.52)' },
  isi: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  kartu: { width: '100%', maxWidth: 400, backgroundColor: warna.putih, borderRadius: radius.xl, paddingVertical: 12, gap: 8 },
  kepala: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 18, paddingRight: 8, gap: 8 },
  judul: { flexShrink: 1, fontSize: 19, fontWeight: '800', color: warna.teks },
  periode: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: 12, backgroundColor: warna.latarLembut, borderRadius: radius.md },
  namaBulan: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '800', color: warna.teks },
  panah: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  kisi: { paddingHorizontal: 12 },
  pekan: { flexDirection: 'row' },
  namaHari: { flex: 1, textAlign: 'center', color: warna.teksRedup, fontSize: 11, fontWeight: '700', paddingVertical: 6 },
  hari: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  nomorHari: { minWidth: 34, minHeight: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  angkaHari: { fontSize: 14, fontWeight: '600', color: warna.teks, fontVariant: ['tabular-nums'] },
  hariIni: { backgroundColor: warna.utamaMuda },
  terpilih: { backgroundColor: warna.utama },
  angkaTerpilih: { color: warna.putih },
  ditekan: { backgroundColor: warna.utamaMuda },
  nonaktif: { opacity: 0.35 },
  kaki: { marginHorizontal: 14, paddingTop: 8, borderTopWidth: 1, borderTopColor: warna.garis },
});
