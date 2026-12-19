import { router } from 'expo-router';
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, PilKecil } from '@/components/Daftar';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { Galat } from '@/components/ui';
import { angka, hariIniIso } from '@/lib/format';
import { warna } from '@/lib/theme';
import type { Periode } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function DaftarTutupBuku() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { data, galat, menyegarkan, segarkan } = useApi<Periode[]>('/periode');

  const semua = data ?? [];
  const tertutup = semua.filter((p) => p.tertutup).length;
  const draf = semua.reduce((jumlah, p) => jumlah + p.jumlahDraf, 0);
  const tahun = [...new Set(semua.map((p) => p.tahun))];
  const terbuka = semua.length - tertutup;
  const hero = semua.length === 0 ? 'Belum ada bulan' : terbuka === 0 ? 'Semua ditutup' : `${angka(terbuka)} bulan terbuka`;

  return (
    <ScrollView
      style={gayaLayar.layar}
      contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <>
          <KartuHero ikon="calendar-outline" label="Tutup buku" nilai={data ? hero : null}>
            {data && (
              <>
                {(tertutup > 0 || draf > 0) && (
                  <DeretPil>
                    {tertutup > 0 && <PilHero ikon="lock-closed" teks={`${angka(tertutup)} bulan ditutup`} />}
                    {draf > 0 && <PilHero ikon="time-outline" teks={`${angka(draf)} jurnal draf`} bahaya />}
                  </DeretPil>
                )}
                <CatatanHero>Menutup buku memindahkan laba ke modal, lalu mengunci bulan itu supaya catatannya tidak berubah lagi.</CatatanHero>
              </>
            )}
          </KartuHero>

          {!data ? (
            <KerangkaDaftar baris={3} />
          ) : semua.length === 0 ? (
            <KartuKosong ikon="calendar-outline" judul="Belum ada bulan" teks="Bulan muncul di sini setelah ada transaksi pertama." />
          ) : (
            tahun.map((t) => (
              <View key={t} style={gayaLayar.bagian}>
                <JudulSeksi>{String(t)}</JudulSeksi>
                <KartuDaftar>
                  {semua.filter((p) => p.tahun === t).map((p, i) => (
                    <BarisBulan key={p.nilai} p={p} garis={i > 0} />
                  ))}
                </KartuDaftar>
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

function BarisBulan({ p, garis }: { p: Periode; garis: boolean }) {
  const [tahunIni, bulanIni] = hariIniIso().split('-').map(Number);
  const berjalan = p.tahun === tahunIni && p.bulan === bulanIni;
  const sub = [
    p.jumlahJurnal > 0 ? `${angka(p.jumlahJurnal)} jurnal` : 'Belum ada jurnal',
    p.jumlahDraf > 0 ? `${angka(p.jumlahDraf)} draf` : null,
    berjalan ? 'bulan ini' : null,
  ].filter(Boolean).join(' · ');
  const status = p.tertutup ? 'Ditutup' : 'Terbuka';
  return (
    <BarisDaftar
      garis={garis}
      ikon={p.tertutup ? 'lock-closed' : 'lock-open-outline'}
      skema={p.tertutup ? 'ungu' : 'hijau'}
      judul={p.label}
      sub={sub}
      bawahNilai={<PilKecil teks={status} skema={p.tertutup ? 'ungu' : 'hijau'} />}
      panah
      label={`${p.label}, ${status.toLowerCase()}, ${sub}`}
      onPress={() => router.push(`/periode/${p.tahun}/${p.bulan}`)}
    />
  );
}
