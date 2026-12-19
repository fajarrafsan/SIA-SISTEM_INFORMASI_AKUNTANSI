import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, ChipSaring, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, KolomCari, PilKecil, tekan } from '@/components/Daftar';
import { PitaSukses } from '@/components/FormUang';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { Galat } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { angka } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import { ambilKabar } from '@/lib/kabar';
import { radius, warna } from '@/lib/theme';
import { type Akun, LABEL_TIPE_AKUN, type TipeAkun } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Saring = 'SEMUA' | TipeAkun | 'NONAKTIF';

const GOLONGAN: readonly TipeAkun[] = ['ASET', 'KEWAJIBAN', 'EKUITAS', 'PENDAPATAN', 'BEBAN'];
const BATAS_CARI = 8;

export default function DaftarAkun() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { data, galat, menyegarkan, segarkan } = useApi<Akun[]>('/akun');
  const manajer = !!useAuth().pengguna?.manajer;
  const [saring, setSaring] = useState<Saring>('SEMUA');
  const [cari, setCari] = useState('');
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

  const semua = data ?? [];
  const nonaktif = semua.filter((a) => !a.aktif).length;
  const cocok = (a: Akun, s: Saring) => (s === 'SEMUA' ? true : s === 'NONAKTIF' ? !a.aktif : a.tipeAkun === s);
  const pilihan = [
    { nilai: 'SEMUA' as Saring, label: 'Semua' },
    ...GOLONGAN.map((t) => ({ nilai: t as Saring, label: LABEL_TIPE_AKUN[t] })),
    { nilai: 'NONAKTIF' as Saring, label: 'Nonaktif' },
  ]
    .map((s) => ({ ...s, jumlah: semua.filter((a) => cocok(a, s.nilai)).length }))
    .filter((s) => s.nilai === 'SEMUA' || s.jumlah > 0);
  // Akun nonaktif terakhir bisa baru saja diaktifkan; kembali ke "Semua".
  const aktif = pilihan.find((s) => s.nilai === saring) ?? pilihan[0];
  const kata = cari.trim().toLowerCase();
  const tersaring = semua.filter((a) => cocok(a, aktif.nilai) && `${a.noReff} ${a.namaReff}`.toLowerCase().includes(kata));
  const kelompok = GOLONGAN.map((tipe) => ({ tipe, isi: tersaring.filter((a) => a.tipeAkun === tipe) })).filter((k) => k.isi.length > 0);

  return (
    <View style={gayaLayar.layar}>
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 100 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        {galat && !data ? (
          <Galat galat={galat} onUlang={segarkan} />
        ) : (
          <>
            <KartuHero ikon="list-outline" label="Data akun" nilai={data ? `${angka(semua.length - nonaktif)} akun aktif` : null}>
              {data && (
                <>
                  {nonaktif > 0 && (
                    <DeretPil>
                      <PilHero ikon="pause-circle-outline" teks={`${angka(nonaktif)} nonaktif`} />
                    </DeretPil>
                  )}
                  <CatatanHero>Akun adalah tempat mengelompokkan uang, misalnya Kas, Utang, atau Beban Listrik.</CatatanHero>
                </>
              )}
            </KartuHero>

            {kabar && <PitaSukses>{kabar}</PitaSukses>}

            {!data ? (
              <KerangkaDaftar baris={5} />
            ) : semua.length === 0 ? (
              <KartuKosong ikon="list-outline" judul="Belum ada akun" teks="Tambahkan akun pertama, misalnya 111 Kas." />
            ) : (
              <>
                <View style={gayaLayar.bagian}>
                  {semua.length >= BATAS_CARI && <KolomCari nilai={cari} onUbah={setCari} placeholder="Cari nama atau nomor akun" />}
                  {pilihan.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -sisi }} contentContainerStyle={[gayaLayar.deret, { paddingHorizontal: sisi }]}>
                      {pilihan.map((s) => (
                        <ChipSaring key={s.nilai} label={s.label} jumlah={s.jumlah} aktif={s.nilai === aktif.nilai} onPress={() => setSaring(s.nilai)} />
                      ))}
                    </ScrollView>
                  )}
                </View>

                {kelompok.length === 0 && <KartuKosong ikon="search-outline" judul="Tidak ditemukan" teks="Coba nama atau nomor akun yang lain." />}
                {kelompok.map((k) => (
                  <View key={k.tipe} style={gayaLayar.bagian}>
                    <JudulSeksi kanan={`${angka(k.isi.length)} akun`} warnaKanan={warna.teksRedup}>{LABEL_TIPE_AKUN[k.tipe]}</JudulSeksi>
                    <KartuDaftar>
                      {k.isi.map((a, i) => (
                        <BarisAkun key={a.id} a={a} garis={i > 0} bolehUbah={manajer} />
                      ))}
                    </KartuDaftar>
                  </View>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {manajer && (
        <View style={[gaya.wadahMelayang, { paddingHorizontal: sisi, bottom: 16 + insets.bottom }]} pointerEvents="box-none">
          <Pressable
            onPress={() => router.push('/akun/form')}
            accessibilityRole="button"
            accessibilityLabel="Tambah akun"
            style={(s) => [gaya.tombolMelayang, tekan(s)]}
          >
            <Ionicons name="add" size={22} color={warna.putih} accessible={false} />
            <Text style={gaya.teksMelayang}>Akun</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** Staf tidak bisa mengubah akun, jadi ketukannya membuka mutasi akun itu. */
function BarisAkun({ a, garis, bolehUbah }: { a: Akun; garis: boolean; bolehUbah: boolean }) {
  const { ikon, skema } = gayaAkun(a.noReff);
  const normal = a.saldoNormal === 'DEBIT' ? 'debit' : 'kredit';
  return (
    <BarisDaftar
      garis={garis}
      ikon={ikon}
      skema={a.aktif ? skema : 'netral'}
      judul={a.namaReff}
      sub={`${a.noReff} · biasanya di ${normal}`}
      bawahNilai={!a.aktif ? <PilKecil teks="Nonaktif" skema="netral" /> : a.kontra ? <PilKecil teks="Pengurang" skema="kuning" /> : undefined}
      panah
      label={[`${a.namaReff}, akun ${a.noReff}`, a.kontra ? 'pengurang' : null, a.aktif ? null : 'nonaktif'].filter(Boolean).join(', ')}
      petunjuk={bolehUbah ? 'Ubah akun ini' : 'Lihat mutasinya'}
      onPress={() =>
        router.push(
          bolehUbah
            ? { pathname: '/akun/form', params: { id: String(a.id) } }
            : { pathname: '/buku-besar/[akunId]', params: { akunId: String(a.id) } },
        )
      }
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
