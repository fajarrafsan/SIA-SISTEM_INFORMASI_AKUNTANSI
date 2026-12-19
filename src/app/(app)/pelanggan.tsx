import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPelanggan } from '@/components/AvatarPelanggan';
import { Kerangka } from '@/components/Kerangka';
import { LembarPelanggan } from '@/components/LembarPelanggan';
import { Galat, type NamaIkon } from '@/components/ui';
import { beritahu } from '@/lib/dialog';
import { angka, rupiah } from '@/lib/format';
import { kembali } from '@/lib/navigasi';
import { nomorWhatsApp, tautanWhatsApp } from '@/lib/struk';
import { radius, warna } from '@/lib/theme';
import type { DaftarKasbon, Pelanggan } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Filter = 'SEMUA' | 'KASBON' | 'TANPA_NOMOR';

const FILTER: { nilai: Filter; label: string }[] = [
  { nilai: 'SEMUA', label: 'Semua' },
  { nilai: 'KASBON', label: 'Ada kasbon' },
  { nilai: 'TANPA_NOMOR', label: 'Tanpa nomor HP' },
];

/** Pelanggan bawaan untuk pembeli tanpa nama; dibuat otomatis oleh server. */
const KODE_UMUM = 'UMUM';
/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
/** Kolom cari baru muncul bila pelanggan sudah cukup banyak untuk perlu dicari. */
const BATAS_CARI = 6;

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const umum = (p: Pelanggan) => p.kode.toUpperCase() === KODE_UMUM;

export default function LayarPelanggan() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  // Dibuka dari halaman Jual dengan ?baru=1: langsung isi formulir, lalu kembali ke penjualan.
  const { baru } = useLocalSearchParams<{ baru?: string }>();
  const dariJual = baru === '1';

  const { data, galat, memuat, menyegarkan, segarkan } = useApi<Pelanggan[]>('/penjualan/pelanggan');
  const kasbon = useApi<DaftarKasbon>('/penjualan/kasbon');
  const [filter, setFilter] = useState<Filter>('SEMUA');
  const [cari, setCari] = useState('');
  const [formTerbuka, setFormTerbuka] = useState(dariJual);
  const [tersimpan, setTersimpan] = useState<string | null>(null);

  useEffect(() => {
    if (tersimpan === null) return;
    const timer = setTimeout(() => setTersimpan(null), 5000);
    return () => clearTimeout(timer);
  }, [tersimpan]);

  const sisaKasbon = new Map((kasbon.data?.pelanggan ?? []).map((r) => [r.pelanggan.id, r.sisa]));
  const sisaDari = (p: Pelanggan) => Math.max(sisaKasbon.get(p.id) ?? 0, 0);
  const cocokFilter = (p: Pelanggan, f: Filter) => f === 'SEMUA' || (f === 'KASBON' ? sisaDari(p) > 0 : !p.telepon);

  const semua = (data ?? []).filter((p) => !umum(p)).sort((a, b) => a.nama.localeCompare(b.nama));
  const pelangganUmum = (data ?? []).find(umum) ?? null;
  const kata = cari.trim().toLowerCase();
  const cocok = semua.filter((p) => !kata || [p.nama, p.kode, p.telepon, p.alamat].some((nilai) => nilai?.toLowerCase().includes(kata)));
  const jumlah = Object.fromEntries(FILTER.map(({ nilai }) => [nilai, cocok.filter((p) => cocokFilter(p, nilai)).length])) as Record<Filter, number>;
  const daftar = cocok.filter((p) => cocokFilter(p, filter));

  const segarkanSemua = () => {
    segarkan();
    kasbon.segarkan();
  };

  const tutupForm = () => {
    setFormTerbuka(false);
    if (dariJual) kembali('/faktur/baru');
  };

  return (
    <View style={gaya.layar}>
      <ScrollView
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi, paddingBottom: 100 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkanSemua} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        {galat && !data ? (
          <Galat galat={galat} onUlang={segarkanSemua} />
        ) : (
          <>
            <KartuRingkas
              jumlah={data ? semua.length : null}
              tanpaNomor={semua.filter((p) => !p.telepon).length}
              berkasbon={semua.filter((p) => sisaDari(p) > 0).length}
              totalSisa={kasbon.data?.totalSisa ?? 0}
            />

            {tersimpan !== null && (
              <View style={gaya.sukses} accessibilityRole="alert">
                <Ionicons name="checkmark-circle" size={20} color={warna.hijauTua} accessible={false} />
                <Text style={gaya.teksSukses}>{tersimpan} sudah ditambahkan.</Text>
              </View>
            )}

            {semua.length > 0 && (
              <View style={gaya.bagian}>
                {semua.length >= BATAS_CARI && <KolomCari nilai={cari} onUbah={setCari} />}
                <DeretFilter nilai={filter} onUbah={setFilter} jumlah={jumlah} sisi={sisi} />
              </View>
            )}

            {memuat && !data ? (
              <KerangkaDaftar />
            ) : daftar.length > 0 ? (
              <View style={[gaya.kartu, gaya.daftar]}>
                {daftar.map((p, i) => (
                  <BarisPelanggan key={p.id} p={p} sisa={sisaDari(p)} garis={i > 0} />
                ))}
              </View>
            ) : semua.length === 0 ? (
              <Kosong ikon="people-outline" judul="Belum ada pelanggan" teks="Simpan nama dan nomor HP pelanggan supaya mudah dipilih saat kasbon." />
            ) : kata ? (
              <Kosong ikon="search-outline" judul="Pelanggan tidak ditemukan" teks="Coba cari dengan nama, kode, nomor HP, atau alamat lain." />
            ) : filter === 'KASBON' ? (
              <Kosong ikon="checkmark-done" hijau judul="Tidak ada yang berkasbon" teks="Semua kasbon pelanggan sudah lunas." />
            ) : (
              <Kosong ikon="call-outline" hijau judul="Semua punya nomor HP" teks="Setiap pelanggan sudah dicatat nomornya." />
            )}

            {pelangganUmum && filter === 'SEMUA' && !kata && (
              <View style={gaya.umum}>
                <Ionicons name="information-circle-outline" size={16} color={warna.teksRedup} accessible={false} />
                <Text style={gaya.teksUmum}>
                  Pembeli tunai tanpa nama dicatat otomatis sebagai <Text style={gaya.tebal}>{pelangganUmum.nama}</Text>, jadi tidak perlu ditambahkan di sini.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {data && (
        <View style={[gaya.wadahMelayang, { paddingHorizontal: sisi, bottom: 16 + insets.bottom }]} pointerEvents="box-none">
          <Pressable onPress={() => setFormTerbuka(true)} accessibilityRole="button" style={(s) => [gaya.tombolMelayang, tekan(s)]}>
            <Ionicons name="person-add" size={18} color={warna.putih} accessible={false} />
            <Text style={gaya.teksMelayang}>Pelanggan baru</Text>
          </Pressable>
        </View>
      )}

      {formTerbuka && (
        <LembarPelanggan
          kodeDipakai={new Set((data ?? []).map((p) => p.kode.toUpperCase()))}
          onTutup={tutupForm}
          onTersimpan={(nama) => {
            setFormTerbuka(false);
            if (dariJual) {
              kembali('/faktur/baru');
              return;
            }
            setCari('');
            setFilter('SEMUA');
            setTersimpan(nama);
            segarkanSemua();
          }}
        />
      )}
    </View>
  );
}

// ------------------------------------------------------------------ ringkasan

function KartuRingkas({ jumlah, tanpaNomor, berkasbon, totalSisa }: {
  jumlah: number | null;
  tanpaNomor: number;
  berkasbon: number;
  totalSisa: number;
}) {
  return (
    <View style={gaya.hero}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <View style={gaya.barisLabel}>
        <View style={gaya.ikonHero}>
          <Ionicons name="people-outline" size={18} color={MINT} accessible={false} />
        </View>
        <Text style={gaya.labelHero}>Pelanggan tersimpan</Text>
      </View>
      {jumlah === null ? (
        <Kerangka terang style={gaya.kerangkaJumlah} />
      ) : (
        <Text style={gaya.jumlahHero}>
          {angka(jumlah)} <Text style={gaya.satuanHero}>orang</Text>
        </Text>
      )}
      {(berkasbon > 0 || tanpaNomor > 0) && (
        <View style={gaya.barisPil}>
          {berkasbon > 0 && (
            <Pressable
              onPress={() => router.push('/kasbon')}
              accessibilityRole="button"
              accessibilityLabel={`${berkasbon} pelanggan berkasbon, total ${rupiah(totalSisa)}. Buka halaman Kasbon`}
              style={(s) => [gaya.pil, tekan(s)]}
            >
              <Ionicons name="wallet-outline" size={14} color={MINT} accessible={false} />
              <Text style={gaya.teksPil}>
                {angka(berkasbon)} berkasbon · {rupiah(totalSisa)}
              </Text>
              <Ionicons name="chevron-forward" size={12} color={warna.teksTerang} accessible={false} />
            </Pressable>
          )}
          {tanpaNomor > 0 && (
            <View style={gaya.pil}>
              <Ionicons name="call-outline" size={13} color="#fde68a" accessible={false} />
              <Text style={[gaya.teksPil, { color: '#fde68a' }]}>{angka(tanpaNomor)} tanpa nomor HP</Text>
            </View>
          )}
        </View>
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
        placeholder="Cari nama, nomor HP, atau alamat"
        placeholderTextColor={warna.teksSamar}
        accessibilityLabel="Cari pelanggan"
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
  jumlah: Record<Filter, number>;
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
            accessibilityLabel={`${f.label}, ${jumlah[f.nilai]} pelanggan`}
            style={(s) => [gaya.chip, aktif && gaya.chipAktif, tekan(s)]}
          >
            <Text style={[gaya.teksChip, aktif && gaya.teksChipAktif]}>{f.label}</Text>
            <View style={[gaya.hitungChip, aktif && gaya.hitungChipAktif]}>
              <Text style={[gaya.teksHitung, aktif && gaya.teksHitungAktif]}>{angka(jumlah[f.nilai])}</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ daftar

function BarisPelanggan({ p, sisa, garis }: { p: Pelanggan; sisa: number; garis: boolean }) {
  const nomorWa = nomorWhatsApp(p.telepon);
  const nomorTelepon = p.telepon?.replace(/[^0-9+]/g, '') ?? '';

  const hubungi = () => {
    if (nomorWa) {
      Linking.openURL(tautanWhatsApp('', nomorWa)).catch(() => beritahu('WhatsApp tidak terbuka', 'Pastikan WhatsApp terpasang di perangkat ini.'));
    } else {
      Linking.openURL('tel:' + nomorTelepon).catch(() => beritahu('Telepon tidak terbuka', 'Perangkat ini tidak bisa melakukan panggilan.'));
    }
  };

  return (
    <View style={gaya.wadahBaris}>
      {garis && <View style={gaya.garisBaris} />}
      <Pressable
        onPress={() => router.push(`/kasbon/${p.id}`)}
        accessibilityRole="button"
        accessibilityLabel={[p.nama, p.telepon ?? 'tanpa nomor HP', p.alamat, sisa > 0 ? 'kasbon ' + rupiah(sisa) : null].filter(Boolean).join(', ')}
        accessibilityHint="Buka rincian dan riwayat kasbon"
        style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
      >
        <AvatarPelanggan nama={p.nama} />
        <View style={gaya.tengah}>
          <Text style={gaya.nama} numberOfLines={1}>{p.nama}</Text>
          <Text style={[gaya.sub, !p.telepon && gaya.subSamar]} numberOfLines={1}>{p.telepon ?? 'Belum ada nomor HP'}</Text>
          {p.alamat ? (
            <View style={gaya.barisAlamat}>
              <Ionicons name="location-outline" size={12} color={warna.teksSamar} accessible={false} />
              <Text style={gaya.alamat} numberOfLines={1}>{p.alamat}</Text>
            </View>
          ) : null}
        </View>
        {sisa > 0 && (
          <View style={gaya.kanan}>
            <Text style={gaya.labelSisa}>Kasbon</Text>
            <Text style={gaya.sisa}>{rupiah(sisa)}</Text>
          </View>
        )}
        {!p.telepon && <Ionicons name="chevron-forward" size={16} color={warna.teksSamar} accessible={false} />}
      </Pressable>
      {nomorTelepon !== '' && (
        <Pressable
          onPress={hubungi}
          accessibilityRole="button"
          accessibilityLabel={(nomorWa ? 'Chat WhatsApp ' : 'Telepon ') + p.nama}
          hitSlop={4}
          style={(s) => [gaya.tombolHubungi, !nomorWa && { backgroundColor: warna.utamaMuda }, tekan(s)]}
        >
          <Ionicons name={nomorWa ? 'logo-whatsapp' : 'call-outline'} size={19} color={nomorWa ? warna.hijauTua : warna.utamaTua} accessible={false} />
        </Pressable>
      )}
    </View>
  );
}

function KerangkaDaftar() {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={gaya.baris}>
          {i > 0 && <View style={gaya.garisBaris} />}
          <Kerangka style={gaya.kerangkaAvatar} />
          <View style={gaya.tengah}>
            <Kerangka style={gaya.kerangkaNama} />
            <Kerangka style={gaya.kerangkaSub} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Kosong({ ikon, judul, teks, hijau }: { ikon: NamaIkon; judul: string; teks: string; hijau?: boolean }) {
  return (
    <View style={[gaya.kartu, gaya.kosong]}>
      <View style={[gaya.ikonKosong, hijau && { backgroundColor: warna.hijauMuda }]}>
        <Ionicons name={ikon} size={28} color={hijau ? warna.hijauTua : warna.utamaTua} accessible={false} />
      </View>
      <Text style={gaya.judulKosong}>{judul}</Text>
      <Text style={gaya.teksKosong}>{teks}</Text>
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
  tebal: { fontWeight: '800', color: warna.teksSekunder },

  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  barisLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ikonHero: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  labelHero: { color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  jumlahHero: { color: warna.putih, fontSize: 34, fontWeight: '800', letterSpacing: -1, marginTop: 6, fontVariant: ['tabular-nums'] },
  satuanHero: { color: warna.teksTerang, fontSize: 16, fontWeight: '600', letterSpacing: 0 },
  barisPil: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 7, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  teksPil: { color: warna.putih, fontSize: 12, fontWeight: '700' },

  sukses: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: warna.hijauMuda, borderWidth: 1, borderColor: MINT },
  teksSukses: { flex: 1, minWidth: 0, color: warna.hijauTua, fontSize: 13, fontWeight: '700' },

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

  daftar: { paddingVertical: 4, overflow: 'hidden' },
  wadahBaris: { flexDirection: 'row', alignItems: 'center' },
  baris: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 74, paddingLeft: 14, paddingRight: 10, paddingVertical: 12 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 72, right: 14, height: 1, backgroundColor: warna.garis },
  nama: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  sub: { color: warna.teksRedup, fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] },
  subSamar: { color: warna.teksSamar, fontStyle: 'italic' },
  barisAlamat: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  alamat: { flex: 1, minWidth: 0, color: warna.teksSamar, fontSize: 12 },
  kanan: { alignItems: 'flex-end', gap: 1 },
  labelSisa: { color: warna.teksSamar, fontSize: 11 },
  sisa: { color: warna.merahTua, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tombolHubungi: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginRight: 12, backgroundColor: warna.hijauMuda },

  umum: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 6 },
  teksUmum: { flex: 1, minWidth: 0, color: warna.teksRedup, fontSize: 12, lineHeight: 18 },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },

  wadahMelayang: { position: 'absolute', left: 0, right: 0, width: '100%', maxWidth: 720, marginHorizontal: 'auto', alignItems: 'flex-end' },
  tombolMelayang: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 54,
    paddingHorizontal: 20,
    borderRadius: radius.penuh,
    backgroundColor: warna.utama,
    boxShadow: '0 10px 24px rgba(54, 75, 220, 0.35)',
  },
  teksMelayang: { color: warna.putih, fontSize: 15, fontWeight: '800' },

  kerangkaJumlah: { width: 120, height: 40, marginTop: 8 },
  kerangkaAvatar: { width: 46, height: 46, borderRadius: 23 },
  kerangkaNama: { width: '55%', height: 14 },
  kerangkaSub: { width: '40%', height: 11, marginTop: 8 },
});
