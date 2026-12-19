import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tekan } from '@/components/Daftar';
import { LambangSIA } from '@/components/Merek';
import { StrukContoh } from '@/components/StrukContoh';
import type { NamaIkon } from '@/components/ui';
import { nada, radius, warna, type Nada } from '@/lib/theme';

type Halaman = { judul: string; isi: string; gambar: ReactNode };

/** pendek: layar rendah, gambar dibuat lebih ringkas agar tidak terpotong. */
function daftarHalaman(nama: string, manajer: boolean, pendek: boolean): Halaman[] {
  const halaman: Halaman[] = [
    {
      judul: `Selamat datang, ${nama}!`,
      isi: 'Buku Konter mencatat jualan konter dan langsung menyusun pembukuannya. Kenalan sebentar dengan fiturnya, sekitar satu menit.',
      gambar: <GambarSambutan />,
    },
    {
      judul: 'Jual cukup beberapa ketukan',
      isi: 'Tekan Jual, pilih produk, lalu pilih Tunai atau Kasbon. Setelah disimpan, struknya bisa dikirim ke pembeli lewat WhatsApp.',
      gambar: <GambarJual />,
    },
    {
      judul: 'Stok dan saldo terpantau',
      isi: manajer
        ? 'Stok barang berkurang setiap terjual. Barang rusak atau hilang? Samakan jumlahnya lewat Koreksi stok. Pulsa dan token memotong saldo deposit, jadi isi saldonya sebelum habis.'
        : 'Stok barang berkurang setiap terjual, dan Anda bisa menambahnya saat barang datang. Saldo deposit dan koreksi stok diurus manajer.',
      gambar: <GambarStok />,
    },
    {
      judul: 'Kasbon tidak terlupa',
      isi: 'Pembeli yang bayar nanti dicatat sebagai kasbon atas namanya. Catat cicilannya saat dia membayar, atau kirim pengingat lewat WhatsApp.',
      gambar: <GambarKasbon />,
    },
    {
      judul: 'Uang keluar ikut dicatat',
      isi: 'Bayar listrik, sewa, atau beli kantong plastik? Catat lewat Pengeluaran di menu cepat. Pilih jenisnya dan dari mana uangnya: kas toko, utang, atau uang pribadi. Laba bersih langsung ikut terpotong.',
      gambar: <GambarPengeluaran ringkas={pendek} />,
    },
    {
      judul: 'Pembukuan tersusun sendiri',
      isi: 'Setiap penjualan dan pengeluaran langsung masuk pembukuan. Di Lainnya, bagian Pembukuan, ada laporan laba rugi dan neraca, jurnal umum, buku besar, neraca saldo, dan tutup buku tiap akhir bulan.',
      gambar: <GambarPembukuan />,
    },
  ];
  if (manajer) {
    halaman.push({
      judul: 'Staf daftar sendiri',
      isi: 'Pegawai mendaftar dari halaman Masuk di HP-nya, lalu Anda setujui di Lainnya, menu Staf. Staf bisa mencatat penjualan, kasbon, stok, dan pengeluaran. Harga produk dan isi deposit tetap di tangan Anda.',
      gambar: <GambarStaf ringkas={pendek} />,
    });
  }
  return halaman;
}

/**
 * Layar perkenalan fitur, digeser seperti halaman buku. Halaman terakhir
 * menawarkan tur yang menunjukkan tombol aslinya.
 */
export function KenalanFitur({ nama, manajer, onTur, onSelesai }: {
  nama: string;
  manajer: boolean;
  onTur: () => void;
  onSelesai: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const lebar = width >= 640;
  // HP sempit (sekitar 320): ikon tombol disembunyikan agar teksnya muat utuh.
  const sempit = width < 360;
  const halaman = daftarHalaman(nama, manajer, height < 700);
  const [lebarHalaman, setLebarHalaman] = useState(0);
  const [ke, setKe] = useState(0);
  const gulir = useRef<ScrollViewInstance>(null);
  // Halaman tujuan saat digeser lewat tombol; posisi di tengah jalan tidak dihitung sebagai halaman.
  const menuju = useRef<number | null>(null);
  const terakhir = ke === halaman.length - 1;

  useEffect(() => {
    const h = halaman[ke];
    if (h) AccessibilityInfo.announceForAccessibility(`${ke + 1} dari ${halaman.length}. ${h.judul}. ${h.isi}`);
    // Pengumuman cukup saat halaman berganti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ke]);

  const buka = (i: number) => {
    const tujuan = Math.max(0, Math.min(halaman.length - 1, i));
    setKe(tujuan);
    menuju.current = tujuan;
    gulir.current?.scrollTo({ x: tujuan * lebarHalaman, animated: true });
  };

  const saatGulir = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!lebarHalaman) return;
    const x = e.nativeEvent.contentOffset.x;
    if (menuju.current !== null) {
      if (Math.abs(x - menuju.current * lebarHalaman) > 2) return;
      menuju.current = null;
    }
    const i = Math.round(x / lebarHalaman);
    if (i !== ke && i >= 0 && i < halaman.length) setKe(i);
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onSelesai}>
      <View style={[gaya.latar, lebar && gaya.latarLebar]}>
        <View
          role="dialog"
          aria-modal
          accessibilityViewIsModal
          accessibilityLabel="Kenalan dengan Buku Konter"
          style={[
            gaya.wadah,
            lebar
              ? [gaya.wadahLebar, { height: Math.min(720, height - 48) }]
              : [gaya.wadahPenuh, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 14 }],
          ]}
        >
          <View style={gaya.atas}>
            <Text style={gaya.hitungan}>{ke + 1} dari {halaman.length}</Text>
            {!terakhir && (
              <Pressable onPress={onSelesai} accessibilityRole="button" accessibilityLabel="Lewati panduan" hitSlop={8} style={(s) => [gaya.lewati, tekan(s)]}>
                <Text style={gaya.teksLewati}>Lewati</Text>
              </Pressable>
            )}
          </View>

          <ScrollView
            ref={gulir}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={saatGulir}
            scrollEventThrottle={32}
            style={gaya.pager}
            onLayout={(e) => setLebarHalaman(e.nativeEvent.layout.width)}
          >
            {lebarHalaman > 0 && halaman.map((h, i) => (
              <View key={i} style={[gaya.halaman, { width: lebarHalaman }]} importantForAccessibility={i === ke ? 'auto' : 'no-hide-descendants'}>
                <View style={gaya.panel} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
                  <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
                    <View style={[gaya.lingkaran, gaya.lingkaranBesar]} />
                    <View style={[gaya.lingkaran, gaya.lingkaranKecil]} />
                  </View>
                  {h.gambar}
                </View>
                <Text accessibilityRole="header" style={gaya.judul}>{h.judul}</Text>
                <Text style={gaya.isi}>{h.isi}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={gaya.bawah}>
            <View style={gaya.titikTitik} accessible={false}>
              {halaman.map((_, i) => (
                <Pressable
                  key={i}
                  onPress={() => buka(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`Halaman ${i + 1}`}
                  hitSlop={6}
                  style={[gaya.titik, i === ke && gaya.titikAktif]}
                />
              ))}
            </View>
            {terakhir ? (
              <View style={gaya.barisTombol}>
                <Pressable onPress={onSelesai} accessibilityRole="button" style={(s) => [gaya.tombolKedua, sempit && gaya.tombolRapat, tekan(s)]}>
                  <Text style={gaya.teksKedua}>Nanti saja</Text>
                </Pressable>
                <Pressable onPress={onTur} accessibilityRole="button" style={(s) => [gaya.tombolUtama, gaya.tombolLebar, sempit && gaya.tombolRapat, tekan(s)]}>
                  {!sempit && <Ionicons name="hand-left-outline" size={19} color={warna.putih} accessible={false} />}
                  <Text style={gaya.teksUtama} numberOfLines={1}>Lihat tombolnya</Text>
                </Pressable>
              </View>
            ) : (
              <View style={gaya.barisTombol}>
                {ke > 0 && (
                  <Pressable onPress={() => buka(ke - 1)} accessibilityRole="button" accessibilityLabel="Sebelumnya" style={(s) => [gaya.tombolKedua, gaya.tombolKembali, tekan(s)]}>
                    <Ionicons name="arrow-back" size={20} color={warna.teksSekunder} accessible={false} />
                  </Pressable>
                )}
                <Pressable onPress={() => buka(ke + 1)} accessibilityRole="button" style={(s) => [gaya.tombolUtama, gaya.tombolLebar, tekan(s)]}>
                  <Text style={gaya.teksUtama}>{ke === 0 ? 'Mulai kenalan' : 'Lanjut'}</Text>
                  <Ionicons name="arrow-forward" size={19} color={warna.putih} accessible={false} />
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ------------------------------------------------------------------ gambar
// Semua gambar disusun dari unsur aplikasi yang asli; angkanya hanya contoh.

const MINT = '#a7f3d0';

function GambarSambutan() {
  return (
    <View style={gaya.sambutan}>
      <View style={gaya.lencanaLogo}>
        <LambangSIA ukuran={84} />
      </View>
      <View style={gaya.strukMiring}>
        <View style={gaya.celahStruk} />
        <StrukContoh />
      </View>
    </View>
  );
}

function GambarJual() {
  return (
    <View style={gaya.tumpukGambar}>
      <View style={[gaya.kartuMini, { gap: 8 }]}>
        <BarisProduk ikon="phone-portrait-outline" warnaIkon={warna.biruTua} latarIkon={warna.biruMuda} nama="Pulsa 50rb" harga="Rp51.500" />
        <BarisProduk ikon="cube-outline" warnaIkon={warna.kuningTua} latarIkon={warna.kuningMuda} nama="Kartu perdana" harga="Rp15.000" />
        <View style={gaya.segmen}>
          <View style={[gaya.pilihan, gaya.pilihanAktif]}>
            <Ionicons name="cash-outline" size={13} color={warna.utamaTua} />
            <Text style={[gaya.teksPilihan, { color: warna.utamaTua }]}>Tunai</Text>
          </View>
          <View style={gaya.pilihan}>
            <Ionicons name="time-outline" size={13} color={warna.teksRedup} />
            <Text style={gaya.teksPilihan}>Kasbon</Text>
          </View>
        </View>
      </View>
      <View style={gaya.bilahMini}>
        <View style={gaya.ikonBilah}>
          {(['home-outline', 'receipt-outline', 'cube-outline', 'wallet-outline'] as const).map((ikon) => (
            <Ionicons key={ikon} name={ikon} size={17} color={warna.teksRedup} />
          ))}
        </View>
        <View>
          <Denyut />
          <View style={gaya.jualMini}>
            <Ionicons name="add" size={18} color={warna.putih} />
            <Text style={gaya.teksJualMini}>Jual</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function GambarStok() {
  return (
    <View style={gaya.tumpukGambar}>
      <View style={[gaya.ubin, { backgroundColor: warna.utama }]}>
        <View style={gaya.hiasanUbin} />
        <View style={gaya.ikonUbin}>
          <Ionicons name="phone-portrait-outline" size={16} color={warna.putih} />
        </View>
        <Text style={gaya.labelUbin}>Saldo deposit</Text>
        <Text style={gaya.nilaiUbin}>Rp850.000</Text>
      </View>
      <View style={[gaya.kartuMini, { gap: 10 }]}>
        <BarisStok nama="Kartu perdana XL" lencana="Sisa 12 pcs" skema="kuning" />
        <View style={gaya.garisMini} />
        <BarisStok nama="Voucher data 10GB" lencana="Habis" skema="merah" />
      </View>
    </View>
  );
}

function GambarKasbon() {
  return (
    <View style={gaya.tumpukGambar}>
      <View style={[gaya.ubin, { backgroundColor: warna.ungu }]}>
        <View style={gaya.hiasanUbin} />
        <View style={gaya.ikonUbin}>
          <Ionicons name="wallet-outline" size={16} color={warna.putih} />
        </View>
        <Text style={gaya.labelUbin}>Kasbon pelanggan</Text>
        <Text style={gaya.nilaiUbin}>Rp75.000</Text>
      </View>
      <View style={[gaya.kartuMini, { gap: 10 }]}>
        <BarisKasbon inisial="S" nama="Bu Sari" nilai="Rp50.000" />
        <View style={gaya.garisMini} />
        <BarisKasbon inisial="A" nama="Andi" nilai="Rp25.000" />
      </View>
    </View>
  );
}

/** Jenis pengeluaran dan warnanya sama dengan layar Catat pengeluaran. */
const JENIS_PENGELUARAN: { nama: string; ikon: NamaIkon; skema: Nada }[] = [
  { nama: 'Listrik', ikon: 'flash-outline', skema: 'kuning' },
  { nama: 'Sewa', ikon: 'home-outline', skema: 'biru' },
  { nama: 'Gaji', ikon: 'people-outline', skema: 'ungu' },
];

function GambarPengeluaran({ ringkas }: { ringkas: boolean }) {
  return (
    <View style={gaya.tumpukGambar}>
      <View style={[gaya.kartuMini, { gap: 10 }]}>
        <View>
          <Text style={gaya.labelMini}>Keluar berapa?</Text>
          <Text style={gaya.nominalMini}>Rp150.000</Text>
        </View>
        <View style={gaya.barisJenis}>
          {JENIS_PENGELUARAN.map((j, i) => (
            <View key={j.nama} style={[gaya.jenis, i === 0 && gaya.jenisAktif]}>
              <View style={[gaya.ikonMini, { backgroundColor: nada[j.skema].latar }]}>
                <Ionicons name={j.ikon} size={15} color={nada[j.skema].teks} />
              </View>
              <Text style={[gaya.teksJenis, i === 0 && { color: warna.utamaTua }]} numberOfLines={1}>{j.nama}</Text>
              {i === 0 && (
                <View style={gaya.centang}>
                  <Ionicons name="checkmark" size={10} color={warna.putih} />
                </View>
              )}
            </View>
          ))}
        </View>
        <View style={gaya.barisSumber}>
          <Text style={gaya.labelMini}>Dibayar dari</Text>
          <View style={gaya.pilSumber}>
            <Ionicons name="cash-outline" size={13} color={warna.utamaTua} />
            <Text style={gaya.teksSumber}>Kas toko</Text>
          </View>
        </View>
      </View>
      {!ringkas && (
        <View style={[gaya.kartuMini, gaya.barisMini]}>
          <View style={[gaya.ikonMini, { backgroundColor: warna.merahMuda }]}>
            <Ionicons name="arrow-up" size={15} color={warna.merahTua} />
          </View>
          <Text style={gaya.namaMini} numberOfLines={1}>Pengeluaran</Text>
          <Text style={[gaya.hargaMini, { color: warna.merahTua }]}>Rp150.000</Text>
        </View>
      )}
    </View>
  );
}

/** Menu bagian Pembukuan di Lainnya, dengan ikon dan warna yang sama. */
const MENU_PEMBUKUAN: { nama: string; ikon: NamaIkon; skema: Nada }[] = [
  { nama: 'Laporan', ikon: 'bar-chart-outline', skema: 'hijau' },
  { nama: 'Jurnal umum', ikon: 'book-outline', skema: 'ungu' },
  { nama: 'Buku besar', ikon: 'library-outline', skema: 'biru' },
  { nama: 'Neraca saldo', ikon: 'scale-outline', skema: 'hijau' },
  { nama: 'Data akun', ikon: 'list-outline', skema: 'biru' },
  { nama: 'Tutup buku', ikon: 'calendar-outline', skema: 'kuning' },
];

function GambarPembukuan() {
  return (
    <View style={[gaya.kartuMini, gaya.kartuBuku]}>
      <Text style={gaya.labelMini}>Laba bersih bulan ini</Text>
      <Text style={gaya.nilaiLaba}>Rp2.450.000</Text>
      <View style={gaya.kisiBuku}>
        {MENU_PEMBUKUAN.map((m) => (
          <View key={m.nama} style={gaya.selBuku}>
            <View style={[gaya.ikonBuku, { backgroundColor: nada[m.skema].latar }]}>
              <Ionicons name={m.ikon} size={17} color={nada[m.skema].teks} />
            </View>
            <Text style={gaya.teksBuku} numberOfLines={2}>{m.nama}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function GambarStaf({ ringkas }: { ringkas: boolean }) {
  return (
    <View style={gaya.tumpukGambar}>
      <View style={[gaya.kartuMini, { gap: 12 }]}>
        <View style={gaya.kepalaStaf}>
          <Text style={gaya.judulStaf}>Menunggu persetujuan</Text>
          <View style={[gaya.lencana, { backgroundColor: warna.kuningMuda }]}>
            <Text style={[gaya.teksLencana, { color: warna.kuningTua }]}>1</Text>
          </View>
        </View>
        <View style={gaya.barisMini}>
          <View style={[gaya.ikonMini, gaya.avatarStaf]}>
            <Text style={gaya.inisialStaf}>A</Text>
          </View>
          <View style={gaya.tengahMini}>
            <Text style={gaya.namaMini} numberOfLines={1}>andi</Text>
            <Text style={gaya.labelMini}>Baru mendaftar</Text>
          </View>
        </View>
        <View style={gaya.barisTombolStaf}>
          <View style={[gaya.tombolStaf, { backgroundColor: warna.latar }]}>
            <Text style={[gaya.teksTombolStaf, { color: warna.teksSekunder }]}>Tolak</Text>
          </View>
          <View style={[gaya.tombolStaf, { backgroundColor: warna.utama }]}>
            <Ionicons name="checkmark" size={14} color={warna.putih} />
            <Text style={[gaya.teksTombolStaf, { color: warna.putih }]}>Setujui</Text>
          </View>
        </View>
      </View>
      {!ringkas && (
        <View style={[gaya.kartuMini, gaya.barisMini]}>
          <View style={[gaya.ikonMini, { backgroundColor: warna.hijauMuda }]}>
            <Ionicons name="person-outline" size={15} color={warna.hijauTua} />
          </View>
          <Text style={gaya.namaMini} numberOfLines={1}>Bisa masuk</Text>
          <Text style={[gaya.hargaMini, { color: warna.hijauTua }]}>2 staf</Text>
        </View>
      )}
    </View>
  );
}

function BarisProduk({ ikon, warnaIkon, latarIkon, nama, harga }: { ikon: NamaIkon; warnaIkon: string; latarIkon: string; nama: string; harga: string }) {
  return (
    <View style={gaya.barisMini}>
      <View style={[gaya.ikonMini, { backgroundColor: latarIkon }]}>
        <Ionicons name={ikon} size={15} color={warnaIkon} />
      </View>
      <Text style={gaya.namaMini} numberOfLines={1}>{nama}</Text>
      <Text style={gaya.hargaMini}>{harga}</Text>
    </View>
  );
}

function BarisStok({ nama, lencana, skema }: { nama: string; lencana: string; skema: 'kuning' | 'merah' }) {
  const kuning = skema === 'kuning';
  return (
    <View style={gaya.barisMini}>
      <View style={[gaya.ikonMini, { backgroundColor: warna.kuningMuda }]}>
        <Ionicons name="cube-outline" size={15} color={warna.kuningTua} />
      </View>
      <Text style={gaya.namaMini} numberOfLines={1}>{nama}</Text>
      <View style={[gaya.lencana, { backgroundColor: kuning ? warna.kuningMuda : warna.merahMuda }]}>
        <Text style={[gaya.teksLencana, { color: kuning ? warna.kuningTua : warna.merahTua }]}>{lencana}</Text>
      </View>
    </View>
  );
}

function BarisKasbon({ inisial, nama, nilai }: { inisial: string; nama: string; nilai: string }) {
  return (
    <View style={gaya.barisMini}>
      <View style={[gaya.ikonMini, gaya.avatar]}>
        <Text style={gaya.inisial}>{inisial}</Text>
      </View>
      <View style={gaya.tengahMini}>
        <Text style={gaya.namaMini} numberOfLines={1}>{nama}</Text>
        <Text style={gaya.hargaKasbon}>{nilai}</Text>
      </View>
      <View style={gaya.tagih}>
        <Ionicons name="logo-whatsapp" size={13} color={warna.hijauTua} />
        <Text style={gaya.teksTagih}>Tagih</Text>
      </View>
    </View>
  );
}

/** Lingkaran yang berdenyut di belakang tombol Jual, seperti ajakan menekan. */
function Denyut() {
  const nilai = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const putaran = Animated.loop(
      Animated.timing(nilai, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
    );
    putaran.start();
    return () => putaran.stop();
  }, [nilai]);
  return (
    <Animated.View
      style={[
        gaya.denyut,
        {
          opacity: nilai.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
          transform: [{ scale: nilai.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
        },
      ]}
    />
  );
}

const gaya = StyleSheet.create({
  latar: { flex: 1, backgroundColor: warna.putih },
  latarLebar: { alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(10, 15, 35, 0.6)' },
  wadah: { width: '100%', backgroundColor: warna.putih },
  wadahPenuh: { flex: 1 },
  wadahLebar: { maxWidth: 460, borderRadius: 28, overflow: 'hidden', paddingTop: 14, paddingBottom: 20 },

  atas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 22 },
  hitungan: { color: warna.teksRedup, fontSize: 13, fontWeight: '700' },
  lewati: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.penuh, backgroundColor: warna.latar },
  teksLewati: { color: warna.teksSekunder, fontSize: 14, fontWeight: '700' },

  pager: { flex: 1 },
  halaman: { flex: 1, paddingHorizontal: 22, paddingTop: 8, gap: 10 },
  panel: {
    flexShrink: 1,
    height: 300,
    minHeight: 190,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 28,
    backgroundColor: warna.navyGelap,
  },
  wadahHiasan: { overflow: 'hidden', borderRadius: 28 },
  lingkaran: { position: 'absolute', borderRadius: 999 },
  lingkaranBesar: { width: 260, height: 260, top: -110, right: -80, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  lingkaranKecil: { width: 180, height: 180, bottom: -90, left: -60, backgroundColor: 'rgba(167, 243, 208, 0.08)' },
  judul: { color: warna.teks, fontSize: 25, fontWeight: '800', letterSpacing: -0.7, lineHeight: 31 },
  isi: { color: warna.teksRedup, fontSize: 16, lineHeight: 24 },

  bawah: { gap: 18, paddingHorizontal: 22, paddingTop: 14 },
  titikTitik: { flexDirection: 'row', justifyContent: 'center', gap: 7 },
  titik: { width: 8, height: 8, borderRadius: 4, backgroundColor: warna.garisInput },
  titikAktif: { width: 22, backgroundColor: warna.utama },
  barisTombol: { flexDirection: 'row', gap: 10 },
  tombolRapat: { paddingHorizontal: 14 },
  tombolUtama: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54, paddingHorizontal: 18, borderRadius: 18, backgroundColor: warna.utama, boxShadow: '0 8px 18px rgba(54, 75, 220, 0.26)' },
  tombolLebar: { flex: 1 },
  teksUtama: { flexShrink: 1, color: warna.putih, fontSize: 16, fontWeight: '800' },
  tombolKedua: { minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, borderRadius: 18, backgroundColor: warna.latar },
  tombolKembali: { width: 54, paddingHorizontal: 0 },
  teksKedua: { color: warna.teksSekunder, fontSize: 15, fontWeight: '700' },

  // gambar
  sambutan: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  lencanaLogo: { padding: 10, borderRadius: 30, backgroundColor: 'rgba(255, 255, 255, 0.08)', transform: [{ rotate: '-6deg' }] },
  strukMiring: { alignItems: 'center', marginTop: -40, transform: [{ rotate: '4deg' }] },
  celahStruk: { width: 130, height: 6, marginBottom: -3, borderRadius: 3, backgroundColor: '#060a18' },

  tumpukGambar: { width: '100%', maxWidth: 290, paddingHorizontal: 18, gap: 10 },
  kartuMini: { padding: 12, borderRadius: 18, backgroundColor: warna.putih },
  barisMini: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ikonMini: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tengahMini: { flex: 1, minWidth: 0 },
  namaMini: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 13, fontWeight: '700' },
  hargaMini: { color: warna.teks, fontSize: 13, fontWeight: '800' },
  garisMini: { height: 1, backgroundColor: warna.garis },
  segmen: { flexDirection: 'row', gap: 4, padding: 3, marginTop: 2, borderRadius: 12, backgroundColor: warna.latar },
  pilihan: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 30, borderRadius: 9 },
  pilihanAktif: { backgroundColor: warna.putih, boxShadow: '0 1px 3px rgba(20, 30, 59, 0.14)' },
  teksPilihan: { color: warna.teksRedup, fontSize: 12, fontWeight: '700' },
  bilahMini: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ikonBilah: { flex: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', height: 46, borderRadius: 16, backgroundColor: warna.putih },
  jualMini: { width: 56, height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: warna.utama },
  teksJualMini: { color: warna.putih, fontSize: 11, fontWeight: '800', marginTop: -2 },
  denyut: { position: 'absolute', top: 0, left: 0, width: 56, height: 50, borderRadius: 17, backgroundColor: MINT },

  ubin: { minHeight: 98, padding: 12, borderRadius: 18, overflow: 'hidden', gap: 2 },
  hiasanUbin: { position: 'absolute', width: 110, height: 110, borderRadius: 55, top: -44, right: -30, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  ikonUbin: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.18)', marginBottom: 6 },
  labelUbin: { color: 'rgba(255, 255, 255, 0.86)', fontSize: 12, fontWeight: '600' },
  nilaiUbin: { color: warna.putih, fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  lencana: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.penuh },
  teksLencana: { fontSize: 11, fontWeight: '800' },
  avatar: { backgroundColor: warna.unguMuda },
  inisial: { color: warna.ungu, fontSize: 13, fontWeight: '800' },
  hargaKasbon: { color: warna.ungu, fontSize: 12, fontWeight: '800', marginTop: 1 },
  tagih: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: warna.hijauMuda },
  teksTagih: { color: warna.hijauTua, fontSize: 11, fontWeight: '800' },

  labelMini: { color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
  nominalMini: { color: warna.teks, fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  barisJenis: { flexDirection: 'row', gap: 6 },
  jenis: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5, borderColor: warna.garis },
  jenisAktif: { borderColor: warna.utama, backgroundColor: warna.utamaMuda },
  teksJenis: { color: warna.teksSekunder, fontSize: 11, fontWeight: '700' },
  centang: { position: 'absolute', top: 4, right: 4, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utama },
  barisSumber: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pilSumber: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksSumber: { color: warna.utamaTua, fontSize: 12, fontWeight: '800' },

  kartuBuku: { width: '88%', maxWidth: 280, padding: 14 },
  nilaiLaba: { color: warna.hijauTua, fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  kisiBuku: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, rowGap: 10 },
  selBuku: { width: '33.33%', alignItems: 'center', gap: 5, paddingHorizontal: 2 },
  ikonBuku: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  teksBuku: { color: warna.teks, fontSize: 11, fontWeight: '700', textAlign: 'center', lineHeight: 14 },

  kepalaStaf: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  judulStaf: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 13, fontWeight: '800' },
  avatarStaf: { backgroundColor: warna.kuningMuda },
  inisialStaf: { color: warna.kuningTua, fontSize: 13, fontWeight: '800' },
  barisTombolStaf: { flexDirection: 'row', gap: 8 },
  tombolStaf: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 34, borderRadius: 11 },
  teksTombolStaf: { fontSize: 12, fontWeight: '800' },
});
