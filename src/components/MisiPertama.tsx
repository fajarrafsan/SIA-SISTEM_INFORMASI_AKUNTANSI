import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
} from 'react-native';

import type { NamaIkon } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { konfirmasi } from '@/lib/dialog';
import { baca, KUNCI, simpan } from '@/lib/storage';
import { radius, warna } from '@/lib/theme';
import type { Deposit, Produk, RingkasFaktur } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type KunciMisi = 'toko' | 'produk' | 'deposit' | 'jual';

type Misi = { kunci: KunciMisi; judul: string; isi: string; ikon: NamaIkon; rute: Href };

const DAFTAR_MISI: readonly Misi[] = [
  { kunci: 'toko', judul: 'Atur nama toko', isi: 'Tampil di struk dan pesan tagihan', ikon: 'storefront-outline', rute: '/toko' },
  { kunci: 'produk', judul: 'Tambah produk pertama', isi: 'Pulsa, kuota, token, atau aksesoris', ikon: 'cube-outline', rute: '/produk/form' },
  { kunci: 'deposit', judul: 'Isi saldo deposit', isi: 'Modal untuk menjual pulsa dan token', ikon: 'phone-portrait-outline', rute: '/deposit' },
  { kunci: 'jual', judul: 'Catat penjualan pertama', isi: 'Tekan Jual, pilih produk, lalu simpan', ikon: 'cart-outline', rute: '/faktur/baru' },
];

const JUMLAH = DAFTAR_MISI.length;

/**
 * Catatan misi di HP ini. Tugas yang pernah selesai tetap tercentang walau
 * datanya berubah lagi, misalnya saldo deposit habis terpakai.
 */
type Catatan = { selesai: KunciMisi[]; tutup: boolean };

const kunciSimpan = (penggunaId: number) => `sia.misi.${penggunaId}`;

/**
 * Semua nomor faktur berawalan "FJ-" (lihat nomorFakturBerikutnya di
 * PenjualanService), jadi pencarian ini menemukan faktur apa pun.
 */
const CARI_FAKTUR = { q: 'FJ-' } as const;

const MINT = '#a7f3d0';

function bacaCatatan(teks: string | null): Catatan | null {
  if (!teks) return null;
  try {
    const isi = JSON.parse(teks) as Partial<Catatan>;
    const selesai = Array.isArray(isi.selesai)
      ? DAFTAR_MISI.map((m) => m.kunci).filter((k) => isi.selesai?.includes(k))
      : [];
    return { selesai, tutup: isi.tutup === true };
  } catch {
    return null;
  }
}

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

/**
 * Kartu "Misi pertama" di layar Hari ini, khusus manajer: empat langkah
 * menyiapkan toko baru. Tiap langkah tercentang sendiri dari data yang ada,
 * dan kartunya hilang setelah semua selesai atau disembunyikan.
 *
 * Toko yang sudah berjalan (semua langkah sudah terpenuhi saat pertama kali
 * diperiksa) tidak pernah melihat kartu ini.
 */
export function MisiPertama() {
  const { pengguna } = useAuth();
  const penggunaId = pengguna?.manajer ? pengguna.id : undefined;
  // 'memuat': catatan HP belum terbaca; 'kosong': belum pernah diperiksa di HP ini.
  const [catatan, setCatatan] = useState<Catatan | 'memuat' | 'kosong'>('memuat');
  const [namaToko, setNamaToko] = useState<string | null>(null);

  useEffect(() => {
    setCatatan('memuat');
    if (penggunaId === undefined) return;
    let aktif = true;
    baca(kunciSimpan(penggunaId)).then((teks) => {
      if (aktif) setCatatan(bacaCatatan(teks) ?? 'kosong');
    });
    return () => {
      aktif = false;
    };
  }, [penggunaId]);

  const aktif = penggunaId !== undefined && catatan !== 'memuat' && !(catatan !== 'kosong' && catatan.tutup);
  const produk = useApi<Produk[]>(aktif ? '/penjualan/produk' : null);
  const deposit = useApi<Deposit>(aktif ? '/penjualan/deposit' : null);
  const faktur = useApi<RingkasFaktur[]>(aktif ? '/penjualan/faktur/cari' : null, CARI_FAKTUR);

  useFocusEffect(
    useCallback(() => {
      if (!aktif) return;
      let hidup = true;
      baca(KUNCI.namaToko).then((nama) => {
        if (hidup) setNamaToko(nama?.trim() ?? '');
      });
      return () => {
        hidup = false;
      };
    }, [aktif]),
  );

  // Langkah yang terpenuhi menurut data sekarang; null selama ada data yang belum termuat.
  const terdeteksi = useMemo<KunciMisi[] | null>(() => {
    if (namaToko === null || !produk.data || !deposit.data || !faktur.data) return null;
    const cocok: Record<KunciMisi, boolean> = {
      toko: namaToko !== '',
      produk: produk.data.length > 0,
      deposit: deposit.data.saldo > 0 || deposit.data.riwayat.some((m) => m.masuk > 0),
      jual: faktur.data.length > 0,
    };
    return DAFTAR_MISI.map((m) => m.kunci).filter((k) => cocok[k]);
  }, [namaToko, produk.data, deposit.data, faktur.data]);

  useEffect(() => {
    if (penggunaId === undefined || terdeteksi === null || catatan === 'memuat') return;
    let baru: Catatan | null = null;
    if (catatan === 'kosong') {
      // Pemeriksaan pertama di HP ini. Toko yang sudah siap tidak perlu misi.
      baru = { selesai: terdeteksi, tutup: terdeteksi.length === JUMLAH };
    } else if (!catatan.tutup && terdeteksi.some((k) => !catatan.selesai.includes(k))) {
      baru = { selesai: DAFTAR_MISI.map((m) => m.kunci).filter((k) => catatan.selesai.includes(k) || terdeteksi.includes(k)), tutup: false };
    }
    if (baru) {
      setCatatan(baru);
      simpan(kunciSimpan(penggunaId), JSON.stringify(baru));
    }
  }, [penggunaId, terdeteksi, catatan]);

  const tutup = useCallback(() => {
    if (penggunaId === undefined || catatan === 'memuat' || catatan === 'kosong') return;
    const baru = { ...catatan, tutup: true };
    setCatatan(baru);
    simpan(kunciSimpan(penggunaId), JSON.stringify(baru));
  }, [penggunaId, catatan]);

  const sembunyikan = useCallback(async () => {
    const ya = await konfirmasi('Sembunyikan misi?', 'Kartu Misi pertama tidak akan tampil lagi di HP ini.', { teksYa: 'Sembunyikan' });
    if (ya) tutup();
  }, [tutup]);

  if (catatan === 'memuat' || catatan === 'kosong' || catatan.tutup || terdeteksi === null) return null;
  if (catatan.selesai.length === JUMLAH) return <MisiTuntas onTutup={tutup} />;
  return <DaftarMisi selesai={catatan.selesai} onSembunyikan={sembunyikan} />;
}

function DaftarMisi({ selesai, onSembunyikan }: { selesai: KunciMisi[]; onSembunyikan: () => void }) {
  const jumlah = selesai.length;
  const sisa = JUMLAH - jumlah;
  const berikutnya = DAFTAR_MISI.find((m) => !selesai.includes(m.kunci))?.kunci;
  // Kartu yang lebar (tablet, layar lebar) menyusun langkahnya mendatar seperti peta level.
  const [mendatar, setMendatar] = useState(false);
  const judul = jumlah === 0 ? 'Siapkan toko Anda' : sisa === 1 ? 'Tinggal 1 langkah lagi!' : `${sisa} langkah lagi`;

  return (
    <View style={gaya.kartu} onLayout={(e) => setMendatar(e.nativeEvent.layout.width >= 700)}>
      <View style={gaya.kepala}>
        <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
          <View style={[gaya.lingkaran, gaya.lingkaranBesar]} />
          <View style={[gaya.lingkaran, gaya.lingkaranKecil]} />
        </View>

        <View style={gaya.barisKepala}>
          <View style={gaya.lencana}>
            <Ionicons name="flag" size={20} color={warna.navyGelap} accessible={false} />
          </View>
          <View style={gaya.teksKepala}>
            <Text style={gaya.labelMisi} accessible={false}>MISI PERTAMA</Text>
            <Text accessibilityRole="header" aria-level={2} accessibilityLabel={`Misi pertama, ${jumlah} dari ${JUMLAH} selesai. ${judul}`} style={gaya.judul}>
              {judul}
            </Text>
          </View>
          <Pressable
            onPress={onSembunyikan}
            accessibilityRole="button"
            accessibilityLabel="Sembunyikan misi pertama"
            hitSlop={6}
            style={(s) => [gaya.tombolTutup, tekan(s)]}
          >
            <Ionicons name="close" size={18} color={warna.teksTerang} accessible={false} />
          </Pressable>
        </View>

        <View style={gaya.barisKemajuan} accessible={false}>
          <View style={gaya.ruasRuas}>
            {DAFTAR_MISI.map((m, i) => (
              <View key={m.kunci} style={[gaya.ruas, i < jumlah && gaya.ruasPenuh]} />
            ))}
          </View>
          <Text style={gaya.hitungan}>{jumlah}/{JUMLAH}</Text>
        </View>
      </View>

      <View style={[gaya.daftar, mendatar && gaya.daftarMendatar]}>
        {DAFTAR_MISI.map((m, i) => (
          <LangkahMisi
            key={m.kunci}
            misi={m}
            nomor={i + 1}
            selesai={selesai.includes(m.kunci)}
            berikutnya={m.kunci === berikutnya}
            terakhir={i === JUMLAH - 1}
            mendatar={mendatar}
          />
        ))}
      </View>
    </View>
  );
}

function LangkahMisi({ misi, nomor, selesai, berikutnya, terakhir, mendatar }: {
  misi: Misi;
  nomor: number;
  selesai: boolean;
  berikutnya: boolean;
  terakhir: boolean;
  mendatar: boolean;
}) {
  const garis = !terakhir && <View style={[mendatar ? gaya.garisDatar : gaya.garisTegak, selesai && gaya.garisSelesai]} />;
  const isi = (
    <View style={[gaya.badan, mendatar && gaya.badanMendatar, berikutnya && gaya.badanBerikutnya]}>
      <View style={gaya.teksLangkah}>
        <Text style={[gaya.nomorLangkah, berikutnya && gaya.nomorBerikutnya]}>LANGKAH {nomor}</Text>
        <Text style={[gaya.judulLangkah, selesai && gaya.judulSelesai]}>{misi.judul}</Text>
        <Text style={gaya.isiLangkah}>{selesai ? 'Selesai' : misi.isi}</Text>
        {berikutnya && (
          <View style={gaya.pilMulai}>
            <Text style={gaya.teksMulai}>Mulai</Text>
            <Ionicons name="arrow-forward" size={14} color={warna.putih} accessible={false} />
          </View>
        )}
      </View>
      {!berikutnya && !selesai && !mendatar && <Ionicons name="chevron-forward" size={17} color={warna.teksSamar} accessible={false} />}
    </View>
  );

  return (
    <Pressable
      onPress={() => router.push(misi.rute)}
      accessibilityRole="button"
      accessibilityLabel={`Langkah ${nomor}, ${misi.judul}, ${selesai ? 'sudah selesai' : berikutnya ? 'berikutnya' : 'belum'}`}
      accessibilityHint={misi.isi}
      accessibilityState={{ checked: selesai }}
      style={(s) => [mendatar ? gaya.langkahMendatar : gaya.langkah, tekan(s)]}
    >
      {mendatar ? (
        <>
          <View style={gaya.barisSimpul}>
            <Simpul misi={misi} nomor={nomor} selesai={selesai} berikutnya={berikutnya} />
            {garis}
          </View>
          {isi}
        </>
      ) : (
        <>
          <View style={gaya.kolomSimpul}>
            <Simpul misi={misi} nomor={nomor} selesai={selesai} berikutnya={berikutnya} />
            {garis}
          </View>
          <View style={[gaya.kolomIsi, !terakhir && gaya.jarakBawah]}>{isi}</View>
        </>
      )}
    </Pressable>
  );
}

/** Titik pada jalur misi: centang bila selesai, ikon berdenyut bila giliran berikutnya, nomor bila belum. */
function Simpul({ misi, nomor, selesai, berikutnya }: { misi: Misi; nomor: number; selesai: boolean; berikutnya: boolean }) {
  return (
    <View style={gaya.wadahSimpul}>
      {berikutnya && <Denyut />}
      <View style={[gaya.simpul, selesai && gaya.simpulSelesai, berikutnya && gaya.simpulBerikutnya]}>
        {selesai ? (
          <Ionicons name="checkmark" size={20} color={warna.putih} accessible={false} />
        ) : berikutnya ? (
          <Ionicons name={misi.ikon} size={18} color={warna.putih} accessible={false} />
        ) : (
          <Text style={gaya.angkaSimpul}>{nomor}</Text>
        )}
      </View>
    </View>
  );
}

function Denyut() {
  const nilai = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let putaran: Animated.CompositeAnimation | null = null;
    let batal = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((kurangi) => {
        if (batal || kurangi) return;
        putaran = Animated.loop(Animated.timing(nilai, { toValue: 1, duration: 1500, useNativeDriver: Platform.OS !== 'web' }));
        putaran.start();
      });
    return () => {
      batal = true;
      putaran?.stop();
    };
  }, [nilai]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        gaya.denyut,
        {
          opacity: nilai.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
          transform: [{ scale: nilai.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] }) }],
        },
      ]}
    />
  );
}

/** Serpihan konfeti dari warna merek, digambar dengan kode. */
const KONFETI: { kiri: number; atas: number; putar: string; warna: string; lebar: number }[] = [
  { kiri: 18, atas: 14, putar: '-24deg', warna: MINT, lebar: 10 },
  { kiri: 46, atas: 6, putar: '38deg', warna: '#fbbf24', lebar: 7 },
  { kiri: 82, atas: 18, putar: '12deg', warna: warna.utamaLembut, lebar: 9 },
  { kiri: 30, atas: 34, putar: '62deg', warna: '#fda4af', lebar: 6 },
  { kiri: 70, atas: 40, putar: '-48deg', warna: MINT, lebar: 7 },
];

function MisiTuntas({ onTutup }: { onTutup: () => void }) {
  // Di HP tombolnya selebar kartu di bawah teks; di layar lebar duduk di kanan.
  const sempit = useWindowDimensions().width < 600;
  const muncul = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility('Misi pertama selesai. Toko Anda siap berjualan.');
    Animated.spring(muncul, { toValue: 1, friction: 6, tension: 80, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [muncul]);

  return (
    <View style={[gaya.kartu, gaya.kartuTuntas]}>
      <View style={gaya.hiasanTuntas} pointerEvents="none">
        {KONFETI.map((k, i) => (
          <View
            key={i}
            style={[gaya.serpih, { left: k.kiri, top: k.atas, width: k.lebar, backgroundColor: k.warna, transform: [{ rotate: k.putar }] }]}
          />
        ))}
      </View>
      <Animated.View style={[gaya.piala, { transform: [{ scale: muncul.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
        <Ionicons name="trophy" size={28} color={warna.navyGelap} accessible={false} />
      </Animated.View>
      <View style={gaya.teksTuntas}>
        <Text accessibilityRole="header" aria-level={2} style={gaya.judulTuntas}>Misi selesai!</Text>
        <Text style={gaya.isiTuntas}>Toko Anda siap berjualan. Angka di layar ini kini terisi dari penjualan Anda.</Text>
      </View>
      <Pressable onPress={onTutup} accessibilityRole="button" accessibilityLabel="Tutup kartu misi" style={(s) => [gaya.tombolTuntas, sempit && gaya.tombolTuntasPenuh, tekan(s)]}>
        <Text style={gaya.teksTombolTuntas}>Tutup</Text>
      </Pressable>
    </View>
  );
}

const SIMPUL = 38;

const gaya = StyleSheet.create({
  ditekan: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  kartu: {
    backgroundColor: warna.putih,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: warna.garis,
    overflow: 'hidden',
    boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)',
  },

  // Kepala gelap, senada dengan kartu omzet di atasnya.
  kepala: { backgroundColor: warna.navyGelap, padding: 16, paddingBottom: 18, gap: 16 },
  wadahHiasan: { overflow: 'hidden' },
  lingkaran: { position: 'absolute', borderRadius: radius.penuh },
  lingkaranBesar: { width: 190, height: 190, top: -110, right: -50, backgroundColor: 'rgba(54, 75, 220, 0.5)' },
  lingkaranKecil: { width: 120, height: 120, bottom: -80, left: -30, backgroundColor: 'rgba(167, 243, 208, 0.07)' },
  barisKepala: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lencana: { width: 44, height: 44, borderRadius: 14, backgroundColor: MINT, alignItems: 'center', justifyContent: 'center' },
  teksKepala: { flex: 1, minWidth: 0, gap: 2 },
  labelMisi: { color: MINT, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  judul: { color: warna.putih, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  tombolTutup: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  barisKemajuan: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ruasRuas: { flex: 1, flexDirection: 'row', gap: 6 },
  ruas: { flex: 1, height: 8, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.14)' },
  ruasPenuh: { backgroundColor: MINT },
  hitungan: { color: MINT, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },

  // Jalur langkah.
  daftar: { padding: 16, paddingTop: 18 },
  daftarMendatar: { flexDirection: 'row', gap: 12, paddingBottom: 18 },
  langkah: { flexDirection: 'row', gap: 12 },
  langkahMendatar: { flex: 1, minWidth: 0, gap: 12 },
  kolomSimpul: { width: SIMPUL, alignItems: 'center' },
  barisSimpul: { flexDirection: 'row', alignItems: 'center' },
  kolomIsi: { flex: 1, minWidth: 0 },
  jarakBawah: { paddingBottom: 12 },
  garisTegak: { flex: 1, width: 2, minHeight: 14, marginVertical: 5, borderRadius: 1, backgroundColor: warna.garis },
  garisDatar: { flex: 1, height: 2, marginHorizontal: 8, borderRadius: 1, backgroundColor: warna.garis },
  garisSelesai: { backgroundColor: warna.hijau },
  wadahSimpul: { width: SIMPUL, height: SIMPUL, alignItems: 'center', justifyContent: 'center' },
  denyut: { position: 'absolute', width: SIMPUL, height: SIMPUL, borderRadius: SIMPUL / 2, backgroundColor: warna.utama },
  simpul: {
    width: SIMPUL,
    height: SIMPUL,
    borderRadius: SIMPUL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: warna.putih,
    borderWidth: 1.5,
    borderColor: warna.garisInput,
  },
  simpulSelesai: { backgroundColor: warna.hijau, borderColor: warna.hijau },
  simpulBerikutnya: { backgroundColor: warna.utama, borderColor: warna.utama, boxShadow: '0 4px 12px rgba(54, 75, 220, 0.35)' },
  angkaSimpul: { color: warna.teksRedup, fontSize: 15, fontWeight: '800' },
  badan: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2, minHeight: SIMPUL },
  badanMendatar: { alignItems: 'flex-start' },
  badanBerikutnya: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: warna.utama,
    backgroundColor: warna.utamaMuda,
  },
  teksLangkah: { flex: 1, minWidth: 0, gap: 2 },
  nomorLangkah: { color: warna.teksSamar, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.9 },
  nomorBerikutnya: { color: warna.utama },
  judulLangkah: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  judulSelesai: { color: warna.teksSamar, textDecorationLine: 'line-through' },
  isiLangkah: { color: warna.teksRedup, fontSize: 12.5, lineHeight: 17 },
  pilMulai: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.penuh,
    backgroundColor: warna.utama,
  },
  teksMulai: { color: warna.putih, fontSize: 13, fontWeight: '800' },

  // Kartu perayaan.
  kartuTuntas: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14, padding: 16, backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  hiasanTuntas: { position: 'absolute', top: 0, right: 0, width: 110, height: 60 },
  serpih: { position: 'absolute', height: 4, borderRadius: 2, opacity: 0.9 },
  piala: { width: 56, height: 56, borderRadius: 18, backgroundColor: MINT, alignItems: 'center', justifyContent: 'center' },
  teksTuntas: { flex: 1, minWidth: 0, gap: 3, paddingRight: 24 },
  judulTuntas: { color: warna.putih, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  isiTuntas: { color: warna.teksTerang, fontSize: 13.5, lineHeight: 19 },
  tombolTuntas: { minHeight: 46, width: 140, paddingHorizontal: 20, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: MINT },
  tombolTuntasPenuh: { width: '100%' },
  teksTombolTuntas: { color: warna.navyGelap, fontSize: 15, fontWeight: '800' },
});
