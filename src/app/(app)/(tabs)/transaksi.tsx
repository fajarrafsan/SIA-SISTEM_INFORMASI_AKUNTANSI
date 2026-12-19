import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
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

import { KalenderTanggal } from '@/components/KalenderTanggal';
import { Kerangka } from '@/components/Kerangka';
import { statusTransaksi, tampilanStatus, type StatusTransaksi } from '@/components/StatusTransaksi';
import { Galat } from '@/components/ui';
import { angka, geserHari, hariIniIso, hariSingkat, jam, labelHari, rupiah, rupiahRingkas, tanggalPanjang } from '@/lib/format';
import { tampilkanBilahSamping } from '@/lib/navigasi';
import { nada, radius, warna } from '@/lib/theme';
import type { DaftarFaktur, RingkasFaktur } from '@/lib/types';
import { GAYA_PULSA, GAYA_UMUM, gayaProduk, type GayaProduk } from '@/lib/gayaProduk';
import { useApi } from '@/lib/useApi';

type Filter = 'SEMUA' | StatusTransaksi;

const FILTER: { nilai: Filter; label: string }[] = [
  { nilai: 'SEMUA', label: 'Semua' },
  { nilai: 'TUNAI', label: tampilanStatus.TUNAI.label },
  { nilai: 'KREDIT', label: tampilanStatus.KREDIT.label },
  { nilai: 'BATAL', label: 'Batal' },
];

/** Aksen hijau mint, serasi dengan halaman Hari ini dan bilah bawah. */
const MINT = '#a7f3d0';
const JUMLAH_HARI_PITA = 14;
const LEBAR_HARI = 54;
const JARAK_HARI = 8;

/** Efek tekan bergaya aplikasi: sedikit mengecil. */
const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

function cocokKata(f: RingkasFaktur, kataKecil: string): boolean {
  return !kataKecil || [f.nomor, f.nomorTujuan, f.pelanggan.nama, f.ringkasanItem].some((nilai) => nilai?.toLowerCase().includes(kataKecil));
}

function cocokFilter(f: RingkasFaktur, filter: Filter): boolean {
  return filter === 'SEMUA' || statusTransaksi(f) === filter;
}

/** Ikon dan warna dari nama produk, agar daftar mudah dipindai sekilas. */
function kategori(f: RingkasFaktur): GayaProduk {
  return gayaProduk(f.ringkasanItem ?? '', f.nomorTujuan ? GAYA_PULSA : GAYA_UMUM);
}

function judulTanggal(iso: string): string {
  const hariIni = hariIniIso();
  if (iso === hariIni) return 'Hari ini · ' + tanggalPanjang(iso);
  if (iso === geserHari(hariIni, -1)) return 'Kemarin · ' + tanggalPanjang(iso);
  return hariSingkat(iso) + ', ' + tanggalPanjang(iso);
}

export default function TabTransaksi() {
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const samping = tampilkanBilahSamping(width);
  const [tanggal, setTanggal] = useState(hariIniIso);
  const [cari, setCari] = useState('');
  const [filter, setFilter] = useState<Filter>('SEMUA');
  const [kataTertunda, setKataTertunda] = useState('');
  const [kalender, setKalender] = useState(false);
  const { data, galat, memuat, menyegarkan, segarkan } = useApi<DaftarFaktur>('/penjualan/faktur', { tanggal });
  const kata = cari.trim();
  const kataKecil = kata.toLowerCase();
  const rekap = data?.tanggal === tanggal ? data : null;
  const memuatHarian = memuat || (data !== null && rekap === null);

  useEffect(() => {
    const timer = setTimeout(() => setKataTertunda(kata), 400);
    return () => clearTimeout(timer);
  }, [kata]);

  const cocok = (rekap?.faktur ?? []).filter((f) => cocokKata(f, kataKecil));
  const jumlah = Object.fromEntries(FILTER.map(({ nilai }) => [nilai, cocok.filter((f) => cocokFilter(f, nilai)).length])) as Record<Filter, number>;
  const daftar = cocok.filter((f) => cocokFilter(f, filter));

  return (
    <ScrollView
      style={gaya.layar}
      contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <View style={gaya.kepala}>
        <View style={gaya.judulKepala}>
          <Text accessibilityRole="header" style={gaya.judul}>Transaksi</Text>
          <Text style={gaya.subjudul} numberOfLines={1}>{judulTanggal(tanggal)}</Text>
        </View>
        <Pressable
          onPress={() => setKalender(true)}
          accessibilityRole="button"
          accessibilityLabel="Pilih tanggal lain"
          aria-expanded={kalender}
          style={(s) => [gaya.tombolKalender, tekan(s)]}
        >
          <Ionicons name="calendar-outline" size={20} color={warna.utamaTua} accessible={false} />
        </Pressable>
        {samping && (
          <Pressable onPress={() => router.push('/faktur/baru')} accessibilityRole="button" accessibilityLabel="Jual" style={(s) => [gaya.tombolJual, tekan(s)]}>
            <Ionicons name="add" size={19} color={warna.putih} accessible={false} />
            <Text style={gaya.teksJual}>Jual</Text>
          </Pressable>
        )}
      </View>

      <PitaHari nilai={tanggal} onUbah={setTanggal} sisi={sisi} />
      <KartuTotal rekap={rekap} />

      <View style={gaya.bagian}>
        <KolomCari nilai={cari} onUbah={setCari} />
        <DeretFilter nilai={filter} onUbah={setFilter} jumlah={rekap ? jumlah : null} sisi={sisi} />
        {kata.length > 0 && kata.length < 3 && (
          <Text style={gaya.petunjuk}>Ketik minimal 3 huruf untuk ikut mencari di tanggal lain.</Text>
        )}
      </View>

      <View style={gaya.bagian}>
        <View style={gaya.kepalaBagian}>
          <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Riwayat</Text>
          {rekap && <Text style={gaya.catatanBagian} accessibilityLiveRegion="polite">{angka(daftar.length)} transaksi</Text>}
        </View>

        {rekap ? (
          daftar.length > 0 ? (
            <DaftarTransaksi daftar={daftar} />
          ) : rekap.faktur.length === 0 ? (
            <KosongHari hariIni={tanggal === hariIniIso()} />
          ) : (
            <TidakCocok teks={'Tidak ada transaksi yang cocok pada ' + labelHari(tanggal).toLowerCase() + '.'} />
          )
        ) : memuatHarian ? (
          <KerangkaDaftar />
        ) : galat ? (
          <Galat galat={galat} onUlang={segarkan} />
        ) : null}
      </View>

      {kata.length >= 3 && (
        <View style={gaya.bagian}>
          <View style={gaya.kepalaBagian}>
            <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Di tanggal lain</Text>
          </View>
          {kata === kataTertunda ? (
            <HasilTanggalLain key={kata} kata={kata} tanggal={tanggal} filter={filter} />
          ) : (
            <KerangkaDaftar baris={2} />
          )}
        </View>
      )}

      {kalender && (
        <KalenderTanggal
          nilai={tanggal}
          onTutup={() => setKalender(false)}
          onPilih={(iso) => {
            setKalender(false);
            setTanggal(iso);
          }}
        />
      )}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ pita hari

/** Deretan hari yang bisa digeser, seperti kalender mingguan di aplikasi. */
function PitaHari({ nilai, onUbah, sisi }: { nilai: string; onUbah: (iso: string) => void; sisi: number }) {
  const hariIni = hariIniIso();
  const gulir = useRef<ScrollViewInstance>(null);
  const [lebarWadah, setLebarWadah] = useState(0);

  const hari = useMemo(() => {
    const buat = (akhir: string) => Array.from({ length: JUMLAH_HARI_PITA }, (_, i) => geserHari(akhir, i - JUMLAH_HARI_PITA + 1));
    const terbaru = buat(hariIni);
    if (terbaru.includes(nilai)) return terbaru;
    const akhir = geserHari(nilai, 3);
    return buat(akhir > hariIni ? hariIni : akhir);
  }, [nilai, hariIni]);

  useEffect(() => {
    if (!lebarWadah) return;
    const x = sisi + hari.indexOf(nilai) * (LEBAR_HARI + JARAK_HARI) + LEBAR_HARI / 2 - lebarWadah / 2;
    gulir.current?.scrollTo({ x: Math.max(0, x), animated: true });
  }, [nilai, hari, lebarWadah, sisi]);

  return (
    <ScrollView
      ref={gulir}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => setLebarWadah(e.nativeEvent.layout.width)}
      style={{ marginHorizontal: -sisi }}
      contentContainerStyle={[gaya.pita, { paddingHorizontal: sisi }]}
    >
      {hari.map((h) => {
        const aktif = h === nilai;
        const ini = h === hariIni;
        return (
          <Pressable
            key={h}
            onPress={() => onUbah(h)}
            accessibilityRole="button"
            accessibilityState={{ selected: aktif }}
            accessibilityLabel={judulTanggal(h)}
            style={(s) => [gaya.hari, aktif && gaya.hariAktif, tekan(s)]}
          >
            <Text style={[gaya.namaHari, aktif && gaya.namaHariAktif]}>{hariSingkat(h)}</Text>
            <Text style={[gaya.angkaHari, aktif && gaya.angkaHariAktif]}>{Number(h.slice(8, 10))}</Text>
            <View style={[gaya.titikHari, ini && { backgroundColor: aktif ? MINT : warna.utama }]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ kartu total

function KartuTotal({ rekap }: { rekap: DaftarFaktur | null }) {
  const berhasil = rekap ? rekap.jumlahTunai + rekap.jumlahKredit : 0;
  const rataRata = rekap && berhasil > 0 ? rekap.totalPenjualan / berhasil : 0;
  return (
    <View style={gaya.kartuTotal}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <Text style={gaya.labelTotal}>Total penjualan</Text>
      {rekap ? (
        <Text style={gaya.nilaiTotal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rupiah(rekap.totalPenjualan)}</Text>
      ) : (
        <Kerangka terang style={gaya.kerangkaTotal} />
      )}
      <View style={gaya.barisStat}>
        <StatTotal label="Laba" nilai={rekap && rupiah(rekap.totalLaba)} warnaNilai={rekap && rekap.totalLaba < 0 ? '#fecaca' : MINT} />
        <View style={gaya.garisTegak} />
        <StatTotal label="Berhasil" nilai={rekap && angka(berhasil) + ' trx'} />
        <View style={gaya.garisTegak} />
        <StatTotal label="Rata-rata" nilai={rekap && (berhasil > 0 ? rupiahRingkas(rataRata) : '-')} />
      </View>
    </View>
  );
}

function StatTotal({ label, nilai, warnaNilai }: { label: string; nilai: string | null; warnaNilai?: string }) {
  return (
    <View style={gaya.stat} accessible accessibilityLabel={label + ', ' + (nilai ?? 'memuat')}>
      <Text style={gaya.labelStat} numberOfLines={1}>{label}</Text>
      {nilai === null ? (
        <Kerangka terang style={gaya.kerangkaStat} />
      ) : (
        <Text style={[gaya.nilaiStat, warnaNilai ? { color: warnaNilai } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {nilai}
        </Text>
      )}
    </View>
  );
}

// ------------------------------------------------------------------ cari & filter

function KolomCari({ nilai, onUbah }: { nilai: string; onUbah: (nilai: string) => void }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={[gaya.cari, fokus && gaya.cariFokus]}>
      <Ionicons name="search" size={18} color={fokus ? warna.utama : warna.teksSamar} accessible={false} />
      <TextInput
        value={nilai}
        onChangeText={onUbah}
        placeholder="Cari nomor HP, faktur, atau produk"
        placeholderTextColor={warna.teksSamar}
        accessibilityLabel="Cari transaksi semua tanggal"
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

function DeretFilter({ nilai, onUbah, jumlah, sisi }: {
  nilai: Filter;
  onUbah: (nilai: Filter) => void;
  jumlah: Record<Filter, number> | null;
  sisi: number;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -sisi }}
      contentContainerStyle={[gaya.deretFilter, { paddingHorizontal: sisi }]}
    >
      {FILTER.map((f) => {
        const aktif = f.nilai === nilai;
        return (
          <Pressable
            key={f.nilai}
            onPress={() => onUbah(f.nilai)}
            accessibilityRole="button"
            accessibilityState={{ selected: aktif }}
            accessibilityLabel={f.label + (jumlah ? ', ' + jumlah[f.nilai] + ' transaksi' : '')}
            style={(s) => [gaya.chip, aktif && gaya.chipAktif, tekan(s)]}
          >
            <Text style={[gaya.teksChip, aktif && gaya.teksChipAktif]}>{f.label}</Text>
            {jumlah && (
              <View style={[gaya.hitungChip, aktif && gaya.hitungChipAktif]}>
                <Text style={[gaya.teksHitung, aktif && gaya.teksHitungAktif]}>{angka(jumlah[f.nilai])}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ daftar

function HasilTanggalLain({ kata, tanggal, filter }: { kata: string; tanggal: string; filter: Filter }) {
  const { data, galat, memuat, segarkan } = useApi<RingkasFaktur[]>('/penjualan/faktur/cari', { q: kata });

  if (memuat) return <KerangkaDaftar baris={2} />;
  if (galat && !data) {
    return (
      <View style={[gaya.kartu, gaya.pesan]}>
        <Ionicons name="alert-circle-outline" size={20} color={warna.merahTua} accessible={false} />
        <Text style={gaya.teksPesan}>Pencarian di tanggal lain gagal dimuat.</Text>
        <Pressable onPress={segarkan} accessibilityRole="button" hitSlop={6}>
          <Text style={gaya.tautan}>Ulangi</Text>
        </Pressable>
      </View>
    );
  }

  const daftar = (data ?? []).filter((f) => f.tanggal !== tanggal && cocokFilter(f, filter));
  if (daftar.length === 0) return <TidakCocok teks="Tidak ada transaksi lain yang cocok." />;

  const perTanggal = new Map<string, RingkasFaktur[]>();
  for (const f of daftar) perTanggal.set(f.tanggal, [...(perTanggal.get(f.tanggal) ?? []), f]);

  return (
    <View style={gaya.grupGrup}>
      {[...perTanggal].map(([tgl, isi]) => (
        <View key={tgl} style={gaya.grup}>
          <View style={gaya.kepalaGrup}>
            <Text style={gaya.judulGrup}>{labelHari(tgl)}</Text>
            <Text style={gaya.totalGrup}>{rupiah(isi.filter((f) => !f.dibatalkan).reduce((n, f) => n + f.total, 0))}</Text>
          </View>
          <DaftarTransaksi daftar={isi} />
        </View>
      ))}
    </View>
  );
}

function DaftarTransaksi({ daftar }: { daftar: RingkasFaktur[] }) {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {daftar.map((f, i) => <BarisTransaksi key={f.id} f={f} garis={i > 0} />)}
    </View>
  );
}

function BarisTransaksi({ f, garis }: { f: RingkasFaktur; garis: boolean }) {
  const status = statusTransaksi(f);
  const batal = status === 'BATAL';
  const { ikon, skema } = kategori(f);
  const pihak = [f.nomorTujuan, f.pelangganUmum ? null : f.pelanggan.nama].filter(Boolean).join(' · ');
  const meta = [jam(f.dibuatPada), f.nomor].filter(Boolean).join(' · ');
  const jumlah = rupiah(f.total);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/faktur/[id]', params: { id: String(f.id) } })}
      accessibilityRole="button"
      accessibilityLabel={[f.ringkasanItem || f.nomor, pihak, meta, tampilanStatus[status].label, jumlah].filter(Boolean).join(', ')}
      accessibilityHint="Buka rincian transaksi"
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <View style={[gaya.ikonBaris, { backgroundColor: nada[skema].latar }, batal && gaya.pudar]}>
        <Ionicons name={ikon} size={20} color={nada[skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengahBaris}>
        <Text style={[gaya.namaItem, batal && gaya.teksBatal]} numberOfLines={1}>{f.ringkasanItem || f.nomor}</Text>
        {pihak ? <Text style={gaya.pihak} numberOfLines={1}>{pihak}</Text> : null}
        <Text style={gaya.meta} numberOfLines={1}>{meta}</Text>
      </View>
      <View style={gaya.kananBaris}>
        <Text style={[gaya.jumlah, batal && gaya.jumlahBatal]}>{jumlah}</Text>
        {status === 'TUNAI' ? (
          <Text style={[gaya.labaBaris, f.laba < 0 && gaya.labaRugi]}>Laba {rupiah(f.laba)}</Text>
        ) : (
          <View style={[gaya.pilStatus, { backgroundColor: nada[tampilanStatus[status].nadaWarna].latar }]}>
            <Text style={[gaya.teksPilStatus, { color: nada[tampilanStatus[status].nadaWarna].teks }]}>{tampilanStatus[status].label}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

function KerangkaDaftar({ baris = 4 }: { baris?: number }) {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {Array.from({ length: baris }, (_, i) => (
        <View key={i} style={gaya.baris}>
          {i > 0 && <View style={gaya.garisBaris} />}
          <Kerangka style={gaya.kerangkaIkon} />
          <View style={gaya.tengahBaris}>
            <Kerangka style={gaya.kerangkaJudul} />
            <Kerangka style={gaya.kerangkaMeta} />
          </View>
          <Kerangka style={gaya.kerangkaJumlah} />
        </View>
      ))}
    </View>
  );
}

function KosongHari({ hariIni }: { hariIni: boolean }) {
  return (
    <View style={[gaya.kartu, gaya.kosong]}>
      <View style={gaya.ikonKosong}>
        <Ionicons name="receipt-outline" size={28} color={warna.utamaTua} accessible={false} />
      </View>
      <Text style={gaya.judulKosong}>Belum ada transaksi</Text>
      <Text style={gaya.teksKosong}>
        {hariIni ? 'Penjualan yang dicatat hari ini akan muncul di sini.' : 'Tidak ada penjualan pada tanggal ini. Geser ke hari lain di atas.'}
      </Text>
      {hariIni && (
        <Pressable onPress={() => router.navigate('/faktur/baru')} accessibilityRole="button" style={(s) => [gaya.tombolKosong, tekan(s)]}>
          <Ionicons name="add" size={18} color={warna.putih} accessible={false} />
          <Text style={gaya.teksTombolKosong}>Mulai jual</Text>
        </Pressable>
      )}
    </View>
  );
}

function TidakCocok({ teks }: { teks: string }) {
  return (
    <View style={[gaya.kartu, gaya.pesan]}>
      <Ionicons name="search-outline" size={20} color={warna.teksRedup} accessible={false} />
      <Text style={gaya.teksPesan}>{teks}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ gaya

/** Di web, cincin fokus bawaan browser diganti bingkai kolom cari yang menyala. */
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 18, paddingBottom: 32, gap: 18 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },

  kepala: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  judulKepala: { flex: 1, minWidth: 0, gap: 2 },
  judul: { color: warna.teks, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  subjudul: { color: warna.teksRedup, fontSize: 13, fontWeight: '600' },
  tombolKalender: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda },

  tombolJual: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 46, paddingLeft: 16, paddingRight: 20, borderRadius: radius.penuh, backgroundColor: warna.utama },
  teksJual: { color: warna.putih, fontSize: 14, fontWeight: '800' },
  pita: { gap: JARAK_HARI, paddingVertical: 2 },
  hari: {
    width: LEBAR_HARI,
    height: 70,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: warna.putih,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  hariAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap, boxShadow: '0 6px 14px rgba(16, 24, 49, 0.25)' },
  namaHari: { color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
  namaHariAktif: { color: warna.teksTerang },
  angkaHari: { color: warna.teks, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  angkaHariAktif: { color: warna.putih },
  titikHari: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent', marginTop: 1 },

  kartuTotal: { backgroundColor: warna.navyGelap, borderRadius: 24, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -110, right: -60, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  labelTotal: { color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilaiTotal: { color: warna.putih, fontSize: 32, fontWeight: '800', letterSpacing: -1, marginTop: 2, fontVariant: ['tabular-nums'] },
  barisStat: { flexDirection: 'row', alignItems: 'stretch', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.12)' },
  stat: { flex: 1, minWidth: 0, gap: 3 },
  garisTegak: { width: 1, marginHorizontal: 12, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  labelStat: { color: warna.teksTerang, fontSize: 11, fontWeight: '600' },
  nilaiStat: { color: warna.putih, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },

  bagian: { gap: 10 },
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
  petunjuk: { color: warna.teksRedup, fontSize: 12, paddingHorizontal: 6 },

  deretFilter: { gap: 8, paddingVertical: 2 },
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
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },
  hitungChip: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  hitungChipAktif: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  teksHitung: { color: warna.teksRedup, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  teksHitungAktif: { color: MINT },

  kepalaBagian: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  catatanBagian: { color: warna.teksRedup, fontSize: 13 },

  grupGrup: { gap: 16 },
  grup: { gap: 8 },
  kepalaGrup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 6 },
  judulGrup: { color: warna.teksSekunder, fontSize: 13, fontWeight: '800' },
  totalGrup: { color: warna.teksRedup, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },

  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 70, right: 14, height: 1, backgroundColor: warna.garis },
  ikonBaris: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pudar: { opacity: 0.5 },
  tengahBaris: { flex: 1, minWidth: 0, gap: 2 },
  namaItem: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  teksBatal: { color: warna.teksRedup },
  pihak: { color: warna.teksSekunder, fontSize: 12, fontWeight: '500' },
  meta: { color: warna.teksSamar, fontSize: 11 },
  kananBaris: { alignItems: 'flex-end', gap: 4, maxWidth: '42%' },
  jumlah: { color: warna.teks, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right' },
  jumlahBatal: { color: warna.teksSamar, textDecorationLine: 'line-through' },
  labaBaris: { color: warna.hijauTua, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'right' },
  labaRugi: { color: warna.merahTua },
  pilStatus: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.penuh },
  teksPilStatus: { fontSize: 11, fontWeight: '800' },

  pesan: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 },
  teksPesan: { flex: 1, minWidth: 0, color: warna.teksRedup, fontSize: 13, lineHeight: 19 },
  tautan: { color: warna.utamaTua, fontSize: 13, fontWeight: '800' },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },
  tombolKosong: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 20, marginTop: 16, borderRadius: radius.penuh, backgroundColor: warna.utama },
  teksTombolKosong: { color: warna.putih, fontSize: 14, fontWeight: '800' },

  kerangkaTotal: { width: 190, height: 38, marginTop: 6 },
  kerangkaStat: { width: '70%', height: 16 },
  kerangkaIkon: { width: 44, height: 44, borderRadius: 15 },
  kerangkaJudul: { width: '70%', height: 14 },
  kerangkaMeta: { width: '45%', height: 11, marginTop: 6 },
  kerangkaJumlah: { width: 70, height: 16 },
});
