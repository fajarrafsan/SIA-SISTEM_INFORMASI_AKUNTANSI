import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, KartuDaftar, KerangkaDaftar, PitaInfo, tekan } from '@/components/Daftar';
import { PitaGalat, TombolUtama } from '@/components/FormUang';
import { HanyaManajer } from '@/components/HanyaManajer';
import { LembarKonfirmasi } from '@/components/LembarKonfirmasi';
import { Galat, Isian, type NamaIkon } from '@/components/ui';
import { akunOtomatis } from '@/lib/akunOtomatis';
import { api, ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { titipKabar } from '@/lib/kabar';
import { kembali } from '@/lib/navigasi';
import { nada, warna, type Nada } from '@/lib/theme';
import { type Akun, DIGIT_AWAL, LABEL_TIPE_AKUN, type Pesan, SALDO_NORMAL_UMUM, type SaldoNormal, type TipeAkun } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const GOLONGAN: { nilai: TipeAkun; contoh: string; ikon: NamaIkon; skema: Nada }[] = [
  { nilai: 'ASET', contoh: 'Harta toko', ikon: 'business-outline', skema: 'biru' },
  { nilai: 'KEWAJIBAN', contoh: 'Utang', ikon: 'document-text-outline', skema: 'kuning' },
  { nilai: 'EKUITAS', contoh: 'Modal pemilik', ikon: 'person-outline', skema: 'ungu' },
  { nilai: 'PENDAPATAN', contoh: 'Uang masuk', ikon: 'trending-up-outline', skema: 'hijau' },
  { nilai: 'BEBAN', contoh: 'Biaya toko', ikon: 'receipt-outline', skema: 'merah' },
];

const NORMAL: { nilai: SaldoNormal; label: string }[] = [
  { nilai: 'DEBIT', label: 'Debit' },
  { nilai: 'KREDIT', label: 'Kredit' },
];

type Langkah = 'hapus' | 'ubah-otomatis';

/** Nomor tiga angka berikutnya yang belum dipakai di golongannya. */
function nomorKosong(daftar: readonly Akun[], tipe: TipeAkun): string {
  const awal = Number(DIGIT_AWAL[tipe]) * 100;
  const terpakai = new Set(daftar.map((a) => a.noReff));
  const terbesar = Math.max(awal + 10, ...daftar.filter((a) => /^\d{3}$/.test(a.noReff) && a.noReff.startsWith(DIGIT_AWAL[tipe])).map((a) => Number(a.noReff)));
  for (let n = terbesar + 1; n < awal + 100; n++) return String(n);
  for (let n = awal + 11; n < awal + 100; n++) if (!terpakai.has(String(n))) return String(n);
  return '';
}

export default function FormAkun() {
  const insets = useSafeAreaInsets();
  const { id, tipe } = useLocalSearchParams<{ id?: string; tipe?: string }>();
  const ubah = !!id;
  const { data: daftar, galat: galatMuat, segarkan } = useApi<Akun[]>('/akun');
  const { pengguna } = useAuth();
  const akun = ubah ? (daftar?.find((a) => String(a.id) === id) ?? null) : null;
  const tipeAwal = GOLONGAN.find((g) => g.nilai === tipe)?.nilai ?? 'ASET';

  const [tipeAkun, setTipeAkun] = useState<TipeAkun>(tipeAwal);
  /** null berarti masih mengikuti nomor yang disarankan. */
  const [nomorDiketik, setNomorDiketik] = useState<string | null>(null);
  const [namaReff, setNamaReff] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [saldoNormal, setSaldoNormal] = useState<SaldoNormal>(SALDO_NORMAL_UMUM[tipeAwal]);
  const [terisi, setTerisi] = useState(!ubah);
  const [sibuk, setSibuk] = useState<'simpan' | 'aktifkan' | null>(null);
  const [langkah, setLangkah] = useState<Langkah | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});

  // Isi formulir sekali saja, agar ketikan tidak tertimpa saat layar disegarkan.
  useEffect(() => {
    if (!akun || terisi) return;
    setNomorDiketik(akun.noReff);
    setNamaReff(akun.namaReff);
    setKeterangan(akun.keterangan ?? '');
    setTipeAkun(akun.tipeAkun);
    setSaldoNormal(akun.saldoNormal);
    setTerisi(true);
  }, [akun, terisi]);

  const judul = <Stack.Screen options={{ title: ubah ? 'Ubah akun' : 'Tambah akun' }} />;

  if (!pengguna?.manajer) return <>{judul}<HanyaManajer teks="Data akun hanya bisa diubah manajer." /></>;
  if (galatMuat && !daftar) return <>{judul}<Galat galat={galatMuat} onUlang={segarkan} /></>;
  if (!daftar || (ubah && akun && !terisi)) return <View style={gaya.isi}>{judul}<KerangkaDaftar baris={4} /></View>;
  if (ubah && !akun) return <>{judul}<Galat galat={new ApiError(404, 'Akun tidak ditemukan.')} onUlang={segarkan} /></>;

  const nomor = (nomorDiketik ?? nomorKosong(daftar, tipeAkun)).trim();
  const namaTipe = LABEL_TIPE_AKUN[tipeAkun].toLowerCase();
  const otomatis = akun && akunOtomatis(akun);

  /** Galat tidak berlaku lagi begitu isiannya diperbaiki. */
  const hapusGalat = (...nama: string[]) => {
    setGalat(null);
    setKolom((lama) => Object.fromEntries(Object.entries(lama).filter(([k]) => !nama.includes(k))));
  };

  const gantiTipe = (baru: TipeAkun) => {
    setTipeAkun(baru);
    setSaldoNormal(SALDO_NORMAL_UMUM[baru]);
    if (!ubah && nomorDiketik !== null && !nomorDiketik.startsWith(DIGIT_AWAL[baru])) setNomorDiketik(null);
    hapusGalat('noReff', 'tipeAkun', 'saldoNormal');
  };

  const kirim = async () => {
    setSibuk('simpan');
    const badan = { noReff: nomor, namaReff: namaReff.trim(), keterangan: keterangan.trim() || null, tipeAkun, saldoNormal };
    try {
      if (ubah) await api.put<Akun>(`/akun/${id}`, badan);
      else await api.post<Akun>('/akun', badan);
      titipKabar(`Akun ${nomor} ${badan.namaReff} tersimpan.`);
      kembali('/akun');
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setSibuk(null);
    }
  };

  const simpan = () => {
    const kurang: Record<string, string> = {};
    const kembar = daftar.find((a) => a.noReff === nomor && String(a.id) !== id);
    if (!nomor) kurang.noReff = 'Isi dulu nomor akunnya.';
    else if (!nomor.startsWith(DIGIT_AWAL[tipeAkun])) kurang.noReff = `Nomor akun ${namaTipe} harus diawali angka ${DIGIT_AWAL[tipeAkun]}.`;
    else if (kembar) kurang.noReff = `Nomor ${nomor} sudah dipakai ${kembar.namaReff}.`;
    if (!namaReff.trim()) kurang.namaReff = 'Isi dulu nama akunnya.';
    setKolom(kurang);
    const pesan = Object.values(kurang)[0] ?? null;
    setGalat(pesan);
    if (pesan) return;

    const pengenalBerubah =
      akun && otomatis && (otomatis.dikenaliDari === 'nomor' ? nomor !== akun.noReff : akunOtomatis({ noReff: nomor, namaReff }) === null);
    if (pengenalBerubah) setLangkah('ubah-otomatis');
    else kirim();
  };

  const hapus = async () => {
    const hasil = await api.hapus<Pesan>(`/akun/${id}`);
    titipKabar(hasil.pesan);
    setLangkah(null);
    kembali('/akun');
  };

  const aktifkan = async () => {
    setGalat(null);
    setSibuk('aktifkan');
    try {
      await api.post<Akun>(`/akun/${id}/aktifkan`);
      titipKabar(`Akun ${akun?.namaReff} sudah aktif lagi.`);
      kembali('/akun');
    } catch (e) {
      setGalat(pesanGalat(e));
      setSibuk(null);
    }
  };

  const lazim = saldoNormal === SALDO_NORMAL_UMUM[tipeAkun];

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      {judul}
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
        {akun && !akun.aktif && (
          <View style={[gaya.kartu, gaya.isiKartu, gaya.nonaktif]}>
            <PitaInfo ikon="pause-circle" skema="kuning">Akun ini nonaktif, jadi tidak muncul saat mencatat jurnal atau pengeluaran.</PitaInfo>
            <Pressable onPress={aktifkan} disabled={!!sibuk} accessibilityRole="button" accessibilityLabel="Aktifkan lagi" accessibilityState={{ disabled: !!sibuk, busy: sibuk === 'aktifkan' }} style={(s) => [gaya.tombolAktifkan, tekan(s)]}>
              <Ionicons name="play-circle" size={19} color={warna.hijauTua} accessible={false} />
              <Text style={gaya.teksAktifkan}>{sibuk === 'aktifkan' ? 'Mengaktifkan…' : 'Aktifkan lagi'}</Text>
            </Pressable>
          </View>
        )}
        {otomatis && (
          <PitaInfo ikon="flash" skema="biru">
            {`Dipakai aplikasi untuk ${otomatis.kegunaan}. Sebaiknya ${otomatis.dikenaliDari === 'nomor' ? 'nomornya' : 'namanya'} jangan diganti.`}
          </PitaInfo>
        )}

        <View style={[gaya.kartu, gaya.isiKartu]}>
          <Text style={gaya.label}>Golongan</Text>
          <View style={gaya.kisi}>
            {GOLONGAN.map((g) => {
              const aktif = g.nilai === tipeAkun;
              return (
                <View key={g.nilai} style={gaya.sel}>
                  <Pressable
                    onPress={() => gantiTipe(g.nilai)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: aktif }}
                    accessibilityLabel={`${LABEL_TIPE_AKUN[g.nilai]}, ${g.contoh}`}
                    style={(s) => [gaya.ubin, aktif && gaya.ubinAktif, tekan(s)]}
                  >
                    <View style={[gaya.ikonUbin, { backgroundColor: nada[g.skema].latar }]}>
                      <Ionicons name={g.ikon} size={20} color={nada[g.skema].teks} accessible={false} />
                    </View>
                    <Text style={[gaya.teksUbin, aktif && { color: warna.utamaTua }]} numberOfLines={1}>{LABEL_TIPE_AKUN[g.nilai]}</Text>
                    <Text style={gaya.ketUbin} numberOfLines={1}>{g.contoh}</Text>
                    {aktif && (
                      <View style={gaya.centang}>
                        <Ionicons name="checkmark" size={12} color={warna.putih} accessible={false} />
                      </View>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
          {kolom.tipeAkun ? <Text style={gaya.teksGalat}>{kolom.tipeAkun}</Text> : null}
        </View>

        <View style={[gaya.kartu, gaya.isiKartu, gaya.rincian]}>
          <Isian
            label="Nama akun"
            value={namaReff}
            onChangeText={(t) => { setNamaReff(t); hapusGalat('namaReff'); }}
            placeholder={tipeAkun === 'BEBAN' ? 'Contoh: Beban Internet' : 'Contoh: Tabungan Toko'}
            maxLength={60}
            galat={kolom.namaReff}
            style={gaya.isian}
          />
          <Isian
            label="Nomor akun"
            value={nomorDiketik ?? nomor}
            onChangeText={(t) => { setNomorDiketik(t); hapusGalat('noReff'); }}
            placeholder={`Contoh: ${DIGIT_AWAL[tipeAkun]}11`}
            keyboardType="number-pad"
            maxLength={10}
            galat={kolom.noReff}
            petunjuk={
              !ubah && nomorDiketik === null && nomor
                ? `Nomor berikutnya yang masih kosong. Boleh diganti, asalkan diawali ${DIGIT_AWAL[tipeAkun]}.`
                : `Akun ${namaTipe} diawali angka ${DIGIT_AWAL[tipeAkun]}.`
            }
            style={gaya.isian}
          />
          <Isian
            label="Keterangan (opsional)"
            value={keterangan}
            onChangeText={(t) => { setKeterangan(t); hapusGalat('keterangan'); }}
            placeholder="Contoh: langganan internet toko"
            maxLength={200}
            galat={kolom.keterangan}
            style={gaya.isian}
          />
          <View>
            <Text style={gaya.label}>Bertambah di sisi</Text>
            <View style={gaya.deretNormal}>
              {NORMAL.map((n) => {
                const aktif = n.nilai === saldoNormal;
                return (
                  <Pressable
                    key={n.nilai}
                    onPress={() => { setSaldoNormal(n.nilai); hapusGalat('saldoNormal'); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: aktif }}
                    accessibilityLabel={`Bertambah di sisi ${n.label.toLowerCase()}`}
                    style={(s) => [gaya.normal, aktif && gaya.ubinAktif, tekan(s)]}
                  >
                    <Text style={[gaya.teksNormal, aktif && { color: warna.utamaTua }]}>{n.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[gaya.petunjuk, !lazim && { color: warna.kuningTua }]}>
              {lazim
                ? `Sudah sesuai untuk akun ${namaTipe}.`
                : `Kebalikan dari akun ${namaTipe} biasa, jadi akun ini menjadi pengurang. Contohnya penyusutan, retur, atau prive.`}
            </Text>
          </View>
        </View>

        {akun && (
          <KartuDaftar>
            <BarisDaftar
              ikon="library-outline"
              skema="biru"
              judul="Lihat mutasi akun"
              sub="Semua jurnal akun ini"
              panah
              label="Lihat mutasi akun ini di buku besar"
              onPress={() => router.push({ pathname: '/buku-besar/[akunId]', params: { akunId: String(akun.id) } })}
            />
          </KartuDaftar>
        )}
      </ScrollView>

      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.isiKaki}>
          {galat && <PitaGalat>{galat}</PitaGalat>}
          <View style={gaya.deretAksi}>
            {akun?.aktif && (
              <Pressable onPress={() => setLangkah('hapus')} disabled={!!sibuk} accessibilityRole="button" accessibilityLabel="Hapus akun" style={(s) => [gaya.tombolHapus, tekan(s)]}>
                <Ionicons name="trash-outline" size={20} color={warna.merahTua} accessible={false} />
              </Pressable>
            )}
            <View style={gaya.penuh}>
              <TombolUtama judul={ubah ? 'Simpan perubahan' : 'Simpan akun'} onPress={simpan} memuat={sibuk === 'simpan'} />
            </View>
          </View>
        </View>
      </View>

      {langkah === 'hapus' && akun && (
        <LembarKonfirmasi
          judul="Hapus akun?"
          sub={`${akun.noReff} ${akun.namaReff}`}
          ikon="trash-outline"
          skema="merah"
          penjelasan="Akun yang belum pernah dipakai langsung dihapus. Kalau sudah ada jurnalnya, akun ini hanya dinonaktifkan supaya catatan lama tetap utuh."
          tombol="Ya, hapus"
          bahaya
          onYa={hapus}
          onTutup={() => setLangkah(null)}
        >
          {otomatis && (
            <View style={gaya.peringatan}>
              <PitaInfo ikon="warning" skema="merah">{`Akun ini dipakai aplikasi untuk ${otomatis.kegunaan}. Kalau terhapus, pencatatan itu bisa gagal.`}</PitaInfo>
            </View>
          )}
        </LembarKonfirmasi>
      )}
      {langkah === 'ubah-otomatis' && akun && otomatis && (
        <LembarKonfirmasi
          judul={otomatis.dikenaliDari === 'nomor' ? 'Tetap ganti nomornya?' : 'Tetap ganti namanya?'}
          sub={`${akun.noReff} ${akun.namaReff}`}
          ikon="warning"
          skema="merah"
          penjelasan={
            otomatis.dikenaliDari === 'nomor'
              ? `Aplikasi mencari nomor ${akun.noReff} untuk ${otomatis.kegunaan}. Kalau nomornya diganti, pencatatan itu bisa gagal sampai nomornya dikembalikan.`
              : `Aplikasi mengenali akun ini dari namanya. Kalau diganti, saldo deposit terbaca kosong dan aplikasi membuat akun Saldo Deposit yang baru.`
          }
          tombol="Ya, tetap ganti"
          bahaya
          onYa={async () => {
            setLangkah(null);
            await kirim();
          }}
          onTutup={() => setLangkah(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const gaya = StyleSheet.create({
  isi: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 14 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  isiKartu: { padding: 16 },
  rincian: { gap: 18 },
  label: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  isian: { marginBottom: 0 },
  petunjuk: { color: warna.teksRedup, fontSize: 12, lineHeight: 17, marginTop: 7 },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: 6 },
  penuh: { flex: 1, minWidth: 0 },

  nonaktif: { gap: 10, padding: 12 },
  tombolAktifkan: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, backgroundColor: warna.hijauMuda },
  teksAktifkan: { color: warna.hijauTua, fontSize: 14, fontWeight: '800' },

  kisi: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  sel: { width: '33.333%', padding: 4 },
  ubin: { alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 11, borderRadius: 17, backgroundColor: warna.putih, borderWidth: 1.5, borderColor: warna.garis },
  ubinAktif: { borderColor: warna.utama, backgroundColor: warna.utamaMuda },
  ikonUbin: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  teksUbin: { maxWidth: '100%', color: warna.teks, fontSize: 12, fontWeight: '700' },
  ketUbin: { maxWidth: '100%', color: warna.teksRedup, fontSize: 11 },
  centang: { position: 'absolute', top: 6, right: 6, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utama },

  deretNormal: { flexDirection: 'row', gap: 8 },
  normal: { flex: 1, minWidth: 0, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: warna.putih, borderWidth: 1.5, borderColor: warna.garis },
  teksNormal: { color: warna.teks, fontSize: 14, fontWeight: '700' },

  isiKaki: { width: '100%', maxWidth: 608, alignSelf: 'center' },
  deretAksi: { flexDirection: 'row', gap: 10 },
  tombolHapus: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: warna.merahMuda },
  peringatan: { marginTop: 16 },
});
