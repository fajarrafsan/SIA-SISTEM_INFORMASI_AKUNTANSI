import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, PitaInfo, tekan } from '@/components/Daftar';
import { PitaSukses, TombolUtama } from '@/components/FormUang';
import { SisiJurnal } from '@/components/Jurnal';
import { BandingHero, CatatanHero, DeretPil, KartuHero, KORAL, MINT, PilHero } from '@/components/KartuHero';
import { Lembar } from '@/components/Lembar';
import { LembarKonfirmasi } from '@/components/LembarKonfirmasi';
import { Galat } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, hariIniIso, rupiah, tanggalPanjang, waktu } from '@/lib/format';
import { usePeriodeAktif } from '@/lib/periode';
import { warna } from '@/lib/theme';
import type { Jurnal, Pesan, PratinjauPenutupan } from '@/lib/types';
import { useApi } from '@/lib/useApi';

interface Syarat {
  beres: boolean;
  judul: string;
  sub: string;
  rute?: Href;
}

/** Draf dan neraca saldo selalu ditampilkan; penghalang lain dari server ikut di bawahnya. */
function susunSyarat(p: PratinjauPenutupan): Syarat[] {
  const draf = p.jumlahDraft;
  const lainnya = p.penghalang.filter((teks) => !/^(Masih ada|Neraca saldo|Periode ini sudah)/.test(teks));
  return [
    {
      beres: draf === 0,
      judul: draf === 0 ? 'Semua jurnal sudah diposting' : `${angka(draf)} jurnal masih draf`,
      sub: draf === 0 ? 'Tidak ada draf yang tertinggal' : 'Posting atau hapus dulu drafnya',
      rute: draf === 0 ? undefined : '/jurnal?saring=draf',
    },
    {
      beres: p.neracaSaldoSeimbang,
      judul: p.neracaSaldoSeimbang ? 'Neraca saldo seimbang' : 'Neraca saldo belum seimbang',
      sub: p.neracaSaldoSeimbang ? 'Debit sama dengan kredit' : 'Periksa akun yang selisih',
      rute: p.neracaSaldoSeimbang ? undefined : '/neraca-saldo',
    },
    ...lainnya.map((teks) => ({ beres: false, judul: teks.replace(/\.$/, ''), sub: 'Tambahkan di Data akun', rute: '/akun' as Href })),
  ];
}

export default function TutupBuku() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { tahun, bulan } = useLocalSearchParams<{ tahun: string; bulan: string }>();
  const { pengguna } = useAuth();
  const { atur } = usePeriodeAktif();
  const { data: p, galat, menyegarkan, segarkan } = useApi<PratinjauPenutupan>(`/periode/${tahun}/${bulan}`);
  const [langkah, setLangkah] = useState<'tutup' | 'buka' | null>(null);
  const [dilihat, setDilihat] = useState<Jurnal | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  if (galat && !p) return <Galat galat={galat} onUlang={segarkan} />;
  if (!p) {
    return (
      <View style={[gayaLayar.isi, { paddingHorizontal: sisi }]}>
        <KartuHero ikon="calendar-outline" label="Tutup buku" nilai={null} />
        <KerangkaDaftar baris={3} />
      </View>
    );
  }

  const label = p.periode.label;
  const manajer = !!pengguna?.manajer;
  const tertutup = p.sudahTertutup;
  const laba = p.labaBersih >= 0;
  const syarat = susunSyarat(p);
  const belumSelesai = !tertutup && p.tanggalPenutupan >= hariIniIso();
  const akibat = `${label} belum selesai. Kalau ditutup sekarang, penjualan, kasbon, dan pengeluaran bulan ini ditolak sampai bukunya dibuka lagi.`;

  /** Halaman tujuan mengikuti bulan yang sedang dilihat bersama, jadi samakan dulu dengan bulan ini. */
  const bukaDiBulanIni = (rute: Href) => {
    atur({ tahun: p.periode.tahun, bulan: p.periode.bulan });
    router.push(rute);
  };

  const jalankan = async (aksi: 'tutup' | 'buka') => {
    await api.post<Pesan>(`/periode/${tahun}/${bulan}/${aksi}`);
    setLangkah(null);
    setKabar(aksi === 'tutup' ? `Buku ${label} sudah ditutup dan dikunci.` : `Buku ${label} sudah dibuka lagi.`);
    segarkan();
  };

  const adaKaki = manajer && (tertutup || p.bisaDitutup);

  return (
    <View style={gayaLayar.layar}>
      <Stack.Screen options={{ title: label }} />
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: adaKaki ? 24 : 32 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <KartuHero
          ikon={tertutup ? 'lock-closed' : 'lock-open-outline'}
          label={`${laba ? 'Laba bersih' : 'Rugi bersih'} ${label}`}
          nilai={rupiah(Math.abs(p.labaBersih))}
          hiasan={laba ? 'hijau' : 'merah'}
        >
          <DeretPil>
            <PilHero ikon={tertutup ? 'lock-closed' : 'lock-open-outline'} teks={tertutup ? 'Buku sudah ditutup' : 'Buku masih terbuka'} />
            {p.prive !== 0 && <PilHero ikon="person-outline" teks={`Prive ${rupiah(p.prive)}`} />}
          </DeretPil>
          <BandingHero
            baris={[
              { label: 'Pendapatan', teks: rupiah(p.totalPendapatan), nilai: p.totalPendapatan, warnaBatang: MINT },
              { label: 'Beban', teks: rupiah(p.totalBeban), nilai: p.totalBeban, warnaBatang: KORAL },
            ]}
          />
          <CatatanHero>
            {tertutup && p.ditutupPada
              ? `Ditutup ${waktu(p.ditutupPada)}${p.ditutupOleh ? ` oleh ${p.ditutupOleh}` : ''}.`
              : `Jurnal penutup bertanggal ${tanggalPanjang(p.tanggalPenutupan)}.`}
          </CatatanHero>
        </KartuHero>

        {kabar && <PitaSukses>{kabar}</PitaSukses>}
        {belumSelesai && manajer && p.bisaDitutup && <PitaInfo ikon="warning" skema="kuning">{akibat}</PitaInfo>}

        {!tertutup && (
          <View style={gayaLayar.bagian}>
            <JudulSeksi>Syarat tutup buku</JudulSeksi>
            <KartuDaftar>
              {syarat.map((s, i) => {
                const { rute } = s;
                return (
                  <BarisDaftar
                    key={s.judul}
                    garis={i > 0}
                    ikon={s.beres ? 'checkmark-circle' : 'close-circle'}
                    skema={s.beres ? 'hijau' : 'merah'}
                    judul={s.judul}
                    sub={s.sub}
                    panah={!!rute}
                    label={`${s.judul}, ${s.sub}`}
                    onPress={rute ? () => bukaDiBulanIni(rute) : undefined}
                  />
                );
              })}
            </KartuDaftar>
          </View>
        )}

        <View style={gayaLayar.bagian}>
          <JudulSeksi>{tertutup ? 'Jurnal penutup' : 'Yang akan dicatat'}</JudulSeksi>
          {p.jurnalPenutup.length === 0 ? (
            <KartuKosong ikon="document-text-outline" judul={tertutup || p.bisaDitutup ? 'Tidak ada jurnal penutup' : 'Belum bisa disusun'} teks={
                tertutup || p.bisaDitutup
                  ? `Tidak ada pendapatan, beban, atau prive di ${label} yang perlu dipindahkan.`
                  : 'Rinciannya muncul setelah semua syarat di atas terpenuhi.'
              } />
          ) : (
            <KartuDaftar>
              {p.jurnalPenutup.map((j, i) => (
                <BarisDaftar
                  key={j.id ?? `pratinjau-${i}`}
                  garis={i > 0}
                  ikon={j.id === null ? 'document-text-outline' : 'lock-closed-outline'}
                  skema="ungu"
                  judul={j.keterangan ?? 'Jurnal penutup'}
                  sub={j.noBukti ?? 'Belum dicatat'}
                  nilai={rupiah(j.totalDebit)}
                  label={`${j.keterangan ?? 'Jurnal penutup'}, ${rupiah(j.totalDebit)}`}
                  petunjuk="Lihat debit dan kreditnya"
                  onPress={() => (j.id === null ? setDilihat(j) : router.push(`/jurnal/${j.id}`))}
                />
              ))}
            </KartuDaftar>
          )}
          {!manajer ? (
            <Text style={gaya.catatan}>Hanya manajer yang bisa menutup atau membuka lagi buku.</Text>
          ) : !adaKaki ? (
            <Text style={gaya.catatan}>Tombol Tutup buku muncul setelah semua syaratnya terpenuhi.</Text>
          ) : null}
        </View>
      </ScrollView>

      {adaKaki && (
        <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
          <View style={gayaLayar.isiKaki}>
            {tertutup ? (
              <Pressable onPress={() => setLangkah('buka')} accessibilityRole="button" accessibilityLabel="Buka lagi bukunya" style={(s) => [gaya.tombolBuka, tekan(s)]}>
                <Ionicons name="lock-open-outline" size={20} color={warna.merahTua} accessible={false} />
                <Text style={gaya.teksBuka}>Buka lagi bukunya</Text>
              </Pressable>
            ) : (
              <TombolUtama judul="Tutup buku" onPress={() => setLangkah('tutup')} memuat={false} />
            )}
          </View>
        </View>
      )}

      {dilihat && (
        <Lembar judul="Jurnal penutup" sub={dilihat.keterangan ?? undefined} ikon="document-text-outline" skema="ungu" onTutup={() => setDilihat(null)}>
          <View style={gaya.isiLembar}>
            <SisiJurnal judul="Debit" total={dilihat.totalDebit} baris={dilihat.baris.filter((b) => b.jenisSaldo === 'DEBIT')} nilai={(b) => b.debit} />
            <SisiJurnal judul="Kredit" total={dilihat.totalKredit} baris={dilihat.baris.filter((b) => b.jenisSaldo === 'KREDIT')} nilai={(b) => b.kredit} />
          </View>
        </Lembar>
      )}
      {langkah === 'tutup' && (
        <LembarKonfirmasi
          judul={`Tutup buku ${label}?`}
          ikon="lock-closed"
          skema="ungu"
          penjelasan={`${laba ? 'Laba' : 'Rugi'} ${rupiah(Math.abs(p.labaBersih))} dipindahkan ke modal, lalu ${label} dikunci. Jurnal di bulan itu tidak bisa ditambah atau diubah sampai bukunya dibuka lagi.`}
          tombol="Ya, tutup buku"
          bahaya={belumSelesai}
          onYa={() => jalankan('tutup')}
          onTutup={() => setLangkah(null)}
        >
          {belumSelesai && <View style={gaya.peringatan}><PitaInfo ikon="warning" skema="merah">{akibat}</PitaInfo></View>}
        </LembarKonfirmasi>
      )}
      {langkah === 'buka' && (
        <LembarKonfirmasi
          judul={`Buka lagi buku ${label}?`}
          ikon="lock-open-outline"
          skema="merah"
          penjelasan={`Jurnal penutupnya dihapus, jadi pendapatan dan beban ${label} kembali seperti sebelum ditutup. Setelah selesai memperbaiki, tutup lagi bukunya.`}
          tombol="Ya, buka lagi"
          bahaya
          onYa={() => jalankan('buka')}
          onTutup={() => setLangkah(null)}
        />
      )}
    </View>
  );
}

const gaya = StyleSheet.create({
  catatan: { color: warna.teksRedup, fontSize: 12, lineHeight: 18, textAlign: 'center', paddingHorizontal: 8 },
  tombolBuka: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18, backgroundColor: warna.merahMuda },
  teksBuka: { color: warna.merahTua, fontSize: 15, fontWeight: '800' },
  isiLembar: { gap: 18, paddingBottom: 6 },
  peringatan: { marginTop: 16 },
});
