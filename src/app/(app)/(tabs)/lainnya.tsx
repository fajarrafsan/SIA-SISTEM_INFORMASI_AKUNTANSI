import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Kerangka } from '@/components/Kerangka';
import type { NamaIkon } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePanduan } from '@/lib/panduan';
import { angka, rupiah } from '@/lib/format';
import { usePeriodeAktif } from '@/lib/periode';
import { bacaNamaToko, NAMA_TOKO_BAWAAN } from '@/lib/struk';
import { nada, radius, warna, type Nada } from '@/lib/theme';
import type { DaftarPengeluaran, Dashboard, Deposit, Pelanggan, Pengguna, Staf } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type MenuPembukuan = { judul: string; keterangan: string; ikon: NamaIkon; skema: Nada; rute: Href };

const PEMBUKUAN: readonly MenuPembukuan[] = [
  { judul: 'Laporan', keterangan: 'Laba rugi dan neraca', ikon: 'bar-chart-outline', skema: 'hijau', rute: '/laporan' },
  { judul: 'Jurnal umum', keterangan: 'Catat di luar penjualan', ikon: 'book-outline', skema: 'ungu', rute: '/jurnal' },
  { judul: 'Buku besar', keterangan: 'Mutasi tiap akun', ikon: 'library-outline', skema: 'biru', rute: '/buku-besar' },
  { judul: 'Neraca saldo', keterangan: 'Cek saldo seimbang', ikon: 'scale-outline', skema: 'hijau', rute: '/neraca-saldo' },
  { judul: 'Data akun', keterangan: 'Daftar akun', ikon: 'list-outline', skema: 'biru', rute: '/akun' },
  { judul: 'Tutup buku', keterangan: 'Periode akuntansi', ikon: 'calendar-outline', skema: 'kuning', rute: '/periode' },
];

/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
const DEPOSIT_MENIPIS = 100_000;
const versiAplikasi = Constants.expoConfig?.version;

type Koneksi = 'mengecek' | 'terhubung' | 'terputus';

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

export default function TabLainnya() {
  const { width, fontScale } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { pengguna, server, keluar } = useAuth();
  const { kueri } = usePeriodeAktif();
  const panduan = usePanduan();

  // Periode mengikuti halaman tujuan, agar angka di sini sama dengan yang dibuka.
  const deposit = useApi<Deposit>('/penjualan/deposit');
  const pengeluaran = useApi<DaftarPengeluaran>('/penjualan/pengeluaran', kueri);
  const pelanggan = useApi<Pelanggan[]>('/penjualan/pelanggan');
  const pembukuan = useApi<Dashboard>('/dashboard', kueri);
  const staf = useApi<Staf[]>(pengguna?.manajer ? '/staf' : null);
  const semua = [deposit, pengeluaran, pelanggan, pembukuan, staf];
  const stafMenunggu = staf.data?.filter((s) => s.status === 'MENUNGGU').length ?? 0;

  const [namaToko, setNamaToko] = useState(NAMA_TOKO_BAWAAN);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);

  useFocusEffect(useCallback(() => {
    bacaNamaToko().then(setNamaToko);
  }, []));

  const segarkan = () => semua.forEach((s) => s.segarkan());
  const koneksi: Koneksi = deposit.galat?.status === 0 ? 'terputus' : deposit.data || deposit.galat ? 'terhubung' : 'mengecek';

  const tanganiKeluar = async () => {
    api.post('/auth/logout').catch(() => undefined);
    await keluar();
  };

  return (
    <>
      <ScrollView
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi }]}
        refreshControl={<RefreshControl refreshing={semua.some((s) => s.menyegarkan)} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <View style={gaya.kepala}>
          <Text accessibilityRole="header" style={gaya.judul}>Lainnya</Text>
          <Text style={gaya.subjudul}>Akun, pembukuan, dan pengaturan</Text>
        </View>

        {pengguna && <KartuProfil pengguna={pengguna} namaToko={namaToko} />}
        {koneksi === 'terputus' && <PitaTerputus onUlang={segarkan} memuat={deposit.menyegarkan} />}

        <Bagian judul="Toko">
          <KartuDeposit deposit={deposit.data} gagal={!!deposit.galat} bolehIsi={!!pengguna?.manajer} />
          <View style={gaya.duaKolom}>
            <UbinToko
              judul="Pengeluaran"
              ikon="remove-circle-outline"
              skema="merah"
              rute="/pengeluaran"
              nilai={pengeluaran.data ? rupiah(pengeluaran.data.total) : null}
              keterangan={pengeluaran.data?.periode.label}
              gagal={!!pengeluaran.galat}
            />
            <UbinToko
              judul="Pelanggan"
              ikon="people-outline"
              skema="ungu"
              rute="/pelanggan"
              nilai={pelanggan.data ? `${angka(pelanggan.data.filter((p) => p.kode.toUpperCase() !== 'UMUM').length)} orang` : null}
              keterangan="Nomor HP dan kasbon"
              gagal={!!pelanggan.galat}
            />
          </View>
        </Bagian>

        <Bagian judul="Pembukuan">
          <KartuLaba data={pembukuan.data} gagal={!!pembukuan.galat} />
          <KisiPembukuan
            kolom={width < 330 * fontScale ? 2 : 3}
            jumlahDraf={pembukuan.data?.jumlahDraftPeriode ?? 0}
            tidakSeimbang={pembukuan.data?.neracaSaldoSeimbang === false}
          />
        </Bagian>

        <Bagian judul="Aplikasi">
          <View style={[gaya.kartu, gaya.daftar]}>
            {pengguna?.manajer && (
              <>
                <Pressable
                  onPress={() => router.push('/staf')}
                  accessibilityRole="button"
                  accessibilityLabel={'Staf' + (stafMenunggu > 0 ? `, ${stafMenunggu} menunggu persetujuan` : '')}
                  accessibilityHint="Atur siapa yang boleh masuk"
                  style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
                >
                  <Ikon ikon="people-outline" skema="hijau" />
                  <View style={gaya.tengah}>
                    <Text style={gaya.judulBaris}>Staf</Text>
                    <Text style={gaya.subBaris} numberOfLines={1}>Izin masuk aplikasi</Text>
                  </View>
                  {stafMenunggu > 0 && (
                    <View style={gaya.pilMenipis}>
                      <Text style={gaya.teksMenipis}>{angka(stafMenunggu)} menunggu</Text>
                    </View>
                  )}
                  <Panah />
                </Pressable>
                <View style={gaya.garisBaris} />
              </>
            )}
            <Pressable
              onPress={panduan.mulai}
              accessibilityRole="button"
              accessibilityLabel="Panduan aplikasi"
              accessibilityHint="Kenalan lagi dengan fitur dan tombol-tombolnya"
              style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
            >
              <Ikon ikon="compass-outline" skema="ungu" />
              <View style={gaya.tengah}>
                <Text style={gaya.judulBaris}>Panduan aplikasi</Text>
                <Text style={gaya.subBaris} numberOfLines={1}>Kenalan lagi dengan fitur dan tombolnya</Text>
              </View>
              <Panah />
            </Pressable>
            <View style={gaya.garisBaris} />
            <Pressable
              onPress={() => router.push('/ganti-password')}
              accessibilityRole="button"
              accessibilityLabel="Ganti password"
              style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
            >
              <Ikon ikon="key-outline" skema="biru" />
              <View style={gaya.tengah}>
                <Text style={gaya.judulBaris}>Ganti password</Text>
                <Text style={gaya.subBaris} numberOfLines={1}>Password akun Anda sendiri</Text>
              </View>
              <Panah />
            </Pressable>
            <View style={gaya.garisBaris} />
            <Pressable
              onPress={() => router.push('/server')}
              accessibilityRole="button"
              accessibilityLabel={`Alamat server, ${server}, ${koneksi}`}
              style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
            >
              <Ikon ikon="server-outline" skema="netral" />
              <View style={gaya.tengah}>
                <Text style={gaya.judulBaris}>Alamat server</Text>
                <Text style={gaya.subBaris} numberOfLines={1}>{server.replace(/^https?:\/\//, '')}</Text>
              </View>
              <PilKoneksi koneksi={koneksi} />
              <Panah />
            </Pressable>
            <View style={gaya.garisBaris} />
            <Pressable
              onPress={() => setTanyaKeluar(true)}
              accessibilityRole="button"
              accessibilityLabel="Keluar"
              style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
            >
              <Ikon ikon="log-out-outline" skema="merah" />
              <View style={gaya.tengah}>
                <Text style={[gaya.judulBaris, { color: warna.merahTua }]}>Keluar</Text>
                <Text style={gaya.subBaris}>Ganti akun atau selesai memakai HP ini</Text>
              </View>
            </Pressable>
          </View>
        </Bagian>

        {versiAplikasi && <Text style={gaya.versi}>Buku Konter {versiAplikasi}</Text>}
      </ScrollView>

      {tanyaKeluar && (
        <LembarKeluar username={pengguna?.username ?? ''} onBatal={() => setTanyaKeluar(false)} onKeluar={tanganiKeluar} />
      )}
    </>
  );
}

// ------------------------------------------------------------------ profil

function KartuProfil({ pengguna, namaToko }: { pengguna: Pengguna; namaToko: string }) {
  return (
    <View style={gaya.hero}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <View style={gaya.barisProfil}>
        <View style={gaya.avatar}>
          <Text aria-hidden style={gaya.inisial}>{pengguna.username.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={gaya.tengah}>
          <Text style={gaya.nama} numberOfLines={1}>{pengguna.username}</Text>
          <Text style={gaya.email} numberOfLines={1}>{pengguna.email}</Text>
          <View style={gaya.pilPeran}>
            <Ionicons name={pengguna.manajer ? 'shield-checkmark' : 'person'} size={12} color={MINT} accessible={false} />
            <Text style={gaya.teksPeran}>{pengguna.roleLabel}</Text>
          </View>
        </View>
      </View>
      <Pressable
        onPress={() => router.push('/toko')}
        accessibilityRole="button"
        accessibilityLabel={`Nama toko di struk, ${namaToko}`}
        accessibilityHint="Ubah nama toko"
        style={(s) => [gaya.barisToko, tekan(s)]}
      >
        <Ionicons name="storefront-outline" size={19} color={MINT} accessible={false} />
        <View style={gaya.tengah}>
          <Text style={gaya.labelToko}>Nama toko di struk</Text>
          <Text style={gaya.namaToko} numberOfLines={1}>{namaToko}</Text>
        </View>
        <View style={gaya.pilUbah}>
          <Ionicons name="pencil" size={12} color={warna.putih} accessible={false} />
          <Text style={gaya.teksUbah}>Ubah</Text>
        </View>
      </Pressable>
    </View>
  );
}

function PitaTerputus({ onUlang, memuat }: { onUlang: () => void; memuat: boolean }) {
  return (
    <View style={gaya.terputus} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={20} color={warna.merahTua} accessible={false} />
      <Text style={gaya.teksTerputus}>Tidak tersambung ke server. Angka di halaman ini belum bisa diperbarui.</Text>
      <Pressable onPress={onUlang} disabled={memuat} accessibilityRole="button" accessibilityLabel="Coba lagi" style={(s) => [gaya.tombolUlang, tekan(s)]}>
        {memuat ? <ActivityIndicator size="small" color={warna.merahTua} /> : <Text style={gaya.teksUlang}>Coba lagi</Text>}
      </Pressable>
    </View>
  );
}

// ------------------------------------------------------------------ toko

function KartuDeposit({ deposit, gagal, bolehIsi }: { deposit: Deposit | null; gagal: boolean; bolehIsi: boolean }) {
  const menipis = deposit !== null && deposit.saldo < DEPOSIT_MENIPIS;
  return (
    <Pressable
      onPress={() => router.push('/deposit')}
      accessibilityRole="button"
      accessibilityLabel={'Saldo deposit' + (deposit ? `, ${rupiah(deposit.saldo)}${menipis ? ', menipis' : ''}` : '')}
      accessibilityHint={bolehIsi ? 'Isi saldo dan lihat riwayat pemakaian' : 'Lihat riwayat pemakaian'}
      style={(s) => [gaya.kartu, gaya.kartuDeposit, tekan(s)]}
    >
      <Ikon ikon="phone-portrait-outline" skema="biru" besar />
      <View style={gaya.tengah}>
        <Text style={gaya.labelUbin}>Saldo deposit</Text>
        <Nilai teks={deposit ? rupiah(deposit.saldo) : null} gagal={gagal} besar />
      </View>
      {menipis && (
        <View style={gaya.pilMenipis}>
          <Text style={gaya.teksMenipis}>Menipis</Text>
        </View>
      )}
      {bolehIsi ? (
        <View style={gaya.pilIsi}>
          <Ionicons name="add" size={16} color={warna.utamaTua} accessible={false} />
          <Text style={gaya.teksIsi}>Isi</Text>
        </View>
      ) : (
        <Panah />
      )}
    </Pressable>
  );
}

function UbinToko({ judul, ikon, skema, rute, nilai, keterangan, gagal }: {
  judul: string;
  ikon: NamaIkon;
  skema: Nada;
  rute: Href;
  nilai: string | null;
  keterangan?: string;
  gagal: boolean;
}) {
  return (
    <Pressable
      onPress={() => router.push(rute)}
      accessibilityRole="button"
      accessibilityLabel={[judul, nilai, keterangan].filter(Boolean).join(', ')}
      style={(s) => [gaya.kartu, gaya.ubin, tekan(s)]}
    >
      <View style={gaya.kepalaUbin}>
        <Ikon ikon={ikon} skema={skema} />
        <Panah />
      </View>
      <Text style={gaya.labelUbin}>{judul}</Text>
      <Nilai teks={nilai} gagal={gagal} />
      <Text style={gaya.keteranganUbin} numberOfLines={1}>{keterangan ?? ' '}</Text>
    </Pressable>
  );
}

/** Angka, kerangka selama dimuat, atau tanda hubung bila gagal dimuat. */
function Nilai({ teks, gagal, besar }: { teks: string | null; gagal: boolean; besar?: boolean }) {
  if (teks === null && !gagal) return <Kerangka style={besar ? gaya.kerangkaBesar : gaya.kerangkaNilai} />;
  return (
    <Text style={[gaya.nilai, besar && gaya.nilaiBesar]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
      {teks ?? '–'}
    </Text>
  );
}

// ------------------------------------------------------------------ pembukuan

function KartuLaba({ data, gagal }: { data: Dashboard | null; gagal: boolean }) {
  const rugi = !!data && data.labaBersih < 0;
  const judul = rugi ? 'Rugi bersih' : 'Laba bersih';
  return (
    <Pressable
      onPress={() => router.push('/pembukuan')}
      accessibilityRole="button"
      accessibilityLabel={data ? `${judul} ${data.periode.label}, ${rupiah(Math.abs(data.labaBersih))}` : 'Ringkasan pembukuan'}
      accessibilityHint="Buka ringkasan pembukuan"
      style={(s) => [gaya.kartu, gaya.kartuLaba, tekan(s)]}
    >
      <View style={gaya.kepalaLaba}>
        <View style={gaya.tengah}>
          <Text style={gaya.labelUbin}>{data ? `${judul} · ${data.periode.label}` : 'Ringkasan pembukuan'}</Text>
          {data || gagal ? (
            <Text
              style={[gaya.nilaiLaba, data && { color: rugi ? warna.merahTua : warna.hijauTua }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
            >
              {data ? rupiah(Math.abs(data.labaBersih)) : '–'}
            </Text>
          ) : (
            <Kerangka style={gaya.kerangkaLaba} />
          )}
        </View>
        <View style={gaya.tombolRincian}>
          <Text style={gaya.teksRincian}>Ringkasan</Text>
          <Ionicons name="chevron-forward" size={14} color={warna.utamaTua} accessible={false} />
        </View>
      </View>
      {data && (
        <View style={gaya.arus}>
          <Arus label="Pendapatan" nilai={data.totalPendapatan} titik={warna.hijau} />
          <View style={gaya.garisTegak} />
          <Arus label="Beban" nilai={data.totalBeban} titik={warna.merah} />
        </View>
      )}
    </Pressable>
  );
}

function Arus({ label, nilai, titik }: { label: string; nilai: number; titik: string }) {
  return (
    <View style={gaya.tengah}>
      <View style={gaya.labelArus}>
        <View style={[gaya.titik, { backgroundColor: titik }]} />
        <Text style={gaya.teksArus}>{label}</Text>
      </View>
      <Text style={gaya.nilaiArus} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{rupiah(nilai)}</Text>
    </View>
  );
}

function KisiPembukuan({ kolom, jumlahDraf, tidakSeimbang }: { kolom: 2 | 3; jumlahDraf: number; tidakSeimbang: boolean }) {
  return (
    <View style={[gaya.kartu, gaya.kisi]}>
      {PEMBUKUAN.map((menu) => {
        const draf = menu.rute === '/jurnal' && jumlahDraf > 0;
        const selisih = menu.rute === '/neraca-saldo' && tidakSeimbang;
        return (
          <Pressable
            key={menu.judul}
            onPress={() => router.push(menu.rute)}
            accessibilityRole="button"
            accessibilityLabel={menu.judul + (draf ? `, ${jumlahDraf} draf belum diposting` : selisih ? ', tidak seimbang' : '')}
            accessibilityHint={menu.keterangan}
            style={(s) => [gaya.ikonMenu, { width: `${100 / kolom}%` }, tekan(s)]}
          >
            <View>
              <Ikon ikon={menu.ikon} skema={menu.skema} besar />
              {(draf || selisih) && (
                <View style={gaya.lencana}>
                  <Text style={gaya.teksLencana}>{selisih ? '!' : jumlahDraf > 99 ? '99+' : jumlahDraf}</Text>
                </View>
              )}
            </View>
            <Text style={gaya.judulMenu}>{menu.judul}</Text>
            <Text style={gaya.keteranganMenu}>{menu.keterangan}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ------------------------------------------------------------------ bagian kecil

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <View style={gaya.bagian}>
      <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>{judul}</Text>
      {children}
    </View>
  );
}

function Ikon({ ikon, skema, besar }: { ikon: NamaIkon; skema: Nada; besar?: boolean }) {
  return (
    <View style={[gaya.ikon, besar && gaya.ikonBesar, { backgroundColor: nada[skema].latar }]}>
      <Ionicons name={ikon} size={besar ? 24 : 20} color={nada[skema].teks} accessible={false} />
    </View>
  );
}

function Panah() {
  return <Ionicons name="chevron-forward" size={16} color={warna.teksSamar} accessible={false} />;
}

function PilKoneksi({ koneksi }: { koneksi: Koneksi }) {
  if (koneksi === 'mengecek') return <Kerangka style={gaya.kerangkaKoneksi} />;
  const ok = koneksi === 'terhubung';
  return (
    <View style={[gaya.pilKoneksi, { backgroundColor: ok ? warna.hijauMuda : warna.merahMuda }]}>
      <View style={[gaya.titik, { backgroundColor: ok ? warna.hijau : warna.merah }]} />
      <Text style={[gaya.teksKoneksi, { color: ok ? warna.hijauTua : warna.merahTua }]}>{ok ? 'Terhubung' : 'Terputus'}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ keluar

function LembarKeluar({ username, onBatal, onKeluar }: { username: string; onBatal: () => void; onKeluar: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onBatal}>
      <View style={gaya.wadahLembar}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onBatal} accessible={false}>
          <View style={gaya.tirai} />
        </Pressable>
        <View style={[gaya.lembar, { paddingBottom: 16 + insets.bottom }]}>
          <View style={gaya.pegangan} />
          <View style={gaya.ikonLembar}>
            <Ionicons name="log-out-outline" size={26} color={warna.merahTua} accessible={false} />
          </View>
          <Text accessibilityRole="header" style={gaya.judulLembar}>Keluar dari Buku Konter?</Text>
          <Text style={gaya.teksLembar}>
            Akun <Text style={gaya.tebal}>{username}</Text> akan keluar dari perangkat ini. Data toko tetap tersimpan di server.
          </Text>
          <View style={gaya.aksiLembar}>
            <Pressable onPress={onBatal} accessibilityRole="button" style={(s) => [gaya.tombolLembar, gaya.tombolBatal, tekan(s)]}>
              <Text style={gaya.teksBatal}>Batal</Text>
            </Pressable>
            <Pressable onPress={onKeluar} accessibilityRole="button" accessibilityLabel="Ya, keluar" style={(s) => [gaya.tombolLembar, gaya.tombolKeluar, tekan(s)]}>
              <Text style={gaya.teksKeluar}>Ya, keluar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 18, paddingBottom: 32, gap: 20 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },
  tengah: { flex: 1, minWidth: 0 },
  tebal: { fontWeight: '800', color: warna.teksSekunder },

  kepala: { gap: 2 },
  judul: { color: warna.teks, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  subjudul: { color: warna.teksRedup, fontSize: 13, fontWeight: '600' },

  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 16, gap: 16 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  barisProfil: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.navyMuda, borderWidth: 2, borderColor: MINT },
  inisial: { color: warna.putih, fontSize: 25, fontWeight: '800' },
  nama: { color: warna.putih, fontSize: 21, fontWeight: '800', letterSpacing: -0.4 },
  email: { color: warna.teksTerang, fontSize: 13, marginTop: 1 },
  pilPeran: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, marginTop: 7, borderRadius: radius.penuh, backgroundColor: 'rgba(167, 243, 208, 0.14)' },
  teksPeran: { flexShrink: 1, color: MINT, fontSize: 11, fontWeight: '800' },
  barisToko: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 56, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.09)' },
  labelToko: { color: warna.teksTerang, fontSize: 11, fontWeight: '600' },
  namaToko: { color: warna.putih, fontSize: 15, fontWeight: '800', marginTop: 1 },
  pilUbah: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.13)' },
  teksUbah: { color: warna.putih, fontSize: 12, fontWeight: '800' },

  terputus: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 18, backgroundColor: warna.merahMuda, borderWidth: 1, borderColor: '#fecaca' },
  teksTerputus: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  tombolUlang: { minWidth: 84, height: 38, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: radius.penuh, backgroundColor: warna.putih },
  teksUlang: { color: warna.merahTua, fontSize: 12, fontWeight: '800' },

  bagian: { gap: 10 },
  judulBagian: { color: warna.teks, fontSize: 17, fontWeight: '800', letterSpacing: -0.25, paddingHorizontal: 4 },
  ikon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ikonBesar: { width: 50, height: 50, borderRadius: 17 },

  kartuDeposit: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14 },
  labelUbin: { color: warna.teksRedup, fontSize: 13, fontWeight: '600' },
  nilai: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.4, marginTop: 2, fontVariant: ['tabular-nums'] },
  nilaiBesar: { fontSize: 22, letterSpacing: -0.6 },
  pilMenipis: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: warna.kuningMuda },
  teksMenipis: { color: warna.kuningTua, fontSize: 11, fontWeight: '800' },
  pilIsi: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 38, paddingLeft: 10, paddingRight: 14, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksIsi: { color: warna.utamaTua, fontSize: 13, fontWeight: '800' },
  duaKolom: { flexDirection: 'row', gap: 10 },
  ubin: { flex: 1, minWidth: 0, padding: 14 },
  kepalaUbin: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 },
  keteranganUbin: { color: warna.teksSamar, fontSize: 12, marginTop: 2 },

  kartuLaba: { padding: 16, gap: 14 },
  kepalaLaba: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nilaiLaba: { color: warna.teks, fontSize: 26, fontWeight: '800', letterSpacing: -0.8, marginTop: 3, fontVariant: ['tabular-nums'] },
  tombolRincian: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 34, paddingLeft: 12, paddingRight: 8, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksRincian: { color: warna.utamaTua, fontSize: 12, fontWeight: '800' },
  arus: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 15, backgroundColor: warna.latarLembut },
  garisTegak: { width: 1, alignSelf: 'stretch', backgroundColor: warna.garis },
  labelArus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titik: { width: 7, height: 7, borderRadius: 4 },
  teksArus: { color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
  nilaiArus: { color: warna.teks, fontSize: 14, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] },

  kisi: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6, paddingVertical: 8 },
  ikonMenu: { alignItems: 'center', paddingHorizontal: 5, paddingVertical: 11 },
  judulMenu: { color: warna.teks, fontSize: 13, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  keteranganMenu: { color: warna.teksRedup, fontSize: 11, lineHeight: 15, textAlign: 'center', marginTop: 2 },
  lencana: { position: 'absolute', top: -5, right: -7, minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.merah, borderWidth: 2, borderColor: warna.putih },
  teksLencana: { color: warna.putih, fontSize: 10, fontWeight: '800' },

  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { height: 1, marginLeft: 64, marginRight: 14, backgroundColor: warna.garis },
  judulBaris: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  subBaris: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  pilKoneksi: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.penuh },
  teksKoneksi: { fontSize: 11, fontWeight: '800' },
  versi: { textAlign: 'center', color: warna.teksSamar, fontSize: 12 },

  wadahLembar: { flex: 1, justifyContent: 'flex-end' },
  tirai: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  lembar: { width: '100%', maxWidth: 560, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, backgroundColor: warna.putih, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  pegangan: { width: 40, height: 4, borderRadius: 2, backgroundColor: warna.garisInput, marginBottom: 20 },
  ikonLembar: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.merahMuda, marginBottom: 14 },
  judulLembar: { color: warna.teks, fontSize: 19, fontWeight: '800', textAlign: 'center' },
  teksLembar: { color: warna.teksRedup, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 6, maxWidth: 320 },
  aksiLembar: { alignSelf: 'stretch', flexDirection: 'row', gap: 10, marginTop: 22 },
  tombolLembar: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  tombolBatal: { backgroundColor: warna.latar },
  tombolKeluar: { backgroundColor: warna.merahTua, boxShadow: '0 6px 14px rgba(185, 28, 28, 0.25)' },
  teksBatal: { color: warna.teksSekunder, fontSize: 15, fontWeight: '800' },
  teksKeluar: { color: warna.putih, fontSize: 15, fontWeight: '800' },

  kerangkaBesar: { width: 130, height: 24, marginTop: 5 },
  kerangkaNilai: { width: '75%', height: 20, marginTop: 4 },
  kerangkaLaba: { width: 160, height: 30, marginTop: 6 },
  kerangkaKoneksi: { width: 82, height: 24, borderRadius: radius.penuh },
});
