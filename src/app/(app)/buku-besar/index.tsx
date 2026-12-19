import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, KolomCari, PilKecil } from '@/components/Daftar';
import { DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { PemilihTahap } from '@/components/PemilihTahap';
import { Galat } from '@/components/ui';
import { angka, rupiah, rupiahRingkas } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import { usePeriodeAktif } from '@/lib/periode';
import { warna } from '@/lib/theme';
import { LABEL_TIPE_AKUN, type DaftarBukuBesar, type RingkasBukuBesar, type SlugTahap, type TipeAkun } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const GOLONGAN: readonly TipeAkun[] = ['ASET', 'KEWAJIBAN', 'EKUITAS', 'PENDAPATAN', 'BEBAN'];
const BATAS_CARI = 8;

export default function DaftarBukuBesarLayar() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { kueri } = usePeriodeAktif();
  const [tahap, setTahap] = useState<SlugTahap>('setelah-penyesuaian');
  const [cari, setCari] = useState('');
  const { data, galat, menyegarkan, segarkan } = useApi<DaftarBukuBesar>('/buku-besar', { ...kueri, tahap });

  const semua = data?.akun ?? [];
  const kata = cari.trim().toLowerCase();
  const tersaring = kata ? semua.filter((r) => `${r.akun.noReff} ${r.akun.namaReff}`.toLowerCase().includes(kata)) : semua;
  const kelompok = GOLONGAN.map((tipe) => ({ tipe, isi: tersaring.filter((r) => r.akun.tipeAkun === tipe) })).filter((k) => k.isi.length > 0);
  const janggal = semua.filter((r) => r.anomali).length;

  return (
    <ScrollView
      style={gayaLayar.layar}
      contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <PemilihPeriode periode={data?.periode} />

      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <>
          <KartuHero
            ikon="library-outline"
            label={data ? `Buku besar ${data.periode.label}` : 'Buku besar'}
            nilai={data ? `${angka(semua.length)} akun` : null}
          >
            {semua.length > 0 && (
              <DeretPil>
                {janggal > 0 ? (
                  <PilHero ikon="warning" teks={`${angka(janggal)} saldo tidak normal`} bahaya />
                ) : (
                  <PilHero ikon="checkmark-circle" teks="Semua saldo normal" />
                )}
              </DeretPil>
            )}
          </KartuHero>

          <PemilihTahap nilai={tahap} onUbah={setTahap} sisi={sisi} tahap={data?.tahap} />

          {!data ? (
            <KerangkaDaftar baris={5} />
          ) : semua.length === 0 ? (
            <KartuKosong ikon="library-outline" judul="Buku besar masih kosong" teks={`Belum ada akun yang bersaldo atau berubah di ${data.periode.label}.`} />
          ) : (
            <>
              {semua.length >= BATAS_CARI && <KolomCari nilai={cari} onUbah={setCari} placeholder="Cari nama atau nomor akun" />}
              {kelompok.length === 0 && <KartuKosong ikon="search-outline" judul="Tidak ditemukan" teks="Coba nama atau nomor akun yang lain." />}
              {kelompok.map((k) => (
                <View key={k.tipe} style={gayaLayar.bagian}>
                  <JudulSeksi kanan={`${angka(k.isi.length)} akun`} warnaKanan={warna.teksRedup}>{LABEL_TIPE_AKUN[k.tipe]}</JudulSeksi>
                  <KartuDaftar>
                    {k.isi.map((r, i) => (
                      <BarisAkun key={r.akun.id} r={r} tahap={tahap} garis={i > 0} />
                    ))}
                  </KartuDaftar>
                </View>
              ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

function BarisAkun({ r, tahap, garis }: { r: RingkasBukuBesar; tahap: SlugTahap; garis: boolean }) {
  const { ikon, skema } = gayaAkun(r.akun.noReff);
  const sisi = r.sisiSaldoAkhir === 'DEBIT' ? 'Debit' : 'Kredit';
  const mutasi = [
    r.totalDebit ? `D ${rupiahRingkas(r.totalDebit)}` : null,
    r.totalKredit ? `K ${rupiahRingkas(r.totalKredit)}` : null,
  ].filter(Boolean);
  return (
    <BarisDaftar
      garis={garis}
      ikon={ikon}
      skema={skema}
      judul={r.akun.namaReff}
      sub={[r.akun.noReff, ...(mutasi.length ? mutasi : ['tidak berubah'])].join(' · ')}
      nilai={rupiah(r.saldoAkhir)}
      warnaNilai={r.anomali ? warna.merahTua : undefined}
      bawahNilai={r.anomali ? <PilKecil teks="Tidak normal" skema="merah" /> : r.saldoAkhir ? sisi : undefined}
      label={[
        `${r.akun.namaReff}, akun ${r.akun.noReff}`,
        `saldo ${rupiah(r.saldoAkhir)} ${sisi.toLowerCase()}`,
        r.anomali ? 'tidak normal' : null,
      ].filter(Boolean).join(', ')}
      petunjuk="Lihat mutasi akun ini"
      onPress={() => router.push({ pathname: '/buku-besar/[akunId]', params: { akunId: String(r.akun.id), tahap } })}
    />
  );
}
