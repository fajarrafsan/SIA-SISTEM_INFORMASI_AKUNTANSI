import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { tekan } from '@/components/Daftar';
import type { NamaIkon } from '@/components/ui';
import type { Terukur } from '@/lib/panduan';
import { warna } from '@/lib/theme';

type Langkah = { kunci: string; ikon: NamaIkon; judul: string; isi: string };
type Kotak = { x: number; y: number; lebar: number; tinggi: number };

const MINT = '#a7f3d0';
const TIRAI = 'rgba(8, 12, 30, 0.74)';
const JARAK = 7;
const SUDUT = 22;
/** Cukup tebal untuk menutup layar terlebar dari tombol mana pun. */
const TEBAL = 3000;
const LEBAR_KARTU = 360;
const asli = Platform.OS !== 'web';

function daftarLangkah(manajer: boolean): Langkah[] {
  return [
    {
      kunci: 'jual',
      ikon: 'add-circle-outline',
      judul: 'Tombol Jual',
      isi: 'Setiap ada pembeli, mulai dari sini. Pilih produk, pilih Tunai atau Kasbon, lalu simpan.',
    },
    {
      kunci: 'tab-index',
      ikon: 'home-outline',
      judul: 'Hari ini',
      isi: 'Ringkasan uang masuk, laba, pengeluaran, dan saldo deposit hari ini. Angkanya terhitung sendiri dari setiap penjualan.',
    },
    {
      kunci: 'tab-transaksi',
      ikon: 'receipt-outline',
      judul: 'Transaksi',
      isi: manajer
        ? 'Riwayat semua penjualan. Buka salah satunya untuk mengirim struk lewat WhatsApp atau membatalkan penjualan yang salah.'
        : 'Riwayat penjualan. Buka salah satunya untuk mengirim struk lewat WhatsApp, atau membatalkan penjualan Anda hari ini yang salah.',
    },
    {
      kunci: 'tab-produk',
      ikon: 'cube-outline',
      judul: 'Produk',
      isi: manajer
        ? 'Tambah produk, atur harga modal dan harga jual, tambah stok barang, dan isi saldo deposit.'
        : 'Daftar harga dan stok. Saat barang datang, tambah stoknya dari sini.',
    },
    {
      kunci: 'tab-kasbon',
      ikon: 'wallet-outline',
      judul: 'Kasbon',
      isi: 'Pelanggan yang belum lunas. Catat cicilannya, atau kirim pengingat lewat WhatsApp.',
    },
    {
      kunci: 'lainnya',
      ikon: 'grid-outline',
      judul: 'Lainnya',
      isi: `Laporan keuangan, pengeluaran, pelanggan, nama toko di struk${manajer ? ', dan izin staf' : ''}. Panduan ini juga bisa dibuka lagi dari sini.`,
    },
  ];
}

/**
 * Tur yang menggelapkan layar kecuali tombol yang sedang dijelaskan. Tombol
 * yang tidak ada di tampilan ini (misalnya di layar lebar) dijelaskan dengan
 * kartu di tengah layar.
 */
export function TurSorot({ manajer, titik, onSelesai }: {
  manajer: boolean;
  titik: Map<string, Terukur>;
  onSelesai: () => void;
}) {
  const langkah = useMemo(() => daftarLangkah(manajer), [manajer]);
  const [ke, setKe] = useState(0);
  const [kotak, setKotak] = useState<Kotak | null>(null);
  const [ukuran, setUkuran] = useState({ lebar: 0, tinggi: 0 });
  const [tinggiKartu, setTinggiKartu] = useState(0);
  const akar = useRef<ComponentRef<typeof View>>(null);
  const muncul = useRef(new Animated.Value(0)).current;
  const denyut = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const sekarang = langkah[ke];
  const terakhir = ke === langkah.length - 1;

  const ukurTarget = useCallback(() => {
    const target = sekarang ? titik.get(sekarang.kunci) : undefined;
    const dasar = akar.current;
    if (!dasar) return;
    dasar.measureInWindow((ax, ay, lebar, tinggi) => {
      setUkuran({ lebar, tinggi });
      if (!target) {
        setKotak(null);
        return;
      }
      target.measureInWindow((x, y, w, h) => {
        // Tombol yang belum tergambar atau berada di luar layar tidak bisa disorot.
        const terlihat = w > 0 && h > 0 && y - ay < tinggi && y - ay + h > 0;
        setKotak(terlihat ? { x: x - ax, y: y - ay, lebar: w, tinggi: h } : null);
      });
    });
  }, [sekarang, titik]);

  useEffect(() => {
    muncul.setValue(0);
    ukurTarget();
    // Ukur sekali lagi setelah tata letak selesai bergeser.
    const ulang = setTimeout(ukurTarget, 250);
    Animated.timing(muncul, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: asli }).start();
    if (sekarang) AccessibilityInfo.announceForAccessibility(`${sekarang.judul}. ${sekarang.isi}`);
    return () => clearTimeout(ulang);
  }, [ke, width, height, ukurTarget, muncul, sekarang]);

  useEffect(() => {
    const putaran = Animated.loop(
      Animated.timing(denyut, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: asli }),
    );
    putaran.start();
    return () => putaran.stop();
  }, [denyut]);

  useEffect(() => {
    const langganan = BackHandler.addEventListener('hardwareBackPress', () => {
      onSelesai();
      return true;
    });
    return () => langganan.remove();
  }, [onSelesai]);

  const lanjut = () => (terakhir ? onSelesai() : setKe(ke + 1));
  if (!sekarang) return null;

  const lebarKartu = Math.min(LEBAR_KARTU, Math.max(0, ukuran.lebar - 32));
  const lubang = kotak && {
    x: kotak.x - JARAK,
    y: kotak.y - JARAK,
    lebar: kotak.lebar + JARAK * 2,
    tinggi: kotak.tinggi + JARAK * 2,
  };
  const diBawah = lubang ? lubang.y + lubang.tinggi / 2 > ukuran.tinggi / 2 : false;
  const kiriKartu = lubang
    ? Math.max(16, Math.min(ukuran.lebar - lebarKartu - 16, lubang.x + lubang.lebar / 2 - lebarKartu / 2))
    : (ukuran.lebar - lebarKartu) / 2;
  const atasKartu = !lubang
    ? (ukuran.tinggi - tinggiKartu) / 2
    : diBawah
      ? lubang.y - tinggiKartu - 14
      : lubang.y + lubang.tinggi + 14;
  const panah = lubang ? Math.max(22, Math.min(lebarKartu - 38, lubang.x + lubang.lebar / 2 - kiriKartu - 8)) : 0;
  const geser = muncul.interpolate({ inputRange: [0, 1], outputRange: [diBawah ? 10 : -10, 0] });

  return (
    <View ref={akar} collapsable={false} style={StyleSheet.absoluteFill} role="dialog" aria-modal accessibilityViewIsModal>
      {lubang ? (
        <>
          {/* Bingkai yang sangat tebal: bagian dalamnya menjadi lubang bersudut bulat. */}
          <View style={[StyleSheet.absoluteFill, gaya.wadahTirai]}>
            <View
              style={{
                position: 'absolute',
                left: lubang.x - TEBAL,
                top: lubang.y - TEBAL,
                width: lubang.lebar + TEBAL * 2,
                height: lubang.tinggi + TEBAL * 2,
                borderWidth: TEBAL,
                borderRadius: TEBAL + SUDUT,
                borderColor: TIRAI,
              }}
            />
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              gaya.cincin,
              { left: lubang.x, top: lubang.y, width: lubang.lebar, height: lubang.tinggi },
              {
                opacity: denyut.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
                transform: [{ scale: denyut.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }],
              },
            ]}
          />
          <View pointerEvents="none" style={[gaya.bingkai, { left: lubang.x, top: lubang.y, width: lubang.lebar, height: lubang.tinggi }]} />
          {/* Ketukan pada tombol yang disorot ikut melanjutkan tur, bukan membuka tombolnya. */}
          <Pressable
            onPress={lanjut}
            accessible={false}
            style={{ position: 'absolute', left: lubang.x, top: lubang.y, width: lubang.lebar, height: lubang.tinggi }}
          />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, gaya.tirai]} />
      )}

      <Animated.View
        onLayout={(e) => setTinggiKartu(e.nativeEvent.layout.height)}
        style={[
          gaya.kartu,
          { width: lebarKartu, left: kiriKartu, top: Math.max(12, atasKartu) },
          { opacity: tinggiKartu && ukuran.lebar ? muncul : 0, transform: [{ translateY: geser }] },
        ]}
      >
        {lubang && <View style={[gaya.panah, { left: panah }, diBawah ? gaya.panahBawah : gaya.panahAtas]} />}
        <View style={gaya.kepalaKartu}>
          <View style={gaya.ikonKartu}>
            <Ionicons name={sekarang.ikon} size={20} color={warna.utamaTua} accessible={false} />
          </View>
          <Text style={gaya.hitungan}>{ke + 1} dari {langkah.length}</Text>
        </View>
        <Text accessibilityRole="header" style={gaya.judul}>{sekarang.judul}</Text>
        <Text style={gaya.isi}>{sekarang.isi}</Text>
        {terakhir && <Text style={gaya.siap}>Selesai! Selamat berjualan.</Text>}
        <View style={gaya.barisTombol}>
          {!terakhir && (
            <Pressable onPress={onSelesai} accessibilityRole="button" accessibilityLabel="Lewati tur" style={(s) => [gaya.tombolKedua, tekan(s)]}>
              <Text style={gaya.teksKedua}>Lewati</Text>
            </Pressable>
          )}
          {ke > 0 && (
            <Pressable onPress={() => setKe(ke - 1)} accessibilityRole="button" accessibilityLabel="Sebelumnya" style={(s) => [gaya.tombolKedua, gaya.tombolKembali, tekan(s)]}>
              <Ionicons name="arrow-back" size={18} color={warna.teksSekunder} accessible={false} />
            </Pressable>
          )}
          <Pressable onPress={lanjut} accessibilityRole="button" style={(s) => [gaya.tombolUtama, tekan(s)]}>
            <Text style={gaya.teksUtama}>{terakhir ? 'Mulai pakai' : 'Lanjut'}</Text>
            <Ionicons name={terakhir ? 'checkmark' : 'arrow-forward'} size={17} color={warna.putih} accessible={false} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const gaya = StyleSheet.create({
  // Bingkai tirai jauh lebih besar dari layar. Dipotong di wadahnya sendiri yang tidak berisi
  // tombol, karena di web wadah berisi tombol yang dipotong ikut tergulir saat tombolnya diketuk.
  wadahTirai: { overflow: 'hidden' },
  tirai: { position: 'absolute', backgroundColor: TIRAI },
  bingkai: { position: 'absolute', borderRadius: SUDUT, borderWidth: 2.5, borderColor: MINT },
  cincin: { position: 'absolute', borderRadius: SUDUT, borderWidth: 3, borderColor: MINT },
  kartu: {
    position: 'absolute',
    padding: 16,
    gap: 6,
    borderRadius: 22,
    backgroundColor: warna.putih,
    boxShadow: '0 18px 40px rgba(0, 0, 0, 0.28)',
  },
  panah: { position: 'absolute', width: 16, height: 16, backgroundColor: warna.putih, transform: [{ rotate: '45deg' }] },
  panahAtas: { top: -7 },
  panahBawah: { bottom: -7 },
  kepalaKartu: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  ikonKartu: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda },
  hitungan: { color: warna.teksRedup, fontSize: 12, fontWeight: '700' },
  judul: { color: warna.teks, fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  isi: { color: warna.teksSekunder, fontSize: 15, lineHeight: 22 },
  siap: { color: warna.hijauTua, fontSize: 14, fontWeight: '800', marginTop: 2 },
  barisTombol: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  tombolUtama: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, paddingHorizontal: 14, borderRadius: 15, backgroundColor: warna.utama },
  teksUtama: { color: warna.putih, fontSize: 15, fontWeight: '800' },
  tombolKedua: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 15, backgroundColor: warna.latar },
  tombolKembali: { width: 46, paddingHorizontal: 0 },
  teksKedua: { color: warna.teksSekunder, fontSize: 14, fontWeight: '700' },
});
