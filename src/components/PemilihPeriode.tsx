import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, pesanGalat } from '@/lib/api';
import { labelPeriode } from '@/lib/format';
import { geserBulan, usePeriodeAktif } from '@/lib/periode';
import { radius, warna } from '@/lib/theme';
import type { Periode } from '@/lib/types';

import { PilKecil } from './Daftar';

/**
 * Pemilih bulan buku: panah untuk mundur/maju satu bulan, ketuk nama bulan
 * untuk memilih dari daftar periode yang punya jurnal.
 *
 * `periode` adalah periode yang benar-benar dipakai server pada respons
 * terakhir, sehingga label tetap tepat walaupun pengguna belum memilih apa pun.
 */
export function PemilihPeriode({ periode }: { periode: Periode | null | undefined }) {
  const { width } = useWindowDimensions();
  const { pilihan, atur } = usePeriodeAktif();
  const [terbuka, setTerbuka] = useState(false);

  // Pilihan pengguna langsung ditampilkan tanpa menunggu respons server;
  // sebelum memilih apa pun, yang tampil adalah periode bawaan dari server.
  const aktif = pilihan ?? (periode ? { tahun: periode.tahun, bulan: periode.bulan } : null);
  const cocok = periode && aktif && periode.tahun === aktif.tahun && periode.bulan === aktif.bulan;
  const tertutup = !!(cocok && periode.tertutup);
  const label = aktif ? labelPeriode(aktif.tahun, aktif.bulan) : 'Memuat periode…';
  const nilaiAktif = aktif ? `${aktif.tahun}-${String(aktif.bulan).padStart(2, '0')}` : undefined;

  const geser = (selisih: number) => {
    if (!aktif) return;
    atur(geserBulan(aktif.tahun, aktif.bulan, selisih));
  };

  return (
    <View style={gaya.wadah}>
      <Pressable
        onPress={() => geser(-1)}
        disabled={!aktif}
        style={gaya.panah}
        accessibilityLabel="Bulan sebelumnya"
        hitSlop={8}
      >
        <Ionicons name="chevron-back" size={20} color={warna.navy} />
      </Pressable>

      <Pressable
        onPress={() => setTerbuka(true)}
        style={gaya.tengah}
        accessibilityRole="button"
        accessibilityLabel={`Periode ${label}${tertutup ? ', sudah ditutup' : ''}. Ketuk untuk memilih periode lain`}
      >
        <Ionicons name={tertutup ? 'lock-closed' : 'calendar-outline'} size={16} color={warna.teksRedup} />
        <Text style={gaya.label} numberOfLines={1}>
          {label}
        </Text>
        {tertutup && width >= 360 && <PilKecil teks="Ditutup" skema="ungu" />}
        <Ionicons name="chevron-down" size={14} color={warna.teksRedup} />
      </Pressable>

      <Pressable
        onPress={() => geser(1)}
        disabled={!aktif}
        style={gaya.panah}
        accessibilityLabel="Bulan berikutnya"
        hitSlop={8}
      >
        <Ionicons name="chevron-forward" size={20} color={warna.navy} />
      </Pressable>

      {terbuka && (
        <DaftarPeriode
          aktif={nilaiAktif}
          onTutup={() => setTerbuka(false)}
          onPilih={(p) => {
            atur({ tahun: p.tahun, bulan: p.bulan });
            setTerbuka(false);
          }}
        />
      )}
    </View>
  );
}

function DaftarPeriode({
  aktif,
  onPilih,
  onTutup,
}: {
  aktif?: string;
  onPilih: (p: Periode) => void;
  onTutup: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [daftar, setDaftar] = useState<Periode[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    api
      .get<Periode[]>('/periode')
      .then((hasil) => !batal && setDaftar(hasil))
      .catch((e) => !batal && setGalat(pesanGalat(e)));
    return () => {
      batal = true;
    };
  }, []);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onTutup}>
      <Pressable style={gaya.latarModal} onPress={onTutup} accessibilityLabel="Tutup" />
      <View style={[gaya.lembar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={gaya.pegangan} />
        <Text style={gaya.judulLembar}>Pilih periode</Text>
        {galat ? (
          <Text style={gaya.galat}>{galat}</Text>
        ) : !daftar ? (
          <ActivityIndicator color={warna.navy} style={{ marginVertical: 24 }} />
        ) : (
          <FlatList
            data={daftar}
            keyExtractor={(p) => p.nilai}
            style={{ maxHeight: 420 }}
            renderItem={({ item }) => {
              const dipilih = item.nilai === aktif;
              return (
                <Pressable
                  onPress={() => onPilih(item)}
                  style={({ pressed }) => [gaya.butir, dipilih && gaya.butirAktif, pressed && { opacity: 0.8 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[gaya.labelButir, dipilih && { color: warna.navy }]}>{item.label}</Text>
                    <Text style={gaya.subButir}>
                      {item.jumlahJurnal > 0 ? `${item.jumlahJurnal} jurnal` : 'Belum ada jurnal'}
                      {item.jumlahDraf > 0 ? ` · ${item.jumlahDraf} draf` : ''}
                    </Text>
                  </View>
                  <PilKecil teks={item.tertutup ? 'Ditutup' : 'Terbuka'} skema={item.tertutup ? 'ungu' : 'hijau'} />
                  {dipilih && <Ionicons name="checkmark" size={18} color={warna.navy} />}
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </Modal>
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
    minHeight: 48,
  },
  panah: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  tengah: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48 },
  label: { fontSize: 15, fontWeight: '700', color: warna.teks, flexShrink: 1 },
  latarModal: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  lembar: {
    backgroundColor: warna.putih,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: warna.garisInput, marginBottom: 12 },
  judulLembar: { fontSize: 17, fontWeight: '700', color: warna.teks, marginBottom: 8 },
  galat: { color: warna.merahTua, paddingVertical: 16 },
  butir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    minHeight: 56,
  },
  butirAktif: { backgroundColor: warna.biruMuda },
  labelButir: { fontSize: 15, fontWeight: '600', color: warna.teks },
  subButir: { fontSize: 12, color: warna.teksRedup, marginTop: 2 },
});
