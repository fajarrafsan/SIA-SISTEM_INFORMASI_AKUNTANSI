import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BarisDaftar,
  ChipSaring,
  gayaLayar,
  KartuDaftar,
  KartuKosong,
  KerangkaDaftar,
  KolomCari,
  PilKecil,
  PitaInfo,
  tekan,
  TombolLainnya,
} from '@/components/Daftar';
import { PitaSukses } from '@/components/FormUang';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { Galat } from '@/components/ui';
import { angka, labelHari, rupiah } from '@/lib/format';
import { tampilanJurnal } from '@/lib/gayaJurnal';
import { ambilKabar } from '@/lib/kabar';
import { kelompokTanggal } from '@/lib/kelompok';
import { usePeriodeAktif } from '@/lib/periode';
import { radius, warna } from '@/lib/theme';
import type { DaftarJurnal, Jurnal } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Saring = 'semua' | 'draf' | 'penyesuaian' | 'penutup';

const SARING: readonly { nilai: Saring; label: string; cocok: (j: Jurnal) => boolean }[] = [
  { nilai: 'semua', label: 'Semua', cocok: () => true },
  { nilai: 'draf', label: 'Draf', cocok: (j) => j.status === 'DRAFT' },
  { nilai: 'penyesuaian', label: 'Penyesuaian', cocok: (j) => j.tipe === 'PENYESUAIAN' },
  { nilai: 'penutup', label: 'Penutup', cocok: (j) => j.tipe === 'PENUTUP' },
];

const PER_HALAMAN = 50;
const BATAS_CARI = 8;

/** Kata dicari di keterangan, nomor bukti, dan akunnya; angka juga dicocokkan dengan nominal. */
function cocokKata(j: Jurnal, kata: string): boolean {
  const teks = [j.keterangan, j.noBukti, ...j.baris.map((b) => `${b.noReff} ${b.namaAkun}`)].join(' ').toLowerCase();
  if (teks.includes(kata)) return true;
  const digit = kata.replace(/^rp/, '').replace(/[.\s]/g, '');
  return /^\d+$/.test(digit) && String(Math.round(j.totalDebit)).startsWith(digit);
}

export default function DaftarJurnalLayar() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const params = useLocalSearchParams<{ saring?: string }>();
  const { kueri } = usePeriodeAktif();
  const { data, galat, menyegarkan, segarkan } = useApi<DaftarJurnal>('/jurnal', kueri);
  const [saring, setSaring] = useState<Saring>(SARING.find((s) => s.nilai === params.saring)?.nilai ?? 'semua');
  const [cari, setCari] = useState('');
  const [batas, setBatas] = useState(PER_HALAMAN);
  const [kabar, setKabar] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    const titipan = ambilKabar();
    if (titipan) setKabar(titipan);
  }, []));

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  const semua = useMemo(() => data?.jurnal ?? [], [data]);
  const pilihan = SARING.map((s) => ({ ...s, jumlah: semua.filter(s.cocok).length })).filter((s) => s.nilai === 'semua' || s.jumlah > 0);
  // Saringan yang dipilih bisa tidak punya isi di bulan lain; kembali ke "Semua".
  const aktif = pilihan.find((s) => s.nilai === saring) ?? pilihan[0];
  const kata = cari.trim().toLowerCase();
  const tersaring = semua.filter((j) => aktif.cocok(j) && (!kata || cocokKata(j, kata)));
  const kelompok = kelompokTanggal(tersaring.slice(0, batas).map((j) => ({ ...j, tanggal: j.tanggal ?? '' })));

  return (
    <View style={gayaLayar.layar}>
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 100 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <PemilihPeriode periode={data?.periode} />

        {galat && !data ? (
          <Galat galat={galat} onUlang={segarkan} />
        ) : (
          <>
            <KartuHero
              ikon="book-outline"
              label={data ? `Jurnal ${data.periode.label}` : 'Jurnal'}
              nilai={data ? `${angka(data.jumlahJurnal)} jurnal` : null}
            >
              {data && data.jumlahJurnal > 0 && (
                <>
                  <DeretPil>
                    {data.jumlahDraft > 0 ? (
                      <PilHero ikon="time-outline" teks={`${angka(data.jumlahDraft)} masih draf`} bahaya />
                    ) : (
                      <PilHero ikon="checkmark-circle" teks="Semua diposting" />
                    )}
                  </DeretPil>
                  <CatatanHero>{`Total yang diposting ${rupiah(data.totalDebitPosted)}.`}</CatatanHero>
                </>
              )}
            </KartuHero>

            {kabar && <PitaSukses>{kabar}</PitaSukses>}
            {data?.periode.tertutup && (
              <PitaInfo ikon="lock-closed" skema="kuning">
                {`Buku ${data.periode.label} sudah ditutup, jadi jurnalnya tidak bisa ditambah atau diubah.`}
              </PitaInfo>
            )}

            {!data ? (
              <KerangkaDaftar baris={5} />
            ) : semua.length === 0 ? (
              <KartuKosong ikon="book-outline" judul="Belum ada jurnal" teks={`Belum ada yang dicatat di ${data.periode.label}. Penjualan dan pengeluaran otomatis masuk ke sini.`} />
            ) : (
              <View style={gayaLayar.bagian}>
                {semua.length >= BATAS_CARI && (
                  <KolomCari nilai={cari} onUbah={(t) => { setCari(t); setBatas(PER_HALAMAN); }} placeholder="Cari keterangan, akun, atau nominal" />
                )}
                {pilihan.length > 1 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -sisi }} contentContainerStyle={[gayaLayar.deret, { paddingHorizontal: sisi }]}>
                    {pilihan.map((s) => (
                      <ChipSaring
                        key={s.nilai}
                        label={s.label}
                        jumlah={s.jumlah}
                        aktif={s.nilai === aktif.nilai}
                        onPress={() => {
                          setSaring(s.nilai);
                          setBatas(PER_HALAMAN);
                        }}
                      />
                    ))}
                  </ScrollView>
                )}

                {tersaring.length === 0 && (
                  <KartuKosong ikon="search-outline" judul="Tidak ditemukan" teks="Coba kata lain, misalnya nama pelanggan, nama akun, atau nominalnya." />
                )}
                {kelompok.map((k) => (
                  <View key={k.tanggal} style={gayaLayar.kelompok}>
                    <Text style={gayaLayar.kepalaHari}>{labelHari(k.tanggal)}</Text>
                    <KartuDaftar>
                      {k.isi.map((j, i) => (
                        <BarisJurnal key={j.id} j={j} garis={i > 0} />
                      ))}
                    </KartuDaftar>
                  </View>
                ))}
                {tersaring.length > batas && <TombolLainnya sisa={tersaring.length - batas} onPress={() => setBatas(batas + PER_HALAMAN)} />}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <View style={[gaya.wadahMelayang, { paddingHorizontal: sisi, bottom: 16 + insets.bottom }]} pointerEvents="box-none">
        <Pressable
          onPress={() => router.push('/jurnal/baru')}
          accessibilityRole="button"
          accessibilityLabel="Catat jurnal"
          style={(s) => [gaya.tombolMelayang, tekan(s)]}
        >
          <Ionicons name="add" size={22} color={warna.putih} accessible={false} />
          <Text style={gaya.teksMelayang}>Catat</Text>
        </Pressable>
      </View>
    </View>
  );
}

function BarisJurnal({ j, garis }: { j: Jurnal; garis: boolean }) {
  const t = tampilanJurnal({ keterangan: j.keterangan, noBukti: j.noBukti ?? '', tipe: j.tipe });
  const draf = j.status === 'DRAFT';
  return (
    <BarisDaftar
      garis={garis}
      ikon={t.ikon}
      skema={t.skema}
      judul={t.judul}
      sub={t.sub}
      nilai={rupiah(j.totalDebit)}
      bawahNilai={draf ? <PilKecil teks="Draf" skema="kuning" /> : undefined}
      label={[t.judul, t.sub, rupiah(j.totalDebit), draf ? 'draf' : null].filter(Boolean).join(', ')}
      petunjuk="Lihat jurnal"
      onPress={() => router.push(`/jurnal/${j.id}`)}
    />
  );
}

const gaya = StyleSheet.create({
  wadahMelayang: { position: 'absolute', left: 0, right: 0, width: '100%', maxWidth: 720, marginHorizontal: 'auto', alignItems: 'flex-end' },
  tombolMelayang: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 54,
    paddingLeft: 17,
    paddingRight: 22,
    borderRadius: radius.penuh,
    backgroundColor: warna.utama,
    boxShadow: '0 10px 24px rgba(54, 75, 220, 0.35)',
  },
  teksMelayang: { color: warna.putih, fontSize: 15, fontWeight: '800' },
});
