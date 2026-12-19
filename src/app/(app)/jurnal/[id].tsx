import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, BarisInfo, gayaLayar, JudulSeksi, KartuDaftar, KartuInfo, KerangkaDaftar, PitaInfo, tekan } from '@/components/Daftar';
import { PitaGalat, PitaSukses, TombolUtama } from '@/components/FormUang';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { SisiJurnal } from '@/components/Jurnal';
import { LembarKonfirmasi } from '@/components/LembarKonfirmasi';
import { Galat, Isian, type NamaIkon } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupiah, tanggal, tanggalPanjang, waktu } from '@/lib/format';
import { tampilanJurnal } from '@/lib/gayaJurnal';
import { ambilKabar, titipKabar } from '@/lib/kabar';
import { kembali } from '@/lib/navigasi';
import { warna } from '@/lib/theme';
import type { Jurnal, Pesan, SumberJurnal } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Langkah = 'posting' | 'hapus' | 'pembalik';

export default function RincianJurnal() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pengguna } = useAuth();
  const { data: j, galat, menyegarkan, segarkan } = useApi<Jurnal>(`/jurnal/${id}`);
  const [langkah, setLangkah] = useState<Langkah | null>(null);
  const [alasan, setAlasan] = useState('');
  const [kabar, setKabar] = useState<string | null>(null);

  // Bergantung pada id: setelah membalik jurnal, layar yang sama menampilkan jurnal barunya.
  useFocusEffect(useCallback(() => {
    const titipan = ambilKabar();
    if (titipan) setKabar(titipan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]));

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  if (galat && !j) return <Galat galat={galat} onUlang={segarkan} />;
  if (!j) {
    return (
      <View style={[gayaLayar.isi, { paddingHorizontal: sisi }]}>
        <KartuHero ikon="book-outline" label="Jurnal" nilai={null} />
        <KerangkaDaftar baris={3} />
      </View>
    );
  }

  const nomor = j.noBukti ?? 'Jurnal';
  const t = tampilanJurnal({ keterangan: j.keterangan, noBukti: nomor, tipe: j.tipe });
  const manajer = !!pengguna?.manajer;
  const draf = j.status === 'DRAFT';
  const bolehHapus = draf && (manajer || j.dibuatOleh === pengguna?.username);
  const bolehBalik = !draf && manajer && catatanPerbaikan(j) === null;

  const posting = async () => {
    await api.post<Jurnal>(`/jurnal/${j.id}/posting`);
    setLangkah(null);
    setKabar(`${nomor} sudah diposting dan masuk ke laporan.`);
    segarkan();
  };

  const hapus = async () => {
    await api.hapus<Pesan>(`/jurnal/${j.id}`);
    titipKabar(`Draf ${nomor} sudah dihapus.`);
    setLangkah(null);
    kembali('/jurnal');
  };

  const balik = async () => {
    const baru = await api.post<Jurnal>(`/jurnal/${j.id}/pembalik`, { alasan: alasan.trim() || null });
    titipKabar(`${nomor} sudah dibalik. Ini jurnal pembaliknya, ${baru.noBukti}.`);
    setLangkah(null);
    setAlasan('');
    router.replace(`/jurnal/${baru.id}`);
  };

  return (
    <View style={gayaLayar.layar}>
      <Stack.Screen options={{ title: nomor }} />
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: draf ? 24 : 32 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <KartuHero ikon={t.ikon} label={t.judul} nilai={rupiah(j.totalDebit)}>
          <DeretPil>
            {draf ? <PilHero ikon="time-outline" teks="Draf" bahaya /> : <PilHero ikon="checkmark-circle" teks="Diposting" />}
            <PilHero ikon="calendar-outline" teks={tanggal(j.tanggal)} />
            {j.tipe !== 'UMUM' && <PilHero ikon="pricetag-outline" teks={j.tipeLabel} />}
          </DeretPil>
          {j.keterangan && j.keterangan !== t.judul ? <CatatanHero>{j.keterangan}</CatatanHero> : null}
        </KartuHero>

        {kabar && <PitaSukses>{kabar}</PitaSukses>}
        {!j.seimbang && <PitaGalat>{`Debit ${rupiah(j.totalDebit)} tidak sama dengan kredit ${rupiah(j.totalKredit)}.`}</PitaGalat>}
        {draf && !manajer && (
          <PitaInfo ikon="time-outline" skema="kuning">Draf ini menunggu diposting manajer. Sebelum itu, angkanya belum masuk ke laporan.</PitaInfo>
        )}

        <SisiJurnal judul="Debit" total={j.totalDebit} baris={j.baris.filter((b) => b.jenisSaldo === 'DEBIT')} nilai={(b) => b.debit} />
        <SisiJurnal judul="Kredit" total={j.totalKredit} baris={j.baris.filter((b) => b.jenisSaldo === 'KREDIT')} nilai={(b) => b.kredit} />

        <View style={gayaLayar.bagian}>
          <JudulSeksi>Catatan</JudulSeksi>
          <KartuInfo>
            <BarisInfo label="Nomor bukti" nilai={nomor} />
            <BarisInfo label="Tanggal" nilai={tanggalPanjang(j.tanggal)} />
            <BarisInfo label="Jenis" nilai={j.tipeLabel} />
            <BarisInfo label="Dicatat" nilai={[waktu(j.dibuatPada), j.dibuatOleh].filter((x) => x && x !== '-').join(' · ') || '-'} />
          </KartuInfo>
          {(j.jurnalAsalId != null || j.pembalikId != null || j.sumber) && (
            <KartuDaftar>
              {j.sumber && <BarisSumber sumber={j.sumber} />}
              {j.jurnalAsalId != null && (
                <BarisDaftar
                  garis={!!j.sumber}
                  ikon="return-up-back-outline"
                  skema="merah"
                  judul="Jurnal yang dibalik"
                  sub={j.jurnalAsalNoBukti ?? `#${j.jurnalAsalId}`}
                  panah
                  label={`Jurnal yang dibalik, ${j.jurnalAsalNoBukti ?? j.jurnalAsalId}`}
                  onPress={() => router.push(`/jurnal/${j.jurnalAsalId}`)}
                />
              )}
              {j.pembalikId != null && (
                <BarisDaftar
                  garis={!!j.sumber || j.jurnalAsalId != null}
                  ikon="swap-horizontal-outline"
                  skema="merah"
                  judul="Sudah dibalik dengan"
                  sub={j.pembalikNoBukti ?? `#${j.pembalikId}`}
                  panah
                  label={`Lihat jurnal pembalik ${j.pembalikNoBukti ?? j.pembalikId}`}
                  onPress={() => router.push(`/jurnal/${j.pembalikId}`)}
                />
              )}
            </KartuDaftar>
          )}
        </View>

        {!draf && (
          <View style={gayaLayar.bagian}>
            {bolehBalik && (
              <Pressable onPress={() => setLangkah('pembalik')} accessibilityRole="button" style={(s) => [gaya.tombolBalik, tekan(s)]}>
                <Ionicons name="swap-horizontal" size={19} color={warna.teksSekunder} accessible={false} />
                <Text style={gaya.teksBalik}>Buat jurnal pembalik</Text>
              </Pressable>
            )}
            <Text style={gaya.catatan}>
              {catatanPerbaikan(j) ??
                'Jurnal yang sudah diposting tidak bisa diubah. Kalau salah, manajer membuat jurnal pembalik, lalu mencatat yang benar.'}
            </Text>
          </View>
        )}
      </ScrollView>

      {draf && (manajer || bolehHapus) && (
        <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
          <View style={[gayaLayar.isiKaki, gaya.deretAksi]}>
            {bolehHapus && (
              <Pressable
                onPress={() => setLangkah('hapus')}
                accessibilityRole="button"
                accessibilityLabel="Hapus draf"
                style={(s) => [gaya.tombolHapus, !manajer && gaya.penuh, tekan(s)]}
              >
                <Ionicons name="trash-outline" size={20} color={warna.merahTua} accessible={false} />
                <Text style={gaya.teksHapus}>{manajer ? 'Hapus' : 'Hapus draf'}</Text>
              </Pressable>
            )}
            {manajer && (
              <View style={gaya.penuh}>
                <TombolUtama judul="Posting jurnal" onPress={() => setLangkah('posting')} memuat={false} />
              </View>
            )}
          </View>
        </View>
      )}

      {langkah === 'posting' && (
        <LembarKonfirmasi
          judul="Posting jurnal?"
          sub={`${nomor} · ${rupiah(j.totalDebit)}`}
          ikon="checkmark-done"
          skema="hijau"
          penjelasan="Setelah diposting, jurnal ini masuk ke buku besar dan laporan. Jurnalnya tidak bisa diubah atau dihapus lagi, hanya bisa dibalik."
          tombol="Ya, posting"
          onYa={posting}
          onTutup={() => setLangkah(null)}
        />
      )}
      {langkah === 'hapus' && (
        <LembarKonfirmasi
          judul="Hapus draf?"
          sub={`${nomor} · ${rupiah(j.totalDebit)}`}
          ikon="trash-outline"
          skema="merah"
          penjelasan="Draf ini hilang dan tidak bisa dikembalikan. Laporan tidak berubah karena draf memang belum dihitung."
          tombol="Ya, hapus"
          bahaya
          onYa={hapus}
          onTutup={() => setLangkah(null)}
        />
      )}
      {langkah === 'pembalik' && (
        <LembarKonfirmasi
          judul="Buat jurnal pembalik?"
          sub={`${nomor} · ${rupiah(j.totalDebit)}`}
          ikon="swap-horizontal"
          skema="kuning"
          penjelasan="Aplikasi mencatat jurnal baru bertanggal hari ini dengan debit dan kredit ditukar, sehingga pengaruh jurnal ini menjadi nol. Jurnal barunya langsung diposting."
          tombol="Ya, balik jurnal"
          onYa={balik}
          onTutup={() => setLangkah(null)}
        >
          <View style={gaya.isiBalik}>
            {t.peringatanBalik && <PitaInfo ikon="warning" skema="merah">{t.peringatanBalik}</PitaInfo>}
            <Isian label="Alasan (opsional)" value={alasan} onChangeText={setAlasan} maxLength={150} placeholder="Contoh: salah akun" style={gaya.isianAlasan} />
          </View>
        </LembarKonfirmasi>
      )}
    </View>
  );
}

/** Alasan jurnal ini tidak dibalik dari sini beserta jalan keluarnya, atau null bila boleh dibalik. */
function catatanPerbaikan(j: Jurnal): string | null {
  if (j.jurnalAsalId != null) {
    return 'Ini jurnal pembalik, jadi tidak bisa dibalik lagi. Kalau pembatalannya keliru, catat transaksinya sekali lagi.';
  }
  if (j.pembalikId != null) return 'Jurnal ini sudah dibalik, sehingga pengaruhnya ke laporan menjadi nol.';
  if (j.tipe === 'PENUTUP') return 'Jurnal penutup dibatalkan dengan membuka kembali periodenya.';
  if (j.sumber?.jenis === 'FAKTUR') {
    return 'Jurnal ini dibuat dari sebuah transaksi. Kalau salah, batalkan transaksinya supaya stok dan kasbonnya ikut kembali.';
  }
  if (j.sumber?.jenis === 'KASBON') {
    return 'Jurnal ini dibuat dari pembayaran kasbon. Kalau salah, batalkan pembayarannya di riwayat kasbon supaya sisa kasbonnya ikut kembali.';
  }
  if (j.sumber?.jenis === 'STOK') {
    return 'Jurnal ini dibuat dari koreksi stok. Kalau salah, koreksi lagi stoknya supaya jumlah barangnya ikut kembali.';
  }
  return null;
}

const SUMBER: Record<SumberJurnal['jenis'], { ikon: NamaIkon; judul: string; rute: (id: number) => Href }> = {
  FAKTUR: { ikon: 'receipt-outline', judul: 'Transaksi', rute: (id) => `/faktur/${id}` },
  KASBON: { ikon: 'wallet-outline', judul: 'Kasbon', rute: (id) => `/kasbon/${id}` },
  STOK: { ikon: 'cube-outline', judul: 'Koreksi stok', rute: (id) => `/produk/koreksi?id=${id}` },
};

/** Catatan yang menurunkan jurnal ini. Koreksi stok hanya bisa dibuka manajer. */
function BarisSumber({ sumber }: { sumber: SumberJurnal }) {
  const { pengguna } = useAuth();
  const { ikon, judul, rute } = SUMBER[sumber.jenis];
  const bisaDibuka = sumber.jenis !== 'STOK' || !!pengguna?.manajer;
  return (
    <BarisDaftar
      ikon={ikon}
      skema="biru"
      judul={judul}
      sub={sumber.nama}
      panah={bisaDibuka}
      label={`${bisaDibuka ? 'Lihat ' : ''}${judul.toLowerCase()} ${sumber.nama}`}
      onPress={bisaDibuka ? () => router.push(rute(sumber.id)) : undefined}
    />
  );
}

const gaya = StyleSheet.create({
  tombolBalik: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 18, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garisInput },
  teksBalik: { color: warna.teksSekunder, fontSize: 15, fontWeight: '800' },
  catatan: { color: warna.teksRedup, fontSize: 12, lineHeight: 18, textAlign: 'center', paddingHorizontal: 8 },

  deretAksi: { flexDirection: 'row', gap: 10 },
  penuh: { flex: 1, minWidth: 0 },
  tombolHapus: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 13, borderRadius: 18, backgroundColor: warna.merahMuda },
  teksHapus: { color: warna.merahTua, fontSize: 15, fontWeight: '800' },

  isiBalik: { gap: 16, marginTop: 16 },
  isianAlasan: { marginBottom: 0 },
});
