import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, PilKecil, PitaInfo } from '@/components/Daftar';
import { BandingHero, DeretPil, KartuHero, MINT, PilHero } from '@/components/KartuHero';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { PemilihTahap } from '@/components/PemilihTahap';
import { Galat } from '@/components/ui';
import { angka, rupiah } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import { usePeriodeAktif } from '@/lib/periode';
import { warna } from '@/lib/theme';
import type { NeracaSaldo, SaldoAkun, SlugTahap } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const BIRU_MUDA = '#93c5fd';

export default function LayarNeracaSaldo() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { kueri } = usePeriodeAktif();
  const [tahap, setTahap] = useState<SlugTahap>('sebelum-penyesuaian');
  const { data, galat, menyegarkan, segarkan } = useApi<NeracaSaldo>('/neraca-saldo', { ...kueri, tahap });
  const adaIsi = !!data && data.baris.length > 0;

  return (
    <ScrollView
      style={gayaLayar.layar}
      contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <PemilihPeriode periode={data?.periode} />

      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <>
          <KartuHero
            ikon="scale-outline"
            label={data ? `Neraca saldo ${data.periode.label}` : 'Neraca saldo'}
            nilai={data ? (!adaIsi ? 'Belum ada saldo' : data.seimbang ? 'Seimbang' : 'Tidak seimbang') : null}
            hiasan={!adaIsi ? 'biru' : data.seimbang ? 'hijau' : 'merah'}
          >
            {adaIsi && (
              <>
                <DeretPil>
                  {data.seimbang ? (
                    <PilHero ikon="checkmark-circle" teks="Debit sama dengan kredit" />
                  ) : (
                    <PilHero ikon="warning" teks={`Selisih ${rupiah(Math.abs(data.selisih))}`} bahaya />
                  )}
                  {data.jumlahAnomali > 0 && <PilHero ikon="warning" teks={`${angka(data.jumlahAnomali)} saldo tidak normal`} bahaya />}
                </DeretPil>
                <BandingHero
                  baris={[
                    { label: 'Total debit', teks: rupiah(data.totalDebit), nilai: data.totalDebit, warnaBatang: MINT },
                    { label: 'Total kredit', teks: rupiah(data.totalKredit), nilai: data.totalKredit, warnaBatang: BIRU_MUDA },
                  ]}
                />
              </>
            )}
          </KartuHero>

          <PemilihTahap nilai={tahap} onUbah={setTahap} sisi={sisi} tahap={data?.tahap} />

          {adaIsi && tahap === 'setelah-penyesuaian' && !data.adaPenyesuaian && (
            <PitaInfo ikon="information-circle" skema="biru">
              Belum ada jurnal penyesuaian bulan ini, jadi hasilnya sama dengan sebelum penyesuaian.
            </PitaInfo>
          )}
          {adaIsi && tahap === 'setelah-penutupan' && !data.adaPenutup && (
            <PitaInfo ikon="information-circle" skema="biru">
              {`Buku ${data.periode.label} belum ditutup. Pilihan ini baru berguna setelah bukunya ditutup.`}
            </PitaInfo>
          )}
          {data && data.jumlahAnomali > 0 && (
            <PitaInfo ikon="warning" skema="kuning">
              Ada akun yang saldonya di sisi berlawanan dari biasanya. Ketuk akunnya untuk memeriksa jurnalnya.
            </PitaInfo>
          )}

          {!data ? (
            <KerangkaDaftar baris={5} />
          ) : !adaIsi ? (
            <KartuKosong ikon="scale-outline" judul="Belum ada saldo" teks={`Belum ada jurnal yang diposting sampai ${data.periode.label}.`} />
          ) : (
            <>
              <SisiSaldo judul="Debit" total={data.totalDebit} baris={data.baris.filter((s) => s.nilaiDebit)} nilai={(s) => s.nilaiDebit} tahap={tahap} />
              <SisiSaldo judul="Kredit" total={data.totalKredit} baris={data.baris.filter((s) => s.nilaiKredit)} nilai={(s) => s.nilaiKredit} tahap={tahap} />
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

function SisiSaldo({ judul, total, baris, nilai, tahap }: {
  judul: string;
  total: number;
  baris: SaldoAkun[];
  nilai: (s: SaldoAkun) => number;
  tahap: SlugTahap;
}) {
  if (baris.length === 0) return null;
  return (
    <View style={gayaLayar.bagian}>
      <JudulSeksi kanan={rupiah(total)}>{judul}</JudulSeksi>
      <KartuDaftar>
        {baris.map((s, i) => {
          const { ikon, skema } = gayaAkun(s.akun.noReff);
          return (
            <BarisDaftar
              key={s.akun.id}
              garis={i > 0}
              ikon={ikon}
              skema={skema}
              judul={s.akun.namaReff}
              sub={`${s.akun.noReff} · ${s.akun.tipeAkunLabel}`}
              nilai={rupiah(nilai(s))}
              warnaNilai={s.anomali ? warna.merahTua : undefined}
              bawahNilai={s.anomali ? <PilKecil teks="Tidak normal" skema="merah" /> : undefined}
              label={[`${s.akun.namaReff}, akun ${s.akun.noReff}`, `${judul.toLowerCase()} ${rupiah(nilai(s))}`, s.anomali ? 'tidak normal' : null].filter(Boolean).join(', ')}
              petunjuk="Lihat mutasi akun ini"
              onPress={() => router.push({ pathname: '/buku-besar/[akunId]', params: { akunId: String(s.akun.id), tahap } })}
            />
          );
        })}
      </KartuDaftar>
    </View>
  );
}
