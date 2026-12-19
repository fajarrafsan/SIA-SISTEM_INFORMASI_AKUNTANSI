import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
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

import { PitaGalat, PitaSukses, TombolUtama } from '@/components/FormUang';
import { Kerangka } from '@/components/Kerangka';
import { Lembar } from '@/components/Lembar';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { Galat, Isian } from '@/components/ui';
import { api, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, hariIniIso, jumlahkan, labelHari, rupiah, tanggalPanjang, waktu } from '@/lib/format';
import { gayaPengeluaran, type GayaPengeluaran } from '@/lib/gayaPengeluaran';
import { ambilKabar } from '@/lib/kabar';
import { kelompokTanggal } from '@/lib/kelompok';
import { usePeriodeAktif } from '@/lib/periode';
import { nada, radius, warna } from '@/lib/theme';
import type { DaftarPengeluaran, EntriPengeluaran, HasilPengeluaran, KategoriPengeluaran } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

/** "Pengeluaran listrik — token bulanan" cukup ditampilkan "token bulanan". */
function catatanSaja(keterangan: string | null): string | null {
  if (!keterangan) return null;
  const pisah = keterangan.indexOf(' — ');
  if (keterangan.startsWith('Pengeluaran ')) return pisah >= 0 ? keterangan.slice(pisah + 3) : null;
  return keterangan;
}

export default function DaftarPengeluaranLayar() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { kueri } = usePeriodeAktif();
  const { data, galat, memuat, menyegarkan, segarkan } = useApi<DaftarPengeluaran>('/penjualan/pengeluaran', kueri);
  const kategori = useApi<KategoriPengeluaran[]>('/penjualan/pengeluaran/kategori');
  const [filter, setFilter] = useState<number | null>(null);
  const [dipilih, setDipilih] = useState<EntriPengeluaran | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    const titipan = ambilKabar();
    if (titipan) setKabar(titipan);
  }, []));

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  const gayaAkun = (akunId: number) => gayaPengeluaran(kategori.data?.find((k) => k.akunId === akunId)?.noReff);

  const entri = data?.entri ?? [];
  const jenis = [...new Map(entri.map((e) => [e.akunId, e.label]))].map(([akunId, label]) => ({
    akunId,
    label,
    jumlah: entri.filter((e) => e.akunId === akunId).length,
  }));
  // Jenis yang dipilih bisa tidak ada di bulan lain; kembali ke "Semua".
  const filterAktif = jenis.some((j) => j.akunId === filter) ? filter : null;
  const kelompok = kelompokTanggal(entri.filter((e) => filterAktif === null || e.akunId === filterAktif));

  return (
    <View style={gaya.layar}>
      <ScrollView
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi, paddingBottom: 100 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <PemilihPeriode periode={data?.periode} />

        {galat && !data ? (
          <Galat galat={galat} onUlang={segarkan} />
        ) : (
          <>
            <KartuTotal data={data} />
            {kabar && <PitaSukses>{kabar}</PitaSukses>}

            {data && data.perKategori.length > 0 && (
              <View style={gaya.bagian}>
                <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Dipakai untuk</Text>
                <View style={[gaya.kartu, gaya.rincian]}>
                  {data.perKategori.map((k) => (
                    <BarisKategori key={k.akunId} label={k.label} nilai={k.total} total={data.total} gayaIkon={gayaAkun(k.akunId)} />
                  ))}
                </View>
              </View>
            )}

            <View style={gaya.bagian}>
              <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Catatan</Text>
              {jenis.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -sisi }}
                  contentContainerStyle={[gaya.deretFilter, { paddingHorizontal: sisi }]}
                >
                  <Chip label="Semua" jumlah={entri.length} aktif={filterAktif === null} onPress={() => setFilter(null)} />
                  {jenis.map((j) => (
                    <Chip key={j.akunId} label={j.label} jumlah={j.jumlah} aktif={filterAktif === j.akunId} onPress={() => setFilter(j.akunId)} />
                  ))}
                </ScrollView>
              )}

              {memuat || !data ? (
                <KerangkaDaftar />
              ) : entri.length === 0 ? (
                <View style={[gaya.kartu, gaya.kosong]}>
                  <View style={gaya.ikonKosong}>
                    <Ionicons name="wallet-outline" size={28} color={warna.utamaTua} accessible={false} />
                  </View>
                  <Text style={gaya.judulKosong}>Belum ada pengeluaran</Text>
                  <Text style={gaya.teksKosong}>Belum ada yang dicatat di {data.periode.label}. Ketuk tombol Catat untuk menambah.</Text>
                </View>
              ) : (
                kelompok.map((k) => (
                  <View key={k.tanggal} style={gaya.kelompok}>
                    <View style={gaya.kepalaHari}>
                      <Text style={gaya.tanggal}>{labelHari(k.tanggal)}</Text>
                      <Text style={gaya.totalHari}>{rupiah(jumlahkan(k.isi.filter((e) => !e.dibatalkan).map((e) => e.jumlah)))}</Text>
                    </View>
                    <View style={[gaya.kartu, gaya.daftar]}>
                      {k.isi.map((e, i) => (
                        <BarisEntri key={e.jurnalId} e={e} garis={i > 0} gayaIkon={gayaAkun(e.akunId)} onPress={() => setDipilih(e)} />
                      ))}
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[gaya.wadahMelayang, { paddingHorizontal: sisi, bottom: 16 + insets.bottom }]} pointerEvents="box-none">
        <Pressable
          onPress={() => router.push('/pengeluaran/baru')}
          accessibilityRole="button"
          accessibilityLabel="Catat pengeluaran"
          style={(s) => [gaya.tombolMelayang, tekan(s)]}
        >
          <Ionicons name="add" size={22} color={warna.putih} accessible={false} />
          <Text style={gaya.teksMelayang}>Catat</Text>
        </Pressable>
      </View>

      {dipilih && (
        <LembarRincian
          e={dipilih}
          gayaIkon={gayaAkun(dipilih.akunId)}
          onTutup={() => setDipilih(null)}
          onDibatalkan={() => {
            setKabar(`${dipilih.label} ${rupiah(dipilih.jumlah)} sudah dibatalkan.`);
            setDipilih(null);
            segarkan();
          }}
        />
      )}
    </View>
  );
}

// ------------------------------------------------------------------ ringkasan

function KartuTotal({ data }: { data: DaftarPengeluaran | null }) {
  const jumlah = data?.entri.filter((e) => !e.dibatalkan).length ?? 0;
  const terbesar = data?.perKategori.find((k) => k.total > 0);
  return (
    <View style={gaya.hero}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <View style={gaya.barisLabel}>
        <View style={gaya.ikonHero}>
          <Ionicons name="remove-circle-outline" size={18} color={MINT} accessible={false} />
        </View>
        <Text style={gaya.labelHero}>{data ? `Pengeluaran ${data.periode.label}` : 'Pengeluaran'}</Text>
      </View>
      {data ? (
        <Text style={gaya.nilaiHero} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rupiah(data.total)}</Text>
      ) : (
        <Kerangka terang style={gaya.kerangkaNilai} />
      )}
      {data && (
        <View style={gaya.barisPil}>
          <View style={gaya.pil}>
            <Ionicons name="receipt-outline" size={13} color={warna.putih} accessible={false} />
            <Text style={gaya.teksPil}>{angka(jumlah)} catatan</Text>
          </View>
          {terbesar && (
            <View style={gaya.pil}>
              <Ionicons name="trending-up" size={13} color={warna.putih} accessible={false} />
              <Text style={gaya.teksPil}>Terbesar {terbesar.label}</Text>
            </View>
          )}
        </View>
      )}
      <Text style={gaya.subHero}>Ikut mengurangi laba bersih di laporan keuangan.</Text>
    </View>
  );
}

function BarisKategori({ label, nilai, total, gayaIkon }: { label: string; nilai: number; total: number; gayaIkon: GayaPengeluaran }) {
  const persen = total > 0 ? Math.min(100, Math.max(0, (nilai / total) * 100)) : 0;
  return (
    <View style={gaya.barisKategori} accessible accessibilityLabel={`${label}, ${rupiah(nilai)}, ${Math.round(persen)} persen`}>
      <View style={[gaya.ikonKategori, { backgroundColor: nada[gayaIkon.skema].latar }]}>
        <Ionicons name={gayaIkon.ikon} size={18} color={nada[gayaIkon.skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <View style={gaya.kepalaKategori}>
          <Text style={gaya.labelKategori} numberOfLines={1}>{label}</Text>
          <Text style={gaya.nilaiKategori}>{rupiah(nilai)}</Text>
        </View>
        <View style={gaya.kakiKategori}>
          <View style={gaya.rel}>
            <View style={[gaya.isiRel, { width: `${Math.max(3, persen)}%`, backgroundColor: nada[gayaIkon.skema].teks }]} />
          </View>
          <Text style={gaya.persen}>{Math.round(persen)}%</Text>
        </View>
      </View>
    </View>
  );
}

function Chip({ label, jumlah, aktif, onPress }: { label: string; jumlah: number; aktif: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: aktif }}
      accessibilityLabel={`${label}, ${jumlah} catatan`}
      style={(s) => [gaya.chip, aktif && gaya.chipAktif, tekan(s)]}
    >
      <Text style={[gaya.teksChip, aktif && gaya.teksChipAktif]}>{label}</Text>
      <View style={[gaya.hitungChip, aktif && gaya.hitungChipAktif]}>
        <Text style={[gaya.teksHitung, aktif && gaya.teksHitungAktif]}>{angka(jumlah)}</Text>
      </View>
    </Pressable>
  );
}

// ------------------------------------------------------------------ daftar

function BarisEntri({ e, garis, gayaIkon, onPress }: { e: EntriPengeluaran; garis: boolean; gayaIkon: GayaPengeluaran; onPress: () => void }) {
  const catatan = catatanSaja(e.keterangan);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[e.label, catatan, rupiah(e.jumlah), e.dibatalkan ? 'dibatalkan' : null].filter(Boolean).join(', ')}
      accessibilityHint="Lihat rincian"
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <View style={[gaya.ikonBaris, { backgroundColor: nada[gayaIkon.skema].latar }, e.dibatalkan && gaya.pudar]}>
        <Ionicons name={gayaIkon.ikon} size={20} color={nada[gayaIkon.skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <Text style={[gaya.judulBaris, e.dibatalkan && gaya.coret]} numberOfLines={1}>{e.label}</Text>
        <Text style={gaya.subBaris} numberOfLines={1}>{catatan ?? 'Tanpa catatan'}</Text>
      </View>
      <View style={gaya.kanan}>
        <Text style={[gaya.jumlah, e.dibatalkan && gaya.coret]}>{rupiah(e.jumlah)}</Text>
        {e.dibatalkan && (
          <View style={gaya.pilBatal}>
            <Text style={gaya.teksBatal}>Batal</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

function KerangkaDaftar() {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={gaya.baris}>
          {i > 0 && <View style={gaya.garisBaris} />}
          <Kerangka style={gaya.kerangkaIkon} />
          <View style={gaya.tengah}>
            <Kerangka style={gaya.kerangkaJudul} />
            <Kerangka style={gaya.kerangkaSub} />
          </View>
          <Kerangka style={gaya.kerangkaJumlah} />
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ rincian & batal

function LembarRincian({ e, gayaIkon, onTutup, onDibatalkan }: {
  e: EntriPengeluaran;
  gayaIkon: GayaPengeluaran;
  onTutup: () => void;
  onDibatalkan: () => void;
}) {
  const { pengguna } = useAuth();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [membatalkan, setMembatalkan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const hariIni = hariIniIso();
  const bolehBatal = !e.dibatalkan && (!!pengguna?.manajer || (e.dibuatOleh === pengguna?.username && e.tanggal === hariIni));
  const bulanLain = e.tanggal.slice(0, 7) !== hariIni.slice(0, 7);
  const catatan = catatanSaja(e.keterangan);

  const batalkan = async () => {
    setGalat(null);
    setMembatalkan(true);
    try {
      await api.post<HasilPengeluaran>(`/penjualan/pengeluaran/${e.jurnalId}/batal`, { alasan: alasan.trim() || null });
      onDibatalkan();
    } catch (err) {
      setGalat(pesanGalat(err));
      setMembatalkan(false);
    }
  };

  const lihatJurnal = () => {
    onTutup();
    router.push(`/jurnal/${e.jurnalId}`);
  };

  if (konfirmasi) {
    return (
      <Lembar
        judul="Batalkan pengeluaran?"
        sub={`${e.label} · ${rupiah(e.jumlah)}`}
        ikon="alert-circle-outline"
        skema="merah"
        onTutup={onTutup}
        terkunci={membatalkan}
        abaikanLatar={alasan !== ''}
        kaki={
          <>
            {galat && <PitaGalat>{galat}</PitaGalat>}
            <TombolUtama judul="Ya, batalkan" onPress={batalkan} memuat={membatalkan} bahaya />
          </>
        }
      >
        <Text style={gaya.penjelasan}>
          Catatannya tetap ada dengan tanda Batal, dan uangnya dihitung kembali.
          {bulanLain ? ' Karena catatan ini dari bulan lain, yang berkurang adalah total bulan ini.' : ''}
        </Text>
        <Isian label="Alasan (opsional)" value={alasan} onChangeText={setAlasan} maxLength={120} placeholder="Contoh: salah jumlah" style={gaya.isianAlasan} />
      </Lembar>
    );
  }

  return (
    <Lembar judul={e.label} sub={tanggalPanjang(e.tanggal)} ikon={gayaIkon.ikon} skema={gayaIkon.skema} onTutup={onTutup}>
      <Text style={[gaya.nilaiRincian, e.dibatalkan && gaya.coret]}>{rupiah(e.jumlah)}</Text>
      {e.dibatalkan && (
        <View style={gaya.pitaBatal}>
          <Ionicons name="close-circle" size={17} color={warna.merahTua} accessible={false} />
          <Text style={gaya.teksPitaBatal}>Pengeluaran ini sudah dibatalkan.</Text>
        </View>
      )}
      <View style={gaya.info}>
        <BarisInfo label="Catatan" nilai={catatan ?? '–'} />
        <BarisInfo label="Nomor bukti" nilai={e.noBukti} />
        <BarisInfo label="Dicatat" nilai={[waktu(e.dibuatPada), e.dibuatOleh].filter(Boolean).join(' · ')} />
      </View>
      <View style={gaya.aksi}>
        <Pressable onPress={lihatJurnal} accessibilityRole="button" style={(s) => [gaya.tombolAksi, tekan(s)]}>
          <Ionicons name="book-outline" size={18} color={warna.teksSekunder} accessible={false} />
          <Text style={gaya.teksAksi}>Lihat jurnal</Text>
        </Pressable>
        {bolehBatal && (
          <Pressable
            onPress={() => setKonfirmasi(true)}
            accessibilityRole="button"
            accessibilityLabel="Batalkan pengeluaran"
            style={(s) => [gaya.tombolAksi, gaya.tombolBatal, tekan(s)]}
          >
            <Ionicons name="close-circle-outline" size={18} color={warna.merahTua} accessible={false} />
            <Text style={[gaya.teksAksi, { color: warna.merahTua }]}>Batalkan</Text>
          </Pressable>
        )}
      </View>
      {!e.dibatalkan && !bolehBatal && (
        <Text style={gaya.catatanIzin}>Hanya manajer, atau pencatatnya di hari yang sama, yang bisa membatalkan.</Text>
      )}
    </Lembar>
  );
}

function BarisInfo({ label, nilai }: { label: string; nilai: string }) {
  return (
    <View style={gaya.barisInfo}>
      <Text style={gaya.labelInfo}>{label}</Text>
      <Text style={gaya.nilaiInfo} selectable>{nilai}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, gap: 18 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },
  tengah: { flex: 1, minWidth: 0 },
  coret: { textDecorationLine: 'line-through', color: warna.teksSamar },
  pudar: { opacity: 0.5 },

  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70, backgroundColor: 'rgba(185, 28, 28, 0.42)' },
  barisLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ikonHero: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  labelHero: { flex: 1, color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilaiHero: { color: warna.putih, fontSize: 36, fontWeight: '800', letterSpacing: -1.1, marginTop: 6, fontVariant: ['tabular-nums'] },
  barisPil: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  teksPil: { color: warna.putih, fontSize: 12, fontWeight: '700' },
  subHero: { color: warna.teksTerang, fontSize: 12, marginTop: 12 },

  bagian: { gap: 12 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3, paddingHorizontal: 2 },

  rincian: { padding: 16, gap: 16 },
  barisKategori: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ikonKategori: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  kepalaKategori: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  labelKategori: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 14, fontWeight: '700' },
  nilaiKategori: { color: warna.teks, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  kakiKategori: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  rel: { flex: 1, height: 7, borderRadius: 4, backgroundColor: warna.latar, overflow: 'hidden' },
  isiRel: { height: '100%', borderRadius: 4 },
  persen: { width: 34, color: warna.teksRedup, fontSize: 12, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },

  deretFilter: { gap: 8, paddingVertical: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 15, paddingRight: 8, borderRadius: radius.penuh, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garis },
  chipAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },
  hitungChip: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  hitungChipAktif: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  teksHitung: { color: warna.teksRedup, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  teksHitungAktif: { color: MINT },

  kelompok: { gap: 8 },
  kepalaHari: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingHorizontal: 6 },
  tanggal: { color: warna.teksRedup, fontSize: 13, fontWeight: '700' },
  totalHari: { color: warna.teksRedup, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 68, right: 14, height: 1, backgroundColor: warna.garis },
  ikonBaris: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  judulBaris: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  subBaris: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  kanan: { alignItems: 'flex-end', gap: 4 },
  jumlah: { color: warna.merahTua, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pilBatal: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.penuh, backgroundColor: warna.merahMuda },
  teksBatal: { color: warna.merahTua, fontSize: 11, fontWeight: '800' },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },

  wadahMelayang: { position: 'absolute', left: 0, right: 0, width: '100%', maxWidth: 720, marginHorizontal: 'auto', alignItems: 'flex-end' },
  tombolMelayang: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 54,
    paddingLeft: 17,
    paddingRight: 22,
    borderRadius: radius.penuh,
    backgroundColor: warna.utama,
    boxShadow: '0 10px 24px rgba(54, 75, 220, 0.35)',
  },
  teksMelayang: { color: warna.putih, fontSize: 15, fontWeight: '800' },

  nilaiRincian: { color: warna.teks, fontSize: 32, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  pitaBatal: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: warna.merahMuda },
  teksPitaBatal: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, fontWeight: '700' },
  info: { marginTop: 14, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16, backgroundColor: warna.latarLembut },
  barisInfo: { flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 10 },
  labelInfo: { color: warna.teksRedup, fontSize: 13 },
  nilaiInfo: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 13, fontWeight: '700', textAlign: 'right' },
  aksi: { flexDirection: 'row', gap: 10, marginTop: 16 },
  tombolAksi: { flex: 1, minWidth: 0, height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 17, backgroundColor: warna.latar },
  tombolBatal: { backgroundColor: warna.merahMuda },
  teksAksi: { color: warna.teksSekunder, fontSize: 14, fontWeight: '800' },
  catatanIzin: { color: warna.teksRedup, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 12 },
  penjelasan: { color: warna.teksRedup, fontSize: 14, lineHeight: 21, marginBottom: 16 },
  isianAlasan: { marginBottom: 0 },

  kerangkaNilai: { width: 190, height: 42, marginTop: 8 },
  kerangkaIkon: { width: 42, height: 42, borderRadius: 14 },
  kerangkaJudul: { width: '50%', height: 14 },
  kerangkaSub: { width: '70%', height: 11, marginTop: 7 },
  kerangkaJumlah: { width: 74, height: 16 },
});
