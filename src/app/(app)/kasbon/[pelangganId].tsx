import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
  type ScrollViewInstance,
} from 'react-native';

import { AvatarPelanggan } from '@/components/AvatarPelanggan';
import { BarisInfo as BarisRincian, KartuInfo, PitaInfo } from '@/components/Daftar';
import { KalenderTanggal } from '@/components/KalenderTanggal';
import { Kerangka } from '@/components/Kerangka';
import { Lembar } from '@/components/Lembar';
import { LembarKonfirmasi } from '@/components/LembarKonfirmasi';
import { LembarPelanggan } from '@/components/LembarPelanggan';
import { Galat, Isian, type NamaIkon } from '@/components/ui';
import { api, ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { beritahu } from '@/lib/dialog';
import { angka, geserHari, hariIniIso, hariSingkat, jam, rapikanNominal, rupiah, rupiahRingkas, tanggal, tanggalPanjang, tanggalSah, uraiNominal, waktu } from '@/lib/format';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { bacaNamaToko, NAMA_TOKO_BAWAAN, nomorWhatsApp, pesanTagihan, tautanWhatsApp } from '@/lib/struk';
import { radius, warna } from '@/lib/theme';
import type { EntriKasbon, RincianKasbon } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
const NOMINAL_CEPAT = [10_000, 20_000, 50_000, 100_000];
/** Keterangan dari server untuk pembayaran yang tidak diberi catatan. */
const TANPA_CATATAN = 'Pembayaran kasbon';

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function keTeks(n: number): string {
  return rapikanNominal(String(n).replace('.', ','));
}

function labelTanggal(iso: string): string {
  const hariIni = hariIniIso();
  if (iso === hariIni) return 'Hari ini · ' + tanggalPanjang(iso);
  if (iso === geserHari(hariIni, -1)) return 'Kemarin · ' + tanggalPanjang(iso);
  return hariSingkat(iso) + ', ' + tanggalPanjang(iso);
}

export default function KasbonPelanggan() {
  const { pelangganId } = useLocalSearchParams<{ pelangganId: string }>();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { data, galat, memuat, menyegarkan, segarkan } = useApi<RincianKasbon>(`/penjualan/kasbon/${pelangganId}`);
  const [formTerbuka, setFormTerbuka] = useState(false);
  const [jumlah, setJumlah] = useState('');
  const [tgl, setTgl] = useState(hariIniIso());
  const [catatan, setCatatan] = useState('');
  const [kalender, setKalender] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galatForm, setGalatForm] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});
  const [namaToko, setNamaToko] = useState(NAMA_TOKO_BAWAAN);
  const [kabar, setKabar] = useState<string | null>(null);
  const [dipilih, setDipilih] = useState<EntriKasbon | null>(null);
  const [ubahData, setUbahData] = useState(false);
  const gulir = useRef<ScrollViewInstance>(null);
  const { kirim, mulaiBaru } = useSekaliKirim();

  useEffect(() => {
    bacaNamaToko().then(setNamaToko);
  }, []);

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  if (galat && !data) return <Galat galat={galat} onUlang={segarkan} />;

  const r = data?.ringkasan ?? null;
  const lunas = r !== null && r.sisa <= 0;

  const bukaForm = () => {
    mulaiBaru();
    setGalatForm(null);
    setKolom({});
    setTgl(hariIniIso());
    setFormTerbuka(true);
  };

  const tagih = () => {
    if (!r) return;
    Linking.openURL(tautanWhatsApp(pesanTagihan(r.pelanggan.nama, r.sisa, namaToko), nomorWhatsApp(r.pelanggan.telepon))).catch(() =>
      beritahu('WhatsApp tidak terbuka', 'Pastikan WhatsApp terpasang di perangkat ini.'),
    );
  };

  const simpan = async () => {
    setGalatForm(null);
    setKolom({});
    if (!tanggalSah(tgl)) {
      setKolom({ tanggal: 'Tanggal tidak valid.' });
      return;
    }
    const nominal = jumlah ? uraiNominal(jumlah) : null;
    setMenyimpan(true);
    try {
      await kirim<RincianKasbon>(`/penjualan/kasbon/${pelangganId}/bayar`, {
        tanggal: tgl,
        jumlah: nominal,
        catatan: catatan.trim() || null,
      });
      setFormTerbuka(false);
      setJumlah('');
      setCatatan('');
      setKabar(`Pembayaran ${nominal ? rupiah(nominal) : ''} tersimpan. Jurnalnya sudah dibuat otomatis.`);
      segarkan();
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalatForm(pesanGalat(e));
      // Mungkin pembayarannya sudah masuk walau jawabannya hilang; tampilkan sisa terbaru.
      if (e instanceof ApiError && e.status === 0) segarkan();
    } finally {
      setMenyimpan(false);
    }
  };

  const pembayaranDibatalkan = (e: EntriKasbon) => {
    setDipilih(null);
    // Riwayatnya ada di bawah halaman, sedangkan kabar dan sisa kasbonnya di atas.
    gulir.current?.scrollTo({ y: 0, animated: true });
    setKabar(`Pembayaran ${rupiah(e.jumlah)} dibatalkan. Sisa kasbonnya sudah kembali.`);
    segarkan();
  };

  return (
    <KeyboardAvoidingView style={gaya.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      {r && (
        <Stack.Screen
          options={{
            title: r.pelanggan.nama,
            headerRight: r.pelanggan.kode.toUpperCase() === 'UMUM' ? undefined : () => (
              <Pressable onPress={() => setUbahData(true)} accessibilityRole="button" accessibilityLabel={`Ubah data ${r.pelanggan.nama}`} style={(s) => [gaya.tombolUbah, tekan(s)]}>
                <Ionicons name="create-outline" size={17} color={warna.utamaTua} accessible={false} />
                <Text style={gaya.teksUbah}>Ubah</Text>
              </Pressable>
            ),
          }}
        />
      )}
      {r && ubahData && (
        <LembarPelanggan
          pelanggan={r.pelanggan}
          onTutup={() => setUbahData(false)}
          onTersimpan={(nama) => {
            setUbahData(false);
            setKabar(`Data ${nama} sudah diubah.`);
            segarkan();
          }}
        />
      )}
      <ScrollView
        ref={gulir}
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        {/* ------------------------------------------------ kartu sisa */}
        <View style={gaya.hero}>
          <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
            <View style={gaya.hiasanBesar} />
          </View>
          {r ? (
            <>
              <View style={gaya.barisProfil}>
                <AvatarPelanggan nama={r.pelanggan.nama} ukuran={48} terang />
                <View style={gaya.teksProfil}>
                  <Text style={gaya.namaHero} numberOfLines={1}>{r.pelanggan.nama}</Text>
                  <Text style={gaya.subHero} numberOfLines={1}>{[r.pelanggan.telepon, r.pelanggan.kode].filter(Boolean).join(' · ')}</Text>
                </View>
                <View style={[gaya.pilStatus, lunas ? gaya.pilStatusLunas : gaya.pilStatusBelum]}>
                  <Text style={[gaya.teksPilStatus, { color: lunas ? warna.hijauTua : warna.kuningTua }]}>{!lunas ? 'Belum lunas' : r.totalKasbon > 0 ? 'Lunas' : 'Tanpa kasbon'}</Text>
                </View>
              </View>
              <Text style={gaya.labelSisa}>Sisa kasbon</Text>
              <Text style={gaya.nilaiSisa} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rupiah(Math.max(r.sisa, 0))}</Text>
              {r.totalKasbon > 0 && <ProgresBayar dibayar={r.totalBayar} total={r.totalKasbon} />}
            </>
          ) : (
            <>
              <View style={gaya.barisProfil}>
                <Kerangka terang style={gaya.kerangkaAvatar} />
                <View style={gaya.teksProfil}>
                  <Kerangka terang style={gaya.kerangkaNama} />
                </View>
              </View>
              <Kerangka terang style={gaya.kerangkaSisa} />
            </>
          )}
        </View>

        {kabar !== null && (
          <View style={gaya.sukses} accessibilityRole="alert">
            <Ionicons name="checkmark-circle" size={20} color={warna.hijauTua} accessible={false} />
            <Text style={gaya.teksSukses}>{kabar}</Text>
          </View>
        )}

        {/* ------------------------------------------------ aksi */}
        {r && !lunas && !formTerbuka && (
          <View style={gaya.aksi}>
            <Pressable onPress={bukaForm} accessibilityRole="button" style={(s) => [gaya.tombolAksi, gaya.tombolBayar, tekan(s)]}>
              <Ionicons name="cash-outline" size={19} color={warna.putih} accessible={false} />
              <Text style={[gaya.teksAksi, { color: warna.putih }]}>Catat bayar</Text>
            </Pressable>
            <Pressable onPress={tagih} accessibilityRole="button" accessibilityLabel="Tagih lewat WhatsApp" style={(s) => [gaya.tombolAksi, gaya.tombolTagih, tekan(s)]}>
              <Ionicons name="logo-whatsapp" size={19} color={warna.hijauTua} accessible={false} />
              <Text style={[gaya.teksAksi, { color: warna.hijauTua }]}>Tagih via WA</Text>
            </Pressable>
          </View>
        )}
        {r && lunas && r.totalKasbon > 0 && (
          <View style={gaya.lunas}>
            <View style={gaya.ikonLunas}>
              <Ionicons name="checkmark-done" size={20} color={warna.hijauTua} accessible={false} />
            </View>
            <Text style={gaya.teksLunas}>Semua kasbon {r.pelanggan.nama} sudah lunas.</Text>
          </View>
        )}

        {/* ------------------------------------------------ form bayar */}
        {r && formTerbuka && (
          <View style={[gaya.kartu, gaya.form]}>
            <View style={gaya.kepalaForm}>
              <Text accessibilityRole="header" aria-level={2} style={gaya.judulForm}>Catat pembayaran</Text>
              <Pressable
                onPress={() => setFormTerbuka(false)}
                disabled={menyimpan}
                accessibilityRole="button"
                accessibilityLabel="Tutup formulir"
                hitSlop={6}
                style={(s) => [gaya.tutup, tekan(s)]}
              >
                <Ionicons name="close" size={20} color={warna.teksSekunder} accessible={false} />
              </Pressable>
            </View>

            <Text style={gaya.labelIsian}>Jumlah dibayar</Text>
            <View style={[gaya.bingkaiNominal, kolom.jumlah && gaya.bingkaiGalat]}>
              <Text style={gaya.rp}>Rp</Text>
              <TextInput
                value={jumlah}
                onChangeText={(t) => setJumlah(rapikanNominal(t))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={warna.garisInput}
                accessibilityLabel="Jumlah dibayar dalam rupiah"
                autoFocus
                style={[gaya.isianNominal, tanpaGarisFokus]}
              />
            </View>
            {kolom.jumlah ? <Text style={gaya.teksGalat}>{kolom.jumlah}</Text> : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={gaya.deretCepat} style={gaya.wadahCepat}>
              <ChipNominal label={'Lunasi ' + rupiah(r.sisa)} aktif={uraiNominal(jumlah) === r.sisa} onPress={() => setJumlah(keTeks(r.sisa))} utama />
              {NOMINAL_CEPAT.filter((n) => n < r.sisa).map((n) => (
                <ChipNominal key={n} label={rupiahRingkas(n)} aktif={uraiNominal(jumlah) === n} onPress={() => setJumlah(keTeks(n))} />
              ))}
            </ScrollView>

            <Text style={gaya.labelIsian}>Tanggal bayar</Text>
            <Pressable
              onPress={() => setKalender(true)}
              accessibilityRole="button"
              accessibilityLabel={'Tanggal bayar, ' + labelTanggal(tgl)}
              style={({ pressed }) => [gaya.pilihTanggal, kolom.tanggal && gaya.bingkaiGalat, pressed && { backgroundColor: warna.utamaMuda }]}
            >
              <Ionicons name="calendar-outline" size={18} color={warna.utamaTua} accessible={false} />
              <Text style={gaya.teksTanggal} numberOfLines={1}>{labelTanggal(tgl)}</Text>
              <Ionicons name="chevron-down" size={15} color={warna.teksRedup} accessible={false} />
            </Pressable>
            {kolom.tanggal ? <Text style={gaya.teksGalat}>{kolom.tanggal}</Text> : null}

            <Isian
              label="Catatan (opsional)"
              value={catatan}
              onChangeText={setCatatan}
              maxLength={150}
              placeholder="Contoh: bayar tunai"
              galat={kolom.catatan}
              style={gaya.isianCatatan}
            />

            {galatForm && !Object.keys(kolom).length ? (
              <View style={gaya.galatForm} accessibilityRole="alert">
                <Ionicons name="alert-circle-outline" size={18} color={warna.merahTua} accessible={false} />
                <Text style={gaya.teksGalatForm}>{galatForm}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={simpan}
              disabled={menyimpan}
              accessibilityRole="button"
              accessibilityState={{ disabled: menyimpan, busy: menyimpan }}
              style={(s) => [gaya.tombolSimpan, menyimpan && { opacity: 0.7 }, tekan(s)]}
            >
              {menyimpan ? (
                <ActivityIndicator color={warna.putih} />
              ) : (
                <>
                  <Ionicons name="checkmark" size={20} color={warna.putih} accessible={false} />
                  <Text style={gaya.teksSimpan}>Simpan pembayaran</Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {/* ------------------------------------------------ riwayat */}
        <View style={gaya.bagian}>
          <View style={gaya.kepalaBagian}>
            <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Riwayat</Text>
            {data && <Text style={gaya.catatanBagian}>{angka(data.riwayat.length)} catatan</Text>}
          </View>
          <View style={[gaya.kartu, gaya.daftar]}>
            {!data && memuat ? (
              [0, 1, 2].map((i) => (
                <View key={i} style={gaya.baris}>
                  <Kerangka style={gaya.kerangkaIkon} />
                  <View style={gaya.tengahBaris}>
                    <Kerangka style={gaya.kerangkaJudul} />
                    <Kerangka style={gaya.kerangkaMeta} />
                  </View>
                </View>
              ))
            ) : data && data.riwayat.length > 0 ? (
              data.riwayat.map((e, i) => (
                <BarisRiwayat key={`${e.jenis}-${e.fakturId ?? e.pembayaranId}`} e={e} garis={i > 0} onBayar={() => setDipilih(e)} />
              ))
            ) : (
              <Text style={gaya.kosong}>Belum ada kasbon untuk pelanggan ini.</Text>
            )}
          </View>
        </View>

        {/* ------------------------------------------------ info pelanggan */}
        {r && (r.pelanggan.alamat || r.pelanggan.telepon) && (
          <View style={gaya.bagian}>
            <View style={gaya.kepalaBagian}>
              <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Info pelanggan</Text>
            </View>
            <View style={[gaya.kartu, gaya.daftar]}>
              <BarisInfo ikon="pricetag-outline" label="Kode" nilai={r.pelanggan.kode} />
              {r.pelanggan.telepon ? <BarisInfo ikon="call-outline" label="Telepon" nilai={r.pelanggan.telepon} garis /> : null}
              {r.pelanggan.alamat ? <BarisInfo ikon="location-outline" label="Alamat" nilai={r.pelanggan.alamat} garis /> : null}
            </View>
          </View>
        )}
      </ScrollView>

      {kalender && (
        <KalenderTanggal
          nilai={tgl}
          onTutup={() => setKalender(false)}
          onPilih={(iso) => {
            setKalender(false);
            setTgl(iso);
          }}
        />
      )}
      {dipilih && r && (
        <LembarPembayaran
          e={dipilih}
          pelangganId={r.pelanggan.id}
          nama={r.pelanggan.nama}
          onTutup={() => setDipilih(null)}
          onDibatalkan={() => pembayaranDibatalkan(dipilih)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function ProgresBayar({ dibayar, total }: { dibayar: number; total: number }) {
  const persen = Math.min(100, Math.round((dibayar / total) * 100));
  return (
    <View style={gaya.progres}>
      <View style={gaya.relProgres} accessible accessibilityLabel={`Sudah dibayar ${persen} persen`}>
        <View style={[gaya.isiProgres, { width: `${Math.max(persen, 2)}%` }]} />
      </View>
      <View style={gaya.barisProgres}>
        <Text style={gaya.teksProgres}>
          Dibayar <Text style={gaya.tebalTerang}>{rupiah(dibayar)}</Text>
        </Text>
        <Text style={gaya.teksProgres}>
          Total <Text style={gaya.tebalTerang}>{rupiah(total)}</Text>
        </Text>
      </View>
    </View>
  );
}

function ChipNominal({ label, aktif, onPress, utama }: { label: string; aktif: boolean; onPress: () => void; utama?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: aktif }}
      style={(s) => [gaya.chipNominal, utama && gaya.chipNominalUtama, aktif && gaya.chipNominalAktif, tekan(s)]}
    >
      <Text style={[gaya.teksChipNominal, utama && gaya.teksChipNominalUtama, aktif && gaya.teksChipNominalAktif]}>{label}</Text>
    </Pressable>
  );
}

/** Pembayaran yang salah catat dibatalkan dari sini, supaya sisa kasbon dan pembukuannya berubah bersama. */
function LembarPembayaran({ e, pelangganId, nama, onTutup, onDibatalkan }: {
  e: EntriKasbon;
  pelangganId: number;
  nama: string;
  onTutup: () => void;
  onDibatalkan: () => void;
}) {
  const { pengguna } = useAuth();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [alasan, setAlasan] = useState('');
  const bolehBatal = !e.dibatalkan && (!!pengguna?.manajer || (e.dibuatOleh === pengguna?.username && e.tanggal === hariIniIso()));

  const batalkan = async () => {
    await api.post<RincianKasbon>(`/penjualan/kasbon/${pelangganId}/bayar/${e.pembayaranId}/batal`, { alasan: alasan.trim() || null });
    onDibatalkan();
  };

  if (konfirmasi) {
    return (
      <LembarKonfirmasi
        judul="Batalkan pembayaran?"
        sub={`${nama} · ${rupiah(e.jumlah)}`}
        ikon="close-circle-outline"
        skema="merah"
        penjelasan={`Sisa kasbon ${nama} bertambah lagi ${rupiah(e.jumlah)} dan jurnalnya dibalik. Catatannya tetap ada dengan tanda Batal.`}
        tombol="Ya, batalkan"
        bahaya
        onYa={batalkan}
        onTutup={onTutup}
      >
        <View style={gaya.isiBatal}>
          <PitaInfo ikon="cash" skema="kuning">
            {`Catatan kas ikut berkurang ${rupiah(e.jumlah)}. Kalau hanya jumlahnya yang salah, catat lagi pembayaran yang benar setelah ini.`}
          </PitaInfo>
          <Isian label="Alasan (opsional)" value={alasan} onChangeText={setAlasan} maxLength={150} placeholder="Contoh: salah jumlah" style={gaya.isianAlasan} />
        </View>
      </LembarKonfirmasi>
    );
  }

  return (
    <Lembar
      judul="Pembayaran kasbon"
      sub={`${nama} · ${tanggalPanjang(e.tanggal)}`}
      ikon="cash-outline"
      skema={e.dibatalkan ? 'merah' : 'hijau'}
      onTutup={onTutup}
    >
      <Text style={[gaya.nilaiRincian, e.dibatalkan && gaya.coret]}>{rupiah(e.jumlah)}</Text>
      <View style={gaya.isiRincian}>
        {e.dibatalkan && <PitaInfo ikon="close-circle" skema="merah">Pembayaran ini sudah dibatalkan dan tidak mengurangi kasbon.</PitaInfo>}
        <KartuInfo>
          {e.alasanBatal ? <BarisRincian label="Alasan batal" nilai={e.alasanBatal} /> : null}
          {e.keterangan !== TANPA_CATATAN && <BarisRincian label="Catatan" nilai={e.keterangan} />}
          <BarisRincian label="Dicatat" nilai={[waktu(e.waktu), e.dibuatOleh].filter((x) => x && x !== '-').join(' · ') || '-'} />
        </KartuInfo>
      </View>
      <View style={gaya.aksiRincian}>
        {e.jurnalId != null && (
          <Pressable
            onPress={() => {
              onTutup();
              router.push(`/jurnal/${e.jurnalId}`);
            }}
            accessibilityRole="button"
            style={(s) => [gaya.tombolRincian, tekan(s)]}
          >
            <Ionicons name="book-outline" size={18} color={warna.teksSekunder} accessible={false} />
            <Text style={gaya.teksRincian}>Lihat jurnal</Text>
          </Pressable>
        )}
        {bolehBatal && (
          <Pressable
            onPress={() => setKonfirmasi(true)}
            accessibilityRole="button"
            accessibilityLabel="Batalkan pembayaran"
            style={(s) => [gaya.tombolRincian, gaya.tombolBatal, tekan(s)]}
          >
            <Ionicons name="close-circle-outline" size={18} color={warna.merahTua} accessible={false} />
            <Text style={[gaya.teksRincian, { color: warna.merahTua }]}>Batalkan</Text>
          </Pressable>
        )}
      </View>
      {!e.dibatalkan && !bolehBatal && (
        <Text style={gaya.catatanIzin}>Hanya manajer, atau pencatatnya di hari yang sama, yang bisa membatalkan.</Text>
      )}
    </Lembar>
  );
}

function BarisRiwayat({ e, garis, onBayar }: { e: EntriKasbon; garis: boolean; onBayar: () => void }) {
  const kasbon = e.jenis === 'KASBON';
  const bisaDibuka = kasbon ? e.fakturId != null : e.pembayaranId != null;
  const meta = [kasbon ? 'Kasbon' : e.dibatalkan ? 'Bayar, dibatalkan' : 'Bayar', tanggal(e.tanggal), jam(e.waktu)].filter(Boolean).join(' · ');
  const jumlahTeks = (kasbon ? '+' : '−') + rupiah(e.jumlah);
  const warnaIkon = e.dibatalkan ? warna.teksSamar : kasbon ? warna.kuningTua : warna.hijauTua;

  const buka = () => {
    if (!kasbon) onBayar();
    else if (e.fakturId != null) router.push(`/faktur/${e.fakturId}`);
  };

  return (
    <Pressable
      onPress={buka}
      disabled={!bisaDibuka}
      accessibilityRole={bisaDibuka ? 'button' : undefined}
      accessibilityLabel={[e.keterangan, meta, jumlahTeks].join(', ')}
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <View style={[gaya.ikonBaris, { backgroundColor: e.dibatalkan ? warna.latar : kasbon ? warna.kuningMuda : warna.hijauMuda }]}>
        <Ionicons name={kasbon ? 'cart-outline' : 'cash-outline'} size={19} color={warnaIkon} accessible={false} />
      </View>
      <View style={gaya.tengahBaris}>
        <Text style={[gaya.ket, e.dibatalkan && gaya.coret]} numberOfLines={2}>{e.keterangan}</Text>
        <Text style={gaya.meta} numberOfLines={1}>{meta}</Text>
      </View>
      <Text style={[gaya.jumlah, { color: kasbon ? warna.merahTua : warna.hijauTua }, e.dibatalkan && gaya.coret]}>{jumlahTeks}</Text>
      {bisaDibuka && <Ionicons name="chevron-forward" size={14} color={warna.teksSamar} accessible={false} />}
    </Pressable>
  );
}

function BarisInfo({ ikon, label, nilai, garis }: { ikon: NamaIkon; label: string; nilai: string; garis?: boolean }) {
  return (
    <View style={gaya.barisInfo}>
      {garis && <View style={gaya.garisInfo} />}
      <Ionicons name={ikon} size={18} color={warna.teksRedup} accessible={false} />
      <Text style={gaya.labelInfo}>{label}</Text>
      <Text style={gaya.nilaiInfo} selectable>{nilai}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  tombolUbah: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 38, paddingHorizontal: 13, marginRight: 12, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksUbah: { color: warna.utamaTua, fontSize: 13, fontWeight: '800' },
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, paddingBottom: 40, gap: 16 },
  ditekan: { transform: [{ scale: 0.97 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },

  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70, backgroundColor: 'rgba(109, 40, 217, 0.5)' },
  barisProfil: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  teksProfil: { flex: 1, minWidth: 0, gap: 2 },
  namaHero: { color: warna.putih, fontSize: 18, fontWeight: '800' },
  subHero: { color: warna.teksTerang, fontSize: 12 },
  pilStatus: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh },
  pilStatusLunas: { backgroundColor: MINT },
  pilStatusBelum: { backgroundColor: '#fde68a' },
  teksPilStatus: { fontSize: 12, fontWeight: '800' },
  labelSisa: { color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilaiSisa: { color: warna.putih, fontSize: 36, fontWeight: '800', letterSpacing: -1.1, fontVariant: ['tabular-nums'] },
  progres: { gap: 8, marginTop: 12 },
  relProgres: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.12)', overflow: 'hidden' },
  isiProgres: { height: '100%', borderRadius: 4, backgroundColor: MINT },
  barisProgres: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  teksProgres: { color: warna.teksTerang, fontSize: 12 },
  tebalTerang: { color: warna.putih, fontWeight: '800' },

  sukses: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: warna.hijauMuda, borderWidth: 1, borderColor: '#a7f3d0' },
  teksSukses: { flex: 1, minWidth: 0, color: warna.hijauTua, fontSize: 13, fontWeight: '600', lineHeight: 19 },

  aksi: { flexDirection: 'row', gap: 10 },
  tombolAksi: { flex: 1, minWidth: 0, height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18 },
  tombolBayar: { backgroundColor: warna.hijauTua, boxShadow: '0 6px 14px rgba(4, 120, 87, 0.25)' },
  tombolTagih: { backgroundColor: warna.putih, borderWidth: 1, borderColor: '#a7f3d0' },
  teksAksi: { fontSize: 15, fontWeight: '800' },

  lunas: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: warna.hijauMuda },
  ikonLunas: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.putih },
  teksLunas: { flex: 1, minWidth: 0, color: warna.hijauTua, fontSize: 14, fontWeight: '700' },

  form: { padding: 18 },
  kepalaForm: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  judulForm: { color: warna.teks, fontSize: 18, fontWeight: '800' },
  tutup: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  labelIsian: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  bingkaiNominal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 64,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  bingkaiGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  rp: { color: warna.teksRedup, fontSize: 22, fontWeight: '700' },
  isianNominal: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 28, fontWeight: '800', paddingVertical: 10, fontVariant: ['tabular-nums'] },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: 4 },
  wadahCepat: { marginTop: 10, marginBottom: 16 },
  deretCepat: { gap: 8 },
  chipNominal: { height: 38, paddingHorizontal: 14, borderRadius: radius.penuh, justifyContent: 'center', backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garisInput },
  chipNominalUtama: { backgroundColor: warna.hijauMuda, borderColor: '#a7f3d0' },
  chipNominalAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  teksChipNominal: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipNominalUtama: { color: warna.hijauTua, fontWeight: '800' },
  teksChipNominalAktif: { color: warna.putih },
  pilihTanggal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  teksTanggal: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 15, fontWeight: '600' },
  isianCatatan: { marginTop: 16, marginBottom: 14 },
  galatForm: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: warna.merahMuda, marginBottom: 14 },
  teksGalatForm: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, lineHeight: 18 },
  tombolSimpan: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18, backgroundColor: warna.hijauTua },
  teksSimpan: { color: warna.putih, fontSize: 16, fontWeight: '800' },

  bagian: { gap: 10 },
  kepalaBagian: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  catatanBagian: { color: warna.teksRedup, fontSize: 13 },

  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 68, right: 14, height: 1, backgroundColor: warna.garis },
  ikonBaris: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tengahBaris: { flex: 1, minWidth: 0, gap: 3 },
  ket: { color: warna.teks, fontSize: 14, fontWeight: '700' },
  meta: { color: warna.teksSamar, fontSize: 12 },
  jumlah: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  kosong: { color: warna.teksSamar, fontSize: 13, textAlign: 'center', paddingVertical: 20 },

  coret: { textDecorationLine: 'line-through', color: warna.teksSamar },

  nilaiRincian: { color: warna.teks, fontSize: 32, fontWeight: '800', letterSpacing: -0.9, marginBottom: 14, fontVariant: ['tabular-nums'] },
  isiRincian: { gap: 12 },
  aksiRincian: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tombolRincian: { flex: 1, minWidth: 0, height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, backgroundColor: warna.latar },
  tombolBatal: { backgroundColor: warna.merahMuda },
  teksRincian: { color: warna.teksSekunder, fontSize: 15, fontWeight: '800' },
  catatanIzin: { color: warna.teksRedup, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 12 },
  isiBatal: { gap: 16, marginTop: 16 },
  isianAlasan: { marginBottom: 0 },

  barisInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 16, paddingVertical: 10 },
  garisInfo: { position: 'absolute', top: 0, left: 44, right: 14, height: 1, backgroundColor: warna.garis },
  labelInfo: { width: 70, color: warna.teksRedup, fontSize: 13 },
  nilaiInfo: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 14, fontWeight: '600', textAlign: 'right' },

  kerangkaAvatar: { width: 48, height: 48, borderRadius: 24 },
  kerangkaNama: { width: '60%', height: 18 },
  kerangkaSisa: { width: 200, height: 40, marginTop: 4 },
  kerangkaIkon: { width: 42, height: 42, borderRadius: 14 },
  kerangkaJudul: { width: '65%', height: 14 },
  kerangkaMeta: { width: '40%', height: 11, marginTop: 6 },
});
