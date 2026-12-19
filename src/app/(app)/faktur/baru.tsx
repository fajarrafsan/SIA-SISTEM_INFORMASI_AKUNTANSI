import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type PressableStateCallbackType,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPelanggan } from '@/components/AvatarPelanggan';
import { KalenderTanggal } from '@/components/KalenderTanggal';
import { Kerangka } from '@/components/Kerangka';
import { PilihModal } from '@/components/PilihModal';
import { Galat, Isian, KotakPesan, Tombol, type NamaIkon } from '@/components/ui';
import { ambilToken, ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { bacaDraf, simpanDraf, type DrafJual } from '@/lib/drafJual';
import { angka, geserHari, hariIniIso, hariSingkat, jumlahkan, rupiah, rupiahRingkas, tanggal as tanggalSingkat, tanggalPanjang, tanggalSah } from '@/lib/format';
import { gayaJenis } from '@/lib/gayaProduk';
import { kategoriUntuk, kenaliNomor, type NomorDikenali } from '@/lib/operator';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { nada, radius, warna } from '@/lib/theme';
import type { CaraBayar, Deposit, Faktur, Pelanggan, Produk } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Batas kuantitas per baris untuk produk tanpa stok (elektrik dan jasa). */
const MAKS_TANPA_STOK = 999;
/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
const JARAK_GRID = 10;
const LEBAR_TILE_MIN = 150;
const LEBAR_PANEL = 400;
const DEPOSIT_MENIPIS = 100_000;

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

type Baris = { produkId: number; qty: number; produk: Produk };

function labelTanggal(iso: string): string {
  const hariIni = hariIniIso();
  if (iso === hariIni) return 'Hari ini · ' + tanggalPanjang(iso);
  if (iso === geserHari(hariIni, -1)) return 'Kemarin · ' + tanggalSingkat(iso);
  return hariSingkat(iso) + ', ' + tanggalSingkat(iso);
}

function gayaDari(p: Produk) {
  return gayaJenis(p.nama, p.kategori, p.jenis);
}

/**
 * Transaksi cepat: ketik nomor tujuan, ketuk produk, simpan. Pelanggan
 * hanya wajib untuk kasbon; transaksi tunai tanpa nama dicatat atas nama
 * Pelanggan Umum.
 */
export default function Jual() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const lebar = width >= 900;
  const sisi = lebar ? 24 : 16;
  const produk = useApi<Produk[]>('/penjualan/produk', { aktif: true });
  const pelanggan = useApi<Pelanggan[]>('/penjualan/pelanggan');
  const deposit = useApi<Deposit>('/penjualan/deposit');
  const { pengguna } = useAuth();
  const manajer = !!pengguna?.manajer;

  const [nomorTujuan, setNomorTujuan] = useState('');
  const [keranjang, setKeranjang] = useState<{ produkId: number; qty: number }[]>([]);
  const [cari, setCari] = useState('');
  const [kategori, setKategori] = useState('SEMUA');
  const [caraBayar, setCaraBayar] = useState<CaraBayar>('TUNAI');
  const [pelangganId, setPelangganId] = useState<number | null>(null);
  const [pilihPelanggan, setPilihPelanggan] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [tanggal, setTanggal] = useState(hariIniIso());
  const [kalender, setKalender] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const { kirim, mulaiBaru, siapkanKunci, kunciBelumPasti } = useSekaliKirim();
  const [galat, setGalat] = useState<string | null>(null);
  const [dipulihkan, setDipulihkan] = useState<'belum-disimpan' | 'belum-pasti' | null>(null);
  const gulir = useRef<ScrollViewInstance>(null);
  const posisiPesanan = useRef(0);

  // Pesan galat lama (misalnya saldo deposit kurang) tidak berlaku lagi setelah
  // pengguna kembali dari layar lain, seperti isi saldo atau tambah pelanggan.
  useFocusEffect(useCallback(() => setGalat(null), []));

  const susunDraf = (kunci: string | null): DrafJual | null =>
    keranjang.length === 0
      ? null
      : {
          item: keranjang.map((k) => [k.produkId, k.qty]),
          nomorTujuan,
          caraBayar,
          pelangganId,
          catatan,
          // Yang belum dikirim mengikuti hari saat dibuka lagi; yang sudah dikirim harus tetap sama persis.
          tanggal: kunci === null && tanggal === hariIniIso() ? null : tanggal,
          kunci,
        };
  const sesuaikanDraf = useDraf(pengguna?.id ?? null, susunDraf, kunciBelumPasti, (draf) => {
    setKeranjang(draf.item.map(([produkId, qty]) => ({ produkId, qty })));
    setNomorTujuan(draf.nomorTujuan);
    setCaraBayar(draf.caraBayar);
    setPelangganId(draf.pelangganId);
    setCatatan(draf.catatan);
    if (draf.tanggal) setTanggal(draf.tanggal);
    mulaiBaru(draf.kunci);
    setDipulihkan(draf.kunci ? 'belum-pasti' : 'belum-disimpan');
  });

  const kosongkan = () => {
    setKeranjang([]);
    setDipulihkan(null);
    setGalat(null);
    mulaiBaru();
  };

  const peta = useMemo(() => new Map((produk.data ?? []).map((p) => [p.id, p])), [produk.data]);
  const daftarKategori = useMemo(
    () => [...new Set((produk.data ?? []).map((p) => p.kategori).filter((k): k is string => !!k))].sort(),
    [produk.data],
  );
  const hitungKategori = useMemo(() => {
    const hasil: Record<string, number> = { SEMUA: (produk.data ?? []).length };
    for (const p of produk.data ?? []) if (p.kategori) hasil[p.kategori] = (hasil[p.kategori] ?? 0) + 1;
    return hasil;
  }, [produk.data]);
  const tersaring = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return (produk.data ?? []).filter((p) => {
      if (kategori !== 'SEMUA' && p.kategori !== kategori) return false;
      if (!kata) return true;
      return [p.nama, p.kode, p.kategori ?? ''].some((t) => t.toLowerCase().includes(kata));
    });
  }, [produk.data, cari, kategori]);
  const dikenali = useMemo(() => kenaliNomor(nomorTujuan), [nomorTujuan]);
  const kategoriSaran = kategoriUntuk(dikenali, daftarKategori);
  const daftarPelanggan = (pelanggan.data ?? []).filter((p) => p.kode.toUpperCase() !== 'UMUM');
  const pelangganDipilih = daftarPelanggan.find((p) => p.id === pelangganId) ?? null;

  const qtyDari = (id: number) => keranjang.find((k) => k.produkId === id)?.qty ?? 0;
  const maksDari = (p: Produk) => (p.berstok ? p.stok : MAKS_TANPA_STOK);
  const aturQty = (p: Produk, qty: number) => {
    const aman = Math.max(0, Math.min(qty, maksDari(p)));
    setKeranjang((lama) => {
      const tanpa = lama.filter((k) => k.produkId !== p.id);
      if (aman === 0) return tanpa;
      return lama.some((k) => k.produkId === p.id)
        ? lama.map((k) => (k.produkId === p.id ? { ...k, qty: aman } : k))
        : [...lama, { produkId: p.id, qty: aman }];
    });
    setGalat(null);
  };

  const baris = keranjang
    .map((k) => ({ ...k, produk: peta.get(k.produkId) }))
    .filter((b): b is Baris => !!b.produk);
  const total = jumlahkan(baris.map((b) => b.produk.hargaJual * b.qty));
  const laba = jumlahkan(baris.map((b) => b.produk.laba * b.qty));
  const modalElektrik = jumlahkan(baris.filter((b) => b.produk.jenis === 'ELEKTRIK').map((b) => b.produk.hargaPokok * b.qty));
  const depositKurang = deposit.data != null && modalElektrik > deposit.data.saldo;
  const jumlahBarang = baris.reduce((n, b) => n + b.qty, 0);
  const galatPelanggan = caraBayar === 'KREDIT' && pelangganId === null && !!galat;

  const pilihCara = (c: CaraBayar) => {
    setCaraBayar(c);
    setGalat(null);
    if (c === 'KREDIT' && pelangganId === null) setPilihPelanggan(true);
  };

  const simpan = async () => {
    setGalat(null);
    if (baris.length === 0) {
      setGalat('Pilih minimal satu produk.');
      return;
    }
    if (!tanggalSah(tanggal)) {
      setGalat('Tanggal tidak valid.');
      return;
    }
    if (caraBayar === 'KREDIT' && pelangganId === null) {
      setGalat('Kasbon harus atas nama pelanggan. Pilih pelanggannya dulu.');
      return;
    }
    setMenyimpan(true);
    try {
      // Disimpan bersama kuncinya dulu: kalau aplikasi tertutup sebelum dijawab, kirim ulangnya tidak menjadi transaksi kedua.
      await sesuaikanDraf(susunDraf(siapkanKunci()));
      const hasil = await kirim<Faktur>('/penjualan/faktur', {
        tanggal,
        pelangganId,
        caraBayar,
        nomorTujuan: nomorTujuan.trim() || null,
        catatan: catatan.trim() || null,
        items: baris.map((b) => ({ produkId: b.produkId, kuantitas: b.qty })),
      });
      await sesuaikanDraf(null);
      router.replace({ pathname: '/faktur/[id]', params: { id: String(hasil.id), baru: '1' } });
    } catch (e) {
      sesuaikanDraf(susunDraf(kunciBelumPasti()));
      const kolom = e instanceof ApiError ? Object.values(e.kolom)[0] : undefined;
      setGalat(kolom ?? pesanGalat(e));
      setMenyimpan(false);
      deposit.segarkan();
      produk.segarkan();
    }
  };

  if (produk.galat && !produk.data) return <Galat galat={produk.galat} onUlang={produk.segarkan} />;

  const kartuNomor = (
    <KartuNomor
      nilai={nomorTujuan}
      onUbah={setNomorTujuan}
      dikenali={dikenali}
      saran={kategoriSaran}
      kategoriAktif={kategori}
      onPakaiSaran={() => kategoriSaran && setKategori(kategoriSaran)}
      saldo={deposit.data?.saldo ?? null}
    />
  );

  const bagianProduk = (
    <View style={gaya.bagian}>
      <View style={gaya.kepalaBagian}>
        <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Pilih produk</Text>
        {produk.data && <Text style={gaya.catatanBagian}>{angka(tersaring.length)} produk</Text>}
      </View>
      <KolomCari nilai={cari} onUbah={setCari} />
      {daftarKategori.length > 0 && (
        <DeretKategori
          nilai={kategori}
          onUbah={setKategori}
          pilihan={['SEMUA', ...daftarKategori]}
          hitung={hitungKategori}
          saran={kategoriSaran}
          sisi={sisi}
        />
      )}
      {produk.memuat || !produk.data ? (
        <GridProduk.Kerangka />
      ) : produk.data.length === 0 ? (
        <Kosong
          ikon="cube-outline"
          judul="Belum ada produk"
          teks={manajer ? 'Tambahkan produk yang dijual dulu, misalnya pulsa, kuota, atau aksesoris.' : 'Minta manajer menambahkan produk yang dijual dulu.'}
          aksi={manajer && <Tombol judul="Tambah produk" kecil varian="kedua" ikon="add" onPress={() => router.push('/produk/form')} />}
        />
      ) : tersaring.length === 0 ? (
        <Kosong
          ikon="search-outline"
          judul="Produk tidak ditemukan"
          teks={kategori !== 'SEMUA' ? `Tidak ada yang cocok di kategori ${kategori}.` : 'Coba kata kunci lain, misalnya "tsel 10".'}
          aksi={
            kategori !== 'SEMUA' ? (
              <Tombol judul="Cari di semua kategori" kecil varian="kedua" onPress={() => setKategori('SEMUA')} />
            ) : undefined
          }
        />
      ) : (
        <GridProduk daftar={tersaring} qtyDari={qtyDari} maksDari={maksDari} onAtur={aturQty} />
      )}
    </View>
  );

  const bagianPesanan =
    baris.length > 0 ? (
      <KartuPesanan
        baris={baris}
        total={total}
        laba={laba}
        jumlahBarang={jumlahBarang}
        maksDari={maksDari}
        onAtur={aturQty}
        onKosongkan={kosongkan}
      />
    ) : lebar ? (
      <View style={[gaya.kartu, gaya.pesananKosong]}>
        <View style={gaya.ikonPesananKosong}>
          <Ionicons name="cart-outline" size={24} color={warna.utamaTua} accessible={false} />
        </View>
        <Text style={gaya.judulPesananKosong}>Pesanan masih kosong</Text>
        <Text style={gaya.teksPesananKosong}>Ketuk produk di sebelah kiri untuk menambahkannya.</Text>
      </View>
    ) : null;

  const pitaDipulihkan =
    dipulihkan && keranjang.length > 0 ? (
      <KotakPesan nadaWarna="biru" ikon="cart-outline" judul={dipulihkan === 'belum-pasti' ? 'Pesanan tadi belum pasti tersimpan' : 'Pesanan tadi belum tersimpan'}>
        <View style={{ gap: 8 }}>
          <Text style={gaya.teksPulih}>
            {dipulihkan === 'belum-pasti'
              ? 'Pesanan ini sempat dikirim, tetapi jawaban servernya belum sampai. Tekan simpan lagi; kalau ternyata sudah masuk, tidak akan tercatat dua kali.'
              : 'Isinya dibuka lagi supaya tidak perlu diulang dari awal. Cek dulu sebelum disimpan.'}
          </Text>
          <Tombol
            judul="Mulai pesanan baru"
            kecil
            varian="kedua"
            onPress={() => {
              kosongkan();
              setNomorTujuan('');
              setCatatan('');
              setPelangganId(null);
              setCaraBayar('TUNAI');
              setTanggal(hariIniIso());
            }}
            style={{ alignSelf: 'flex-start' }}
          />
        </View>
      </KotakPesan>
    ) : null;

  const peringatanDeposit =
    depositKurang && deposit.data ? (
      <KotakPesan nadaWarna="kuning" ikon="warning-outline" judul="Saldo deposit tidak cukup">
        <View style={{ gap: 8 }}>
          <Text style={gaya.teksPeringatan}>
            Sisa {rupiah(deposit.data.saldo)}, transaksi ini butuh modal {rupiah(modalElektrik)}.
          </Text>
          {manajer ? (
            <Tombol judul="Isi saldo deposit" kecil varian="kedua" onPress={() => router.push('/deposit')} style={{ alignSelf: 'flex-start' }} />
          ) : (
            <Text style={gaya.teksPeringatan}>Minta manajer mengisi saldonya.</Text>
          )}
        </View>
      </KotakPesan>
    ) : null;

  const bagianBayar = (
    <View style={gaya.bagian}>
      <View style={gaya.kepalaBagian}>
        <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Pembayaran</Text>
      </View>
      <View style={[gaya.kartu, gaya.isiKartu]}>
        <PilihCara nilai={caraBayar} onUbah={pilihCara} />

        <Text style={gaya.labelIsian}>
          Pelanggan{' '}
          <Text style={caraBayar === 'KREDIT' ? gaya.wajib : gaya.opsional}>
            · {caraBayar === 'KREDIT' ? 'wajib untuk kasbon' : 'opsional'}
          </Text>
        </Text>
        <View style={[gaya.barisPilih, galatPelanggan && gaya.bingkaiGalat]}>
          <Pressable
            onPress={() => setPilihPelanggan(true)}
            accessibilityRole="button"
            accessibilityLabel={'Pelanggan, ' + (pelangganDipilih ? pelangganDipilih.nama : 'Pelanggan Umum') + '. Ketuk untuk memilih'}
            style={({ pressed }) => [gaya.isiBarisPilih, pressed && { opacity: 0.7 }]}
          >
            {pelangganDipilih ? (
              <AvatarPelanggan nama={pelangganDipilih.nama} ukuran={40} />
            ) : (
              <View style={[gaya.avatarUmum, caraBayar === 'KREDIT' && { backgroundColor: warna.kuningMuda }]}>
                <Ionicons name="person-outline" size={19} color={caraBayar === 'KREDIT' ? warna.kuningTua : warna.teksRedup} accessible={false} />
              </View>
            )}
            <View style={gaya.tengah}>
              <Text style={gaya.namaPilih} numberOfLines={1}>
                {pelangganDipilih ? pelangganDipilih.nama : caraBayar === 'KREDIT' ? 'Pilih pelanggan' : 'Pelanggan Umum'}
              </Text>
              <Text style={gaya.subPilih} numberOfLines={1}>
                {pelangganDipilih ? [pelangganDipilih.kode, pelangganDipilih.telepon].filter(Boolean).join(' · ') : 'Ketuk untuk memilih'}
              </Text>
            </View>
            {!pelangganDipilih && <Ionicons name="chevron-forward" size={17} color={warna.teksSamar} accessible={false} />}
          </Pressable>
          {pelangganDipilih && (
            <Pressable
              onPress={() => setPelangganId(null)}
              accessibilityRole="button"
              accessibilityLabel="Kosongkan pelanggan"
              hitSlop={6}
              style={(s) => [gaya.tombolHapus, tekan(s)]}
            >
              <Ionicons name="close" size={18} color={warna.teksSekunder} accessible={false} />
            </Pressable>
          )}
        </View>
        <Pressable onPress={() => router.push('/pelanggan?baru=1')} accessibilityRole="link" hitSlop={6} style={gaya.tautanBaru}>
          <Ionicons name="add-circle-outline" size={16} color={warna.utamaTua} accessible={false} />
          <Text style={gaya.teksTautan}>Pelanggan baru</Text>
        </Pressable>

        <Text style={gaya.labelIsian}>Tanggal</Text>
        <Pressable
          onPress={() => setKalender(true)}
          accessibilityRole="button"
          accessibilityLabel={'Tanggal transaksi, ' + labelTanggal(tanggal)}
          style={({ pressed }) => [gaya.barisPilih, gaya.isiBarisPilih, tanggal !== hariIniIso() && gaya.tanggalMundur, pressed && { opacity: 0.7 }]}
        >
          <View style={[gaya.avatarUmum, { backgroundColor: warna.utamaMuda }]}>
            <Ionicons name="calendar-outline" size={18} color={warna.utamaTua} accessible={false} />
          </View>
          <Text style={[gaya.namaPilih, gaya.tengah]} numberOfLines={1}>{labelTanggal(tanggal)}</Text>
          {tanggal !== hariIniIso() && (
            <View style={gaya.pilMundur}>
              <Text style={gaya.teksMundur}>Bukan hari ini</Text>
            </View>
          )}
          <Ionicons name="chevron-down" size={16} color={warna.teksSamar} accessible={false} />
        </Pressable>

        <Isian
          label="Catatan (opsional)"
          value={catatan}
          onChangeText={setCatatan}
          maxLength={200}
          placeholder="Contoh: bayar pakai QRIS"
          style={gaya.isianCatatan}
        />
      </View>
    </View>
  );

  const checkout = (
    <Checkout
      total={total}
      laba={laba}
      jumlahBarang={jumlahBarang}
      caraBayar={caraBayar}
      menyimpan={menyimpan}
      galat={galat}
      onSimpan={simpan}
      mengambang={!lebar}
      bawah={insets.bottom}
      onLihat={lebar ? undefined : () => gulir.current?.scrollTo({ y: Math.max(posisiPesanan.current - 12, 0), animated: true })}
    />
  );

  const modal = (
    <>
      <PilihModal
        terlihat={pilihPelanggan}
        judul="Pilih pelanggan"
        teksKosong={pelanggan.memuat ? 'Memuat pelanggan…' : 'Belum ada pelanggan. Tambahkan lewat Pelanggan baru.'}
        butir={daftarPelanggan.map((p) => ({ id: p.id, judul: p.nama, subjudul: [p.kode, p.telepon].filter(Boolean).join(' · ') }))}
        onTutup={() => setPilihPelanggan(false)}
        onPilih={(id) => {
          setPelangganId(id);
          setPilihPelanggan(false);
          setGalat(null);
        }}
      />
      {kalender && (
        <KalenderTanggal
          nilai={tanggal}
          onTutup={() => setKalender(false)}
          onPilih={(iso) => {
            setKalender(false);
            setTanggal(iso);
            setGalat(null);
          }}
        />
      )}
    </>
  );

  if (lebar) {
    return (
      <KeyboardAvoidingView style={[gaya.layar, gaya.dua]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={gaya.layar} contentContainerStyle={[gaya.isiKiri, { paddingHorizontal: sisi }]} keyboardShouldPersistTaps="handled">
          {pitaDipulihkan}
          {kartuNomor}
          {bagianProduk}
        </ScrollView>
        <View style={gaya.panel}>
          <ScrollView style={gaya.layar} contentContainerStyle={gaya.isiPanel} keyboardShouldPersistTaps="handled">
            <View style={gaya.bagian}>
              <View style={gaya.kepalaBagian}>
                <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Pesanan</Text>
                {jumlahBarang > 0 && <Text style={gaya.catatanBagian}>{angka(jumlahBarang)} barang</Text>}
              </View>
              {bagianPesanan}
            </View>
            {peringatanDeposit}
            {bagianBayar}
          </ScrollView>
          {checkout}
        </View>
        {modal}
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={gaya.layar}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        ref={gulir}
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi, paddingBottom: 130 + insets.bottom + (galat ? 56 : 0) }]}
        keyboardShouldPersistTaps="handled"
      >
        {pitaDipulihkan}
        {kartuNomor}
        {bagianProduk}
        {bagianPesanan && (
          <View
            style={gaya.bagian}
            onLayout={(e: LayoutChangeEvent) => {
              posisiPesanan.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={gaya.kepalaBagian}>
              <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Pesanan</Text>
              <Text style={gaya.catatanBagian}>{angka(jumlahBarang)} barang</Text>
            </View>
            {bagianPesanan}
          </View>
        )}
        {peringatanDeposit}
        {bagianBayar}
      </ScrollView>
      {checkout}
      {modal}
    </KeyboardAvoidingView>
  );
}

// ------------------------------------------------------------------ pesanan yang belum tersimpan

/**
 * Menyimpan isi pesanan di HP selagi diketik, lalu membukanya lagi bila
 * halaman ini tertutup tanpa sengaja: login berakhir, aplikasi tertutup, atau
 * halaman web dimuat ulang. Pesanan yang ditinggalkan dengan tombol kembali
 * dibuang, supaya tidak terbawa ke pembeli berikutnya, kecuali kirimannya
 * belum pasti diterima server.
 *
 * @returns fungsi untuk menulis keadaan tertentu saat itu juga
 */
function useDraf(
  penggunaId: number | null,
  susun: (kunci: string | null) => DrafJual | null,
  kunciBelumPasti: () => string | null,
  onPulih: (draf: DrafJual) => void,
) {
  const [siap, setSiap] = useState(false);
  const terbaru = useRef({ susun, onPulih });
  useEffect(() => {
    terbaru.current = { susun, onPulih };
  });

  useEffect(() => {
    if (penggunaId === null) return;
    let batal = false;
    let dibaca = false;
    bacaDraf(penggunaId).then((draf) => {
      if (batal) return;
      dibaca = true;
      if (draf) terbaru.current.onPulih(draf);
      setSiap(true);
    });
    return () => {
      batal = true;
      if (!dibaca) return;
      const kunci = kunciBelumPasti();
      const tidakSengaja = ambilToken() === null || kunci !== null;
      simpanDraf(penggunaId, tidakSengaja ? terbaru.current.susun(kunci) : null);
    };
  }, [penggunaId, kunciBelumPasti]);

  // Teksnya dibandingkan agar hanya perubahan isi yang ditulis, bukan setiap kali layar digambar ulang.
  const isi = JSON.stringify(susun(null));
  useEffect(() => {
    if (!siap || penggunaId === null) return;
    const timer = setTimeout(() => simpanDraf(penggunaId, terbaru.current.susun(kunciBelumPasti())), 400);
    return () => clearTimeout(timer);
  }, [isi, siap, penggunaId, kunciBelumPasti]);

  return async (draf: DrafJual | null) => {
    if (penggunaId !== null) await simpanDraf(penggunaId, draf);
  };
}

// ------------------------------------------------------------------ nomor tujuan

function KartuNomor({ nilai, onUbah, dikenali, saran, kategoriAktif, onPakaiSaran, saldo }: {
  nilai: string;
  onUbah: (nilai: string) => void;
  dikenali: NomorDikenali | null;
  saran: string | null;
  kategoriAktif: string;
  onPakaiSaran: () => void;
  saldo: number | null;
}) {
  const [fokus, setFokus] = useState(false);
  const menipis = saldo !== null && saldo < DEPOSIT_MENIPIS;

  return (
    <View style={gaya.hero}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <View style={gaya.atasHero}>
        <Text style={gaya.labelHero}>Nomor tujuan</Text>
        {saldo !== null && (
          <Pressable
            onPress={() => router.push('/deposit')}
            accessibilityRole="button"
            accessibilityLabel={`Saldo deposit ${rupiah(saldo)}${menipis ? ', menipis' : ''}. Buka saldo deposit`}
            style={(s) => [gaya.pilDeposit, menipis && gaya.pilDepositMenipis, tekan(s)]}
          >
            <Ionicons name={menipis ? 'warning-outline' : 'wallet-outline'} size={13} color={menipis ? '#fde68a' : MINT} accessible={false} />
            <Text style={[gaya.teksDeposit, menipis && { color: '#fde68a' }]}>Deposit {rupiahRingkas(saldo)}</Text>
          </Pressable>
        )}
      </View>

      <View style={[gaya.bingkaiNomor, fokus && gaya.bingkaiNomorFokus]}>
        <Ionicons name={dikenali?.pln ? 'flash' : 'call'} size={19} color={MINT} accessible={false} />
        <TextInput
          value={nilai}
          onChangeText={onUbah}
          placeholder="08xx atau ID PLN"
          placeholderTextColor="rgba(186, 197, 227, 0.55)"
          keyboardType="phone-pad"
          maxLength={30}
          accessibilityLabel="Nomor tujuan, opsional"
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          style={[gaya.isianNomor, tanpaGarisFokus]}
        />
        {nilai.length > 0 && (
          <Pressable onPress={() => onUbah('')} accessibilityRole="button" accessibilityLabel="Hapus nomor" hitSlop={6} style={(s) => [gaya.hapusNomor, tekan(s)]}>
            <Ionicons name="close-circle" size={20} color={warna.teksTerang} accessible={false} />
          </Pressable>
        )}
      </View>

      <View style={gaya.barisDeteksi}>
        {dikenali ? (
          <>
            <View style={gaya.pilOperator}>
              <Ionicons name={dikenali.pln ? 'flash-outline' : 'cellular-outline'} size={13} color={MINT} accessible={false} />
              <Text style={gaya.teksOperator}>{dikenali.nama}</Text>
            </View>
            {saran && saran !== kategoriAktif && (
              <Pressable onPress={onPakaiSaran} accessibilityRole="button" style={(s) => [gaya.pilSaran, tekan(s)]}>
                <Text style={gaya.teksSaran}>Tampilkan produk {saran}</Text>
                <Ionicons name="arrow-forward" size={13} color={warna.navyGelap} accessible={false} />
              </Pressable>
            )}
          </>
        ) : (
          <Text style={gaya.petunjukHero}>Opsional. Kosongkan untuk aksesoris atau jasa.</Text>
        )}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ cari & kategori

function KolomCari({ nilai, onUbah }: { nilai: string; onUbah: (nilai: string) => void }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={[gaya.cari, fokus && gaya.cariFokus]}>
      <Ionicons name="search" size={18} color={fokus ? warna.utama : warna.teksSamar} accessible={false} />
      <TextInput
        value={nilai}
        onChangeText={onUbah}
        placeholder="Cari produk, misalnya: tsel 10"
        placeholderTextColor={warna.teksSamar}
        accessibilityLabel="Cari produk"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFokus(true)}
        onBlur={() => setFokus(false)}
        style={[gaya.isianCari, tanpaGarisFokus]}
      />
      {nilai.length > 0 && (
        <Pressable onPress={() => onUbah('')} accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={6} style={(s) => [gaya.hapusCari, tekan(s)]}>
          <Ionicons name="close-circle" size={19} color={warna.teksSamar} accessible={false} />
        </Pressable>
      )}
    </View>
  );
}

function DeretKategori({ nilai, onUbah, pilihan, hitung, saran, sisi }: {
  nilai: string;
  onUbah: (nilai: string) => void;
  pilihan: string[];
  hitung: Record<string, number>;
  saran: string | null;
  sisi: number;
}) {
  const gulir = useRef<ScrollViewInstance>(null);
  const posisi = useRef<Record<string, number>>({});

  // Kategori bisa dipilih dari saran nomor tujuan; pastikan chip-nya terlihat.
  useEffect(() => {
    const x = posisi.current[nilai];
    if (x !== undefined) gulir.current?.scrollTo({ x: Math.max(x - sisi - 40, 0), animated: true });
  }, [nilai, sisi]);

  return (
    <ScrollView
      ref={gulir}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -sisi }}
      contentContainerStyle={[gaya.deretChip, { paddingHorizontal: sisi }]}
    >
      {pilihan.map((k) => {
        const aktif = k === nilai;
        const label = k === 'SEMUA' ? 'Semua' : k;
        return (
          <Pressable
            key={k}
            onPress={() => onUbah(k)}
            onLayout={(e: LayoutChangeEvent) => {
              posisi.current[k] = e.nativeEvent.layout.x;
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: aktif }}
            accessibilityLabel={`${label}, ${hitung[k] ?? 0} produk`}
            style={(s) => [gaya.chip, aktif && gaya.chipAktif, !aktif && k === saran && gaya.chipSaran, tekan(s)]}
          >
            <Text style={[gaya.teksChip, aktif && gaya.teksChipAktif]}>{label}</Text>
            <View style={[gaya.hitungChip, aktif && gaya.hitungChipAktif]}>
              <Text style={[gaya.teksHitung, aktif && gaya.teksHitungAktif]}>{angka(hitung[k] ?? 0)}</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ grid produk

function useLebarTile() {
  const [lebarGrid, setLebarGrid] = useState(0);
  const kolom = Math.max(2, Math.floor((lebarGrid + JARAK_GRID) / (LEBAR_TILE_MIN + JARAK_GRID)));
  const lebarTile = lebarGrid > 0 ? Math.floor((lebarGrid - JARAK_GRID * (kolom - 1)) / kolom) : 0;
  const onLayout = (e: LayoutChangeEvent) => setLebarGrid(e.nativeEvent.layout.width);
  return { lebarTile, onLayout };
}

function GridProduk({ daftar, qtyDari, maksDari, onAtur }: {
  daftar: Produk[];
  qtyDari: (id: number) => number;
  maksDari: (p: Produk) => number;
  onAtur: (p: Produk, qty: number) => void;
}) {
  const { lebarTile, onLayout } = useLebarTile();
  return (
    <View style={gaya.grid} onLayout={onLayout}>
      {lebarTile > 0 &&
        daftar.map((p) => <TileProduk key={p.id} p={p} lebar={lebarTile} qty={qtyDari(p.id)} maks={maksDari(p)} onAtur={(q) => onAtur(p, q)} />)}
    </View>
  );
}

GridProduk.Kerangka = function KerangkaGrid() {
  const { lebarTile, onLayout } = useLebarTile();
  return (
    <View style={gaya.grid} onLayout={onLayout}>
      {lebarTile > 0 &&
        [0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={[gaya.tile, { width: lebarTile }]}>
            <Kerangka style={gaya.kerangkaIkon} />
            <Kerangka style={gaya.kerangkaNama} />
            <Kerangka style={gaya.kerangkaHarga} />
            <Kerangka style={gaya.kerangkaTombol} />
          </View>
        ))}
    </View>
  );
};

function TileProduk({ p, lebar, qty, maks, onAtur }: { p: Produk; lebar: number; qty: number; maks: number; onAtur: (qty: number) => void }) {
  const habis = p.berstok && p.stok <= 0;
  const sedikit = p.berstok && !habis && p.stok <= 3;
  const { ikon, skema } = gayaDari(p);
  const sub = p.berstok ? (habis ? 'Stok habis' : `Stok ${angka(p.stok)}`) : p.kategori ?? (p.jenis === 'ELEKTRIK' ? 'Elektrik' : 'Jasa');
  const penuh = qty >= maks;

  return (
    <View style={[gaya.tile, { width: lebar }, qty > 0 && gaya.tileDipilih, habis && gaya.tileHabis]}>
      <Pressable
        onPress={() => onAtur(qty + 1)}
        disabled={habis || penuh}
        accessibilityRole="button"
        accessibilityLabel={`Tambah ${p.nama}, ${rupiah(p.hargaJual)}, ${sub}${qty > 0 ? `, sudah ${qty} di pesanan` : ''}`}
        style={({ pressed }) => [gaya.badanTile, pressed && gaya.badanDitekan]}
      >
        <View style={[gaya.ikonTile, { backgroundColor: nada[skema].latar }]}>
          <Ionicons name={ikon} size={18} color={nada[skema].teks} accessible={false} />
        </View>
        <Text style={gaya.namaTile} numberOfLines={2}>{p.nama}</Text>
        <Text style={[gaya.subTile, sedikit && { color: warna.kuningTua }, habis && { color: warna.merahTua }]} numberOfLines={1}>{sub}</Text>
        <Text style={gaya.hargaTile} numberOfLines={1}>{rupiah(p.hargaJual)}</Text>
      </Pressable>
      {qty > 0 ? (
        <Stepper nama={p.nama} qty={qty} maks={maks} onUbah={onAtur} penuh />
      ) : (
        <Pressable
          onPress={() => onAtur(1)}
          disabled={habis}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={(s) => [gaya.tombolTambah, habis && { opacity: 0.6 }, tekan(s)]}
        >
          <Ionicons name={habis ? 'close' : 'add'} size={16} color={habis ? warna.teksSamar : warna.utamaTua} accessible={false} />
          <Text style={[gaya.teksTambah, habis && { color: warna.teksSamar }]}>{habis ? 'Habis' : 'Tambah'}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Stepper({ nama, qty, maks, onUbah, penuh }: { nama: string; qty: number; maks: number; onUbah: (qty: number) => void; penuh?: boolean }) {
  const hapus = qty <= 1;
  return (
    <View style={[gaya.stepper, penuh && gaya.stepperPenuh]}>
      <Pressable
        onPress={() => onUbah(qty - 1)}
        accessibilityRole="button"
        accessibilityLabel={(hapus ? 'Hapus ' : 'Kurangi ') + nama}
        hitSlop={4}
        style={(s) => [gaya.tombolStepper, tekan(s)]}
      >
        <Ionicons name={hapus ? 'trash-outline' : 'remove'} size={16} color={hapus ? warna.merahTua : warna.utamaTua} accessible={false} />
      </Pressable>
      <Text style={gaya.angkaStepper} accessibilityLabel={`${qty} ${nama}`}>{qty}</Text>
      <Pressable
        onPress={() => onUbah(qty + 1)}
        disabled={qty >= maks}
        accessibilityRole="button"
        accessibilityLabel={'Tambah satu ' + nama}
        accessibilityState={{ disabled: qty >= maks }}
        hitSlop={4}
        style={(s) => [gaya.tombolStepper, qty >= maks && { opacity: 0.35 }, tekan(s)]}
      >
        <Ionicons name="add" size={16} color={warna.utamaTua} accessible={false} />
      </Pressable>
    </View>
  );
}

// ------------------------------------------------------------------ pesanan

function KartuPesanan({ baris, total, laba, jumlahBarang, maksDari, onAtur, onKosongkan }: {
  baris: Baris[];
  total: number;
  laba: number;
  jumlahBarang: number;
  maksDari: (p: Produk) => number;
  onAtur: (p: Produk, qty: number) => void;
  onKosongkan: () => void;
}) {
  return (
    <View style={[gaya.kartu, gaya.pesanan]}>
      {baris.map((b, i) => {
        const { ikon, skema } = gayaDari(b.produk);
        return (
          <View key={b.produkId} style={gaya.barisPesanan}>
            {i > 0 && <View style={gaya.garisPesanan} />}
            <View style={[gaya.ikonPesanan, { backgroundColor: nada[skema].latar }]}>
              <Ionicons name={ikon} size={17} color={nada[skema].teks} accessible={false} />
            </View>
            <View style={gaya.tengahPesanan}>
              <View style={gaya.atasPesanan}>
                <Text style={gaya.namaPesanan} numberOfLines={2}>{b.produk.nama}</Text>
                <Text style={gaya.totalPesanan}>{rupiah(b.produk.hargaJual * b.qty)}</Text>
              </View>
              <View style={gaya.bawahPesanan}>
                <Text style={gaya.hargaSatuan}>@ {rupiah(b.produk.hargaJual)}</Text>
                <Stepper nama={b.produk.nama} qty={b.qty} maks={maksDari(b.produk)} onUbah={(q) => onAtur(b.produk, q)} />
              </View>
            </View>
          </View>
        );
      })}
      <View style={gaya.kakiPesanan}>
        <View style={gaya.barisKaki}>
          <Text style={gaya.labelKaki}>Total {angka(jumlahBarang)} barang</Text>
          <Text style={gaya.nilaiKaki}>{rupiah(total)}</Text>
        </View>
        <View style={gaya.barisKaki}>
          <Pressable onPress={onKosongkan} accessibilityRole="button" accessibilityLabel="Kosongkan pesanan" hitSlop={6} style={gaya.kosongkan}>
            <Ionicons name="trash-outline" size={14} color={warna.merahTua} accessible={false} />
            <Text style={gaya.teksKosongkan}>Kosongkan</Text>
          </Pressable>
          <Text style={gaya.untung}>Untung {rupiah(laba)}</Text>
        </View>
      </View>
    </View>
  );
}

// ------------------------------------------------------------------ pembayaran

const CARA: { nilai: CaraBayar; judul: string; sub: string; ikon: NamaIkon }[] = [
  { nilai: 'TUNAI', judul: 'Tunai', sub: 'Bayar sekarang', ikon: 'cash-outline' },
  { nilai: 'KREDIT', judul: 'Kasbon', sub: 'Bayar nanti', ikon: 'time-outline' },
];

function PilihCara({ nilai, onUbah }: { nilai: CaraBayar; onUbah: (nilai: CaraBayar) => void }) {
  return (
    <View style={gaya.deretCara} accessibilityRole="radiogroup" accessibilityLabel="Cara bayar">
      {CARA.map((c) => {
        const aktif = c.nilai === nilai;
        return (
          <Pressable
            key={c.nilai}
            onPress={() => onUbah(c.nilai)}
            accessibilityRole="radio"
            accessibilityState={{ checked: aktif }}
            accessibilityLabel={`${c.judul}, ${c.sub}`}
            style={(s) => [gaya.cara, aktif && gaya.caraAktif, tekan(s)]}
          >
            <View style={[gaya.ikonCara, aktif && gaya.ikonCaraAktif]}>
              <Ionicons name={c.ikon} size={19} color={aktif ? MINT : warna.teksSekunder} accessible={false} />
            </View>
            <View style={gaya.tengah}>
              <Text style={[gaya.judulCara, aktif && { color: warna.putih }]}>{c.judul}</Text>
              <Text style={[gaya.subCara, aktif && { color: warna.teksTerang }]} numberOfLines={1}>{c.sub}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Checkout({ total, laba, jumlahBarang, caraBayar, menyimpan, galat, onSimpan, mengambang, bawah, onLihat }: {
  total: number;
  laba: number;
  jumlahBarang: number;
  caraBayar: CaraBayar;
  menyimpan: boolean;
  galat: string | null;
  onSimpan: () => void;
  mengambang: boolean;
  bawah: number;
  onLihat?: () => void;
}) {
  const kosong = jumlahBarang === 0;
  const kasbon = caraBayar === 'KREDIT';
  return (
    <View style={mengambang ? [gaya.bilah, { paddingBottom: 12 + bawah }] : gaya.checkoutPanel}>
      {galat && (
        <View style={gaya.galatBilah} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={18} color={warna.merahTua} accessible={false} />
          <Text style={gaya.teksGalatBilah}>{galat}</Text>
        </View>
      )}
      <View style={gaya.barisBilah}>
        <Pressable
          onPress={onLihat}
          disabled={!onLihat || kosong}
          accessibilityRole={onLihat && !kosong ? 'button' : undefined}
          accessibilityLabel={kosong ? 'Belum ada produk' : `Total ${rupiah(total)}, ${jumlahBarang} barang, untung ${rupiah(laba)}`}
          accessibilityHint={onLihat && !kosong ? 'Lihat pesanan' : undefined}
          style={({ pressed }) => [gaya.ringkasBilah, pressed && { opacity: 0.7 }]}
        >
          <View style={[gaya.ikonKeranjang, !kosong && gaya.ikonKeranjangIsi]}>
            <Ionicons name="cart-outline" size={21} color={kosong ? warna.teksSamar : warna.putih} accessible={false} />
            {!kosong && (
              <View style={gaya.lencanaKeranjang}>
                <Text style={gaya.teksLencana}>{jumlahBarang > 99 ? '99+' : jumlahBarang}</Text>
              </View>
            )}
          </View>
          <View style={gaya.tengah}>
            <Text style={[gaya.labelBilah, kasbon && { color: warna.ungu }, kosong && { color: warna.teksRedup }]} numberOfLines={1}>{kosong ? 'Belum ada produk' : `${kasbon ? 'Kasbon · u' : 'U'}ntung ${rupiah(laba)}`}</Text>
            <Text style={gaya.totalBilah} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{rupiah(total)}</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={onSimpan}
          disabled={kosong || menyimpan}
          accessibilityRole="button"
          accessibilityState={{ disabled: kosong || menyimpan, busy: menyimpan }}
          accessibilityLabel={kasbon ? 'Simpan kasbon' : 'Simpan penjualan'}
          style={(s) => [gaya.tombolSimpan, kasbon && gaya.tombolSimpanKasbon, kosong && gaya.tombolSimpanMati, !mengambang && gaya.tombolSimpanPanel, tekan(s)]}
        >
          {menyimpan ? (
            <ActivityIndicator color={warna.putih} />
          ) : (
            <>
              <Ionicons name="checkmark" size={20} color={warna.putih} accessible={false} />
              <Text style={gaya.teksSimpan}>Simpan</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function Kosong({ ikon, judul, teks, aksi }: { ikon: NamaIkon; judul: string; teks: string; aksi?: ReactNode }) {
  return (
    <View style={[gaya.kartu, gaya.kosong]}>
      <View style={gaya.ikonKosong}>
        <Ionicons name={ikon} size={26} color={warna.utamaTua} accessible={false} />
      </View>
      <Text style={gaya.judulKosong}>{judul}</Text>
      <Text style={gaya.teksKosong}>{teks}</Text>
      {aksi ? <View style={{ marginTop: 12 }}>{aksi}</View> : null}
    </View>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  dua: { flexDirection: 'row' },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, gap: 20 },
  isiKiri: { width: '100%', maxWidth: 1100, alignSelf: 'center', paddingTop: 20, paddingBottom: 40, gap: 20 },
  panel: { width: LEBAR_PANEL, borderLeftWidth: 1, borderLeftColor: warna.garis, backgroundColor: warna.latarLembut },
  isiPanel: { padding: 20, gap: 20 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },
  isiKartu: { padding: 16 },
  tengah: { flex: 1, minWidth: 0 },

  bagian: { gap: 10 },
  kepalaBagian: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  catatanBagian: { color: warna.teksRedup, fontSize: 13 },

  // kartu nomor
  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 16, gap: 12 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -120, right: -60, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  atasHero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  labelHero: { color: warna.teksTerang, fontSize: 13, fontWeight: '700' },
  pilDeposit: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  pilDepositMenipis: { backgroundColor: 'rgba(253, 230, 138, 0.16)' },
  teksDeposit: { color: MINT, fontSize: 12, fontWeight: '700' },
  bingkaiNomor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 58,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  bingkaiNomorFokus: { borderColor: MINT, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  isianNomor: { flex: 1, minWidth: 0, height: '100%', color: warna.putih, fontSize: 20, fontWeight: '700', letterSpacing: 0.5 },
  hapusNomor: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  barisDeteksi: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 28 },
  pilOperator: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: 'rgba(167, 243, 208, 0.14)' },
  teksOperator: { color: MINT, fontSize: 12, fontWeight: '800' },
  pilSaran: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: MINT },
  teksSaran: { color: warna.navyGelap, fontSize: 12, fontWeight: '800' },
  petunjukHero: { color: warna.teksTerang, fontSize: 12, opacity: 0.85 },

  // cari & kategori
  cari: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: radius.penuh,
    backgroundColor: warna.putih,
    borderWidth: 1,
    borderColor: warna.garis,
    ...bayanganKartu,
  },
  cariFokus: { borderColor: warna.utama, boxShadow: `0 0 0 3px ${warna.utamaMuda}` },
  isianCari: { flex: 1, minWidth: 0, height: '100%', fontSize: 15, color: warna.teks },
  hapusCari: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  deretChip: { gap: 8, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingLeft: 15,
    paddingRight: 8,
    borderRadius: radius.penuh,
    backgroundColor: warna.putih,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  chipAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  chipSaran: { borderColor: warna.hijau, borderStyle: 'dashed' },
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },
  hitungChip: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  hitungChipAktif: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  teksHitung: { color: warna.teksRedup, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  teksHitungAktif: { color: MINT },

  // grid produk
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: JARAK_GRID },
  tile: { backgroundColor: warna.putih, borderRadius: 20, borderWidth: 1, borderColor: warna.garis, padding: 10, gap: 8, ...bayanganKartu },
  tileDipilih: { borderColor: warna.utama, borderWidth: 1.5, backgroundColor: '#fbfbff', boxShadow: '0 6px 18px rgba(54, 75, 220, 0.14)' },
  tileHabis: { opacity: 0.55 },
  badanTile: { gap: 4, borderRadius: 14, padding: 2 },
  badanDitekan: { opacity: 0.6 },
  ikonTile: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  namaTile: { color: warna.teks, fontSize: 14, fontWeight: '700', lineHeight: 19, minHeight: 38 },
  subTile: { color: warna.teksRedup, fontSize: 12 },
  hargaTile: { color: warna.teks, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 },
  tombolTambah: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: radius.penuh,
    backgroundColor: warna.utamaMuda,
  },
  teksTambah: { color: warna.utamaTua, fontSize: 13, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', height: 36, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  stepperPenuh: { justifyContent: 'space-between' },
  tombolStepper: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  angkaStepper: { minWidth: 26, textAlign: 'center', color: warna.teks, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },

  // pesanan
  pesanan: { paddingTop: 4, overflow: 'hidden' },
  barisPesanan: { flexDirection: 'row', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  garisPesanan: { position: 'absolute', top: 0, left: 62, right: 14, height: 1, backgroundColor: warna.garis },
  ikonPesanan: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tengahPesanan: { flex: 1, minWidth: 0, gap: 6 },
  atasPesanan: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  namaPesanan: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 14, fontWeight: '700', lineHeight: 19 },
  totalPesanan: { color: warna.teks, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bawahPesanan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  hargaSatuan: { color: warna.teksRedup, fontSize: 12, fontVariant: ['tabular-nums'] },
  kakiPesanan: { gap: 6, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: warna.latarLembut, borderTopWidth: 1, borderTopColor: warna.garis },
  barisKaki: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  labelKaki: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  nilaiKaki: { color: warna.teks, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  kosongkan: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  teksKosongkan: { color: warna.merahTua, fontSize: 12, fontWeight: '700' },
  untung: { color: warna.hijauTua, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pesananKosong: { alignItems: 'center', paddingVertical: 26, paddingHorizontal: 20 },
  ikonPesananKosong: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 10 },
  judulPesananKosong: { color: warna.teks, fontSize: 15, fontWeight: '800' },
  teksPesananKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  teksPeringatan: { fontSize: 13, color: warna.kuningTua, lineHeight: 19 },
  teksPulih: { color: warna.teksSekunder, fontSize: 13, lineHeight: 19 },

  // pembayaran
  deretCara: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  cara: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 18,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  caraAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  ikonCara: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.putih },
  ikonCaraAktif: { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  judulCara: { color: warna.teks, fontSize: 15, fontWeight: '800' },
  subCara: { color: warna.teksRedup, fontSize: 11 },
  labelIsian: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  wajib: { color: warna.kuningTua, fontWeight: '700', fontSize: 13 },
  opsional: { color: warna.teksSamar, fontWeight: '500', fontSize: 13 },
  barisPilih: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    borderRadius: 16,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  isiBarisPilih: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  bingkaiGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  avatarUmum: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  namaPilih: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  subPilih: { color: warna.teksRedup, fontSize: 12, marginTop: 1 },
  tombolHapus: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: warna.putih },
  tautanBaru: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', marginTop: 9, marginBottom: 18 },
  teksTautan: { color: warna.utamaTua, fontSize: 13, fontWeight: '700' },
  tanggalMundur: { borderColor: '#fcd34d', backgroundColor: warna.kuningMuda },
  pilMundur: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.penuh, backgroundColor: '#fde68a' },
  teksMundur: { color: warna.kuningTua, fontSize: 11, fontWeight: '800' },
  isianCatatan: { marginTop: 18, marginBottom: 0 },

  // checkout
  bilah: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: warna.putih,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    boxShadow: '0 -6px 24px rgba(16, 24, 49, 0.10)',
  },
  checkoutPanel: { gap: 10, padding: 16, backgroundColor: warna.putih, borderTopWidth: 1, borderTopColor: warna.garis },
  galatBilah: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: warna.merahMuda },
  teksGalatBilah: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  barisBilah: { width: '100%', maxWidth: 720, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12 },
  ringkasBilah: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ikonKeranjang: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  ikonKeranjangIsi: { backgroundColor: warna.navyGelap },
  lencanaKeranjang: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MINT,
    borderWidth: 2,
    borderColor: warna.putih,
  },
  teksLencana: { color: warna.navyGelap, fontSize: 10, fontWeight: '800' },
  labelBilah: { color: warna.hijauTua, fontSize: 12, fontWeight: '700' },
  totalBilah: { color: warna.teks, fontSize: 22, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  tombolSimpan: {
    height: 54,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 18,
    backgroundColor: warna.hijauTua,
    boxShadow: '0 6px 14px rgba(4, 120, 87, 0.25)',
  },
  tombolSimpanKasbon: { backgroundColor: warna.ungu, boxShadow: '0 6px 14px rgba(109, 40, 217, 0.25)' },
  tombolSimpanMati: { backgroundColor: warna.garisInput, boxShadow: 'none' },
  tombolSimpanPanel: { paddingHorizontal: 18 },
  teksSimpan: { color: warna.putih, fontSize: 16, fontWeight: '800' },

  // kosong & kerangka
  kosong: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20 },
  ikonKosong: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 300 },
  kerangkaIkon: { width: 38, height: 38, borderRadius: 13 },
  kerangkaNama: { width: '80%', height: 14, marginTop: 4 },
  kerangkaHarga: { width: '50%', height: 16 },
  kerangkaTombol: { height: 36, borderRadius: radius.penuh },
});
