import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, PitaInfo, TombolLainnya } from '@/components/Daftar';
import { BandingHero, CatatanHero, DeretPil, KartuHero, KORAL, MINT, PilHero } from '@/components/KartuHero';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { PemilihTahap } from '@/components/PemilihTahap';
import { Galat } from '@/components/ui';
import { angka, labelHari, rupiah, saldoSisi, tanggal } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import { tampilanJurnal } from '@/lib/gayaJurnal';
import { kelompokTanggal } from '@/lib/kelompok';
import { usePeriodeAktif } from '@/lib/periode';
import { warna } from '@/lib/theme';
import type { BarisBukuBesar, BukuBesar, SaldoNormal, SlugTahap } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const TAHAP_SAH: readonly SlugTahap[] = ['sebelum-penyesuaian', 'setelah-penyesuaian', 'setelah-penutupan'];
const PER_HALAMAN = 50;

export default function BukuBesarAkun() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const params = useLocalSearchParams<{ akunId: string; tahap?: string }>();
  const { kueri } = usePeriodeAktif();
  const [tahap, setTahap] = useState<SlugTahap>(TAHAP_SAH.find((t) => t === params.tahap) ?? 'setelah-penyesuaian');
  const [batas, setBatas] = useState(PER_HALAMAN);
  const { data, galat, menyegarkan, segarkan } = useApi<BukuBesar>(`/buku-besar/${params.akunId}`, { ...kueri, tahap });

  const r = data?.ringkasan;
  const normal: SaldoNormal = r?.akun.saldoNormal ?? 'DEBIT';
  // Seperti mutasi rekening: yang terbaru di atas, saldo awal di paling bawah.
  const mutasi = useMemo(() => (data?.baris ?? []).filter((b) => !b.saldoAwal).reverse(), [data]);
  const awal = data?.baris.find((b) => b.saldoAwal);
  const kelompok = kelompokTanggal(mutasi.slice(0, batas));

  return (
    <ScrollView
      style={gayaLayar.layar}
      contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <Stack.Screen options={{ title: r ? `${r.akun.noReff} ${r.akun.namaReff}` : 'Buku besar akun' }} />
      <PemilihPeriode periode={data?.periode} />

      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <>
          <KartuHero
            ikon={r ? gayaAkun(r.akun.noReff).ikon : 'library-outline'}
            label={r ? `Saldo ${r.akun.namaReff}` : 'Saldo akun'}
            nilai={r ? rupiah(r.saldoAkhir) : null}
            hiasan={r?.anomali ? 'merah' : 'biru'}
          >
            {r && (
              <>
                <DeretPil>
                  <PilHero ikon="pricetag-outline" teks={r.akun.tipeAkunLabel} />
                  {r.anomali ? (
                    <PilHero ikon="warning" teks={`Di sisi ${namaSisi(r.sisiSaldoAkhir)}`} bahaya />
                  ) : (
                    <PilHero ikon="checkmark-circle" teks={`Normal di ${namaSisi(normal)}`} />
                  )}
                </DeretPil>
                <BandingHero
                  baris={[
                    { label: normal === 'DEBIT' ? 'Debit, menambah' : 'Debit, mengurangi', teks: rupiah(r.totalDebit), nilai: r.totalDebit, warnaBatang: normal === 'DEBIT' ? MINT : KORAL },
                    { label: normal === 'KREDIT' ? 'Kredit, menambah' : 'Kredit, mengurangi', teks: rupiah(r.totalKredit), nilai: r.totalKredit, warnaBatang: normal === 'KREDIT' ? MINT : KORAL },
                  ]}
                />
                <CatatanHero>{`Saldo awal ${data.periode.label} ${saldoSisi(r.saldoAwal, r.sisiSaldoAwal)}.`}</CatatanHero>
              </>
            )}
          </KartuHero>

          <PemilihTahap nilai={tahap} onUbah={(t) => { setTahap(t); setBatas(PER_HALAMAN); }} sisi={sisi} tahap={data?.tahap} />

          {r?.anomali && (
            <PitaInfo ikon="warning" skema="merah">
              {`Saldo tidak normal. Akun ini biasanya bersaldo ${namaSisi(normal)}, tetapi sekarang ${namaSisi(r.sisiSaldoAkhir)}. Periksa jurnal yang memakai akun ini.`}
            </PitaInfo>
          )}

          <View style={gayaLayar.bagian}>
            <JudulSeksi kanan={data ? `${angka(mutasi.length)} jurnal` : undefined} warnaKanan={warna.teksRedup}>Mutasi</JudulSeksi>
            {!data ? (
              <KerangkaDaftar baris={4} />
            ) : (
              <>
                {mutasi.length === 0 && (
                  <KartuKosong ikon="swap-vertical-outline" judul="Tidak ada mutasi" teks={`Akun ini tidak berubah di ${data.periode.label}.`} />
                )}
                {kelompok.map((k) => (
                  <View key={k.tanggal} style={gayaLayar.kelompok}>
                    <Text style={gayaLayar.kepalaHari}>{labelHari(k.tanggal)}</Text>
                    <KartuDaftar>
                      {k.isi.map((b, i) => (
                        <BarisMutasi key={`${b.jurnalId}-${i}`} b={b} normal={normal} garis={i > 0} />
                      ))}
                    </KartuDaftar>
                  </View>
                ))}
                {mutasi.length > batas ? (
                  <TombolLainnya sisa={mutasi.length - batas} onPress={() => setBatas(batas + PER_HALAMAN)} />
                ) : (
                  awal && (
                    <KartuDaftar>
                      <BarisDaftar
                        ikon="flag-outline"
                        skema="netral"
                        judul="Saldo awal"
                        sub={tanggal(awal.tanggal)}
                        nilai={saldoSisi(awal.saldo, awal.sisi)}
                        label={`Saldo awal, ${saldoSisi(awal.saldo, awal.sisi)}`}
                      />
                    </KartuDaftar>
                  )
                )}
              </>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const namaSisi = (sisi: SaldoNormal) => (sisi === 'DEBIT' ? 'debit' : 'kredit');

function BarisMutasi({ b, normal, garis }: { b: BarisBukuBesar; normal: SaldoNormal; garis: boolean }) {
  // Buku besar tidak menyertakan tipe jurnal, jadi tampilannya ditentukan dari keterangannya saja.
  const t = tampilanJurnal({ keterangan: b.keterangan, noBukti: b.noBukti, tipe: 'UMUM' });
  const debit = b.debit > 0;
  const nominal = rupiah(debit ? b.debit : b.kredit);
  const menambah = debit === (normal === 'DEBIT');
  // Sisinya hanya disebut bila berlawanan dengan saldo normal akun ini.
  const saldo = rupiah(b.saldo) + (b.saldo && b.sisi !== normal ? ` (${namaSisi(b.sisi)})` : '');
  return (
    <BarisDaftar
      garis={garis}
      ikon={t.ikon}
      skema={t.skema}
      judul={t.judul}
      sub={t.sub}
      nilai={`${menambah ? '+' : '−'}${nominal}`}
      warnaNilai={menambah ? warna.hijauTua : warna.merahTua}
      bawahNilai={`Saldo ${saldo}`}
      label={`${t.judul}, ${t.sub}, ${debit ? 'debit' : 'kredit'} ${nominal}, saldo ${saldo}`}
      petunjuk="Lihat jurnal"
      onPress={b.jurnalId === null ? undefined : () => router.push(`/jurnal/${b.jurnalId}`)}
    />
  );
}
