import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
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

import { AvatarPelanggan } from '@/components/AvatarPelanggan';
import { Kerangka } from '@/components/Kerangka';
import { Galat } from '@/components/ui';
import { beritahu } from '@/lib/dialog';
import { angka, rupiah, tanggal } from '@/lib/format';
import { bacaNamaToko, NAMA_TOKO_BAWAAN, nomorWhatsApp, pesanTagihan, tautanWhatsApp } from '@/lib/struk';
import { radius, warna } from '@/lib/theme';
import type { DaftarKasbon, RingkasKasbon } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Filter = 'BELUM' | 'LUNAS' | 'SEMUA';

const FILTER: { nilai: Filter; label: string }[] = [
  { nilai: 'BELUM', label: 'Belum lunas' },
  { nilai: 'LUNAS', label: 'Lunas' },
  { nilai: 'SEMUA', label: 'Semua' },
];

/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
/** Kolom cari baru muncul bila pelanggan sudah cukup banyak untuk perlu dicari. */
const BATAS_CARI = 6;

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function cocokFilter(r: RingkasKasbon, filter: Filter): boolean {
  return filter === 'SEMUA' || (filter === 'BELUM' ? r.sisa > 0 : r.sisa <= 0);
}

export default function TabKasbon() {
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { data, galat, memuat, menyegarkan, segarkan } = useApi<DaftarKasbon>('/penjualan/kasbon');
  const [filter, setFilter] = useState<Filter>('BELUM');
  const [cari, setCari] = useState('');
  const [namaToko, setNamaToko] = useState(NAMA_TOKO_BAWAAN);

  useEffect(() => {
    bacaNamaToko().then(setNamaToko);
  }, []);

  const semua = data?.pelanggan ?? [];
  const kata = cari.trim().toLowerCase();
  const cocok = semua.filter(({ pelanggan: p }) =>
    !kata || [p.nama, p.kode, p.telepon].some((nilai) => nilai?.toLowerCase().includes(kata)),
  );
  const jumlah = Object.fromEntries(FILTER.map(({ nilai }) => [nilai, cocok.filter((r) => cocokFilter(r, nilai)).length])) as Record<Filter, number>;
  const daftar = cocok
    .filter((r) => cocokFilter(r, filter))
    .sort((a, b) => b.sisa - a.sisa || a.pelanggan.nama.localeCompare(b.pelanggan.nama));

  const tagih = (r: RingkasKasbon) => {
    Linking.openURL(tautanWhatsApp(pesanTagihan(r.pelanggan.nama, r.sisa, namaToko), nomorWhatsApp(r.pelanggan.telepon))).catch(() =>
      beritahu('WhatsApp tidak terbuka', 'Pastikan WhatsApp terpasang di perangkat ini.'),
    );
  };

  return (
    <ScrollView
      style={gaya.layar}
      contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <View style={gaya.kepala}>
        <View style={gaya.judulKepala}>
          <Text accessibilityRole="header" style={gaya.judul}>Kasbon</Text>
          <Text style={gaya.subjudul}>Utang pelanggan di toko</Text>
        </View>
        <Pressable
          onPress={() => router.push('/pelanggan')}
          accessibilityRole="button"
          accessibilityLabel="Kelola pelanggan"
          style={(s) => [gaya.tombolPelanggan, tekan(s)]}
        >
          <Ionicons name="people-outline" size={18} color={warna.utamaTua} accessible={false} />
          <Text style={gaya.teksPelanggan}>Pelanggan</Text>
        </Pressable>
      </View>

      <KartuTotal data={data} />

      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <>
          <View style={gaya.bagian}>
            {semua.length >= BATAS_CARI && <KolomCari nilai={cari} onUbah={setCari} />}
            <DeretFilter nilai={filter} onUbah={setFilter} jumlah={data ? jumlah : null} sisi={sisi} />
          </View>

          {memuat || !data ? (
            <KerangkaDaftar />
          ) : daftar.length > 0 ? (
            <View style={[gaya.kartu, gaya.daftar]}>
              {daftar.map((r, i) => (
                <BarisPelanggan key={r.pelanggan.id} r={r} garis={i > 0} onTagih={() => tagih(r)} />
              ))}
            </View>
          ) : semua.length === 0 ? (
            <Kosong
              ikon="wallet-outline"
              judul="Belum ada kasbon"
              teks="Kasbon tercatat saat menjual dengan cara bayar Kasbon atas nama pelanggan."
            />
          ) : kata ? (
            <Kosong ikon="search-outline" judul="Pelanggan tidak ditemukan" teks="Coba cari dengan nama, kode, atau nomor HP lain." />
          ) : filter === 'BELUM' ? (
            <Kosong ikon="checkmark-done" warnaIkon="hijau" judul="Semua kasbon sudah lunas" teks="Tidak ada pelanggan yang masih berutang." />
          ) : (
            <Kosong ikon="wallet-outline" judul="Belum ada yang lunas" teks="Pelanggan yang sudah melunasi kasbon akan muncul di sini." />
          )}

          <View style={gaya.petunjuk}>
            <Ionicons name="information-circle-outline" size={16} color={warna.teksRedup} accessible={false} />
            <Text style={gaya.teksPetunjuk}>
              Kasbon baru dicatat dari tombol <Text style={gaya.tebal}>Jual</Text> dengan cara bayar Kasbon. Pembayaran dicatat dari halaman pelanggan.
            </Text>
          </View>
        </>
      )}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ kartu total

function KartuTotal({ data }: { data: DaftarKasbon | null }) {
  const totalKasbon = data?.pelanggan.reduce((n, r) => n + r.totalKasbon, 0) ?? 0;
  const totalBayar = data?.pelanggan.reduce((n, r) => n + r.totalBayar, 0) ?? 0;
  const persen = totalKasbon > 0 ? Math.min(100, Math.round((totalBayar / totalKasbon) * 100)) : 0;

  return (
    <View style={gaya.kartuTotal}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <View style={gaya.barisLabel}>
        <View style={gaya.ikonTotal}>
          <Ionicons name="wallet-outline" size={18} color={MINT} accessible={false} />
        </View>
        <Text style={gaya.labelTotal}>Total belum dibayar</Text>
      </View>
      {data ? (
        <Text style={gaya.nilaiTotal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rupiah(data.totalSisa)}</Text>
      ) : (
        <Kerangka terang style={gaya.kerangkaTotal} />
      )}

      {data && totalKasbon > 0 && (
        <View style={gaya.progresTotal}>
          <View style={gaya.relProgres} accessible accessibilityLabel={`Sudah dibayar ${persen} persen`}>
            <View style={[gaya.isiProgres, { width: `${Math.max(persen, 2)}%` }]} />
          </View>
          <Text style={gaya.teksProgres}>
            Sudah dibayar <Text style={gaya.tebalTerang}>{rupiah(totalBayar)}</Text> dari {rupiah(totalKasbon)}
          </Text>
        </View>
      )}

      <View style={gaya.barisPil}>
        {data ? (
          <View style={[gaya.pil, data.jumlahBerutang === 0 && gaya.pilLunas]}>
            <Ionicons name={data.jumlahBerutang > 0 ? 'people-outline' : 'checkmark-circle'} size={14} color={data.jumlahBerutang > 0 ? warna.putih : MINT} accessible={false} />
            <Text style={[gaya.teksPil, data.jumlahBerutang === 0 && { color: MINT }]}>
              {data.jumlahBerutang > 0 ? `${angka(data.jumlahBerutang)} pelanggan masih berutang` : 'Semua kasbon lunas'}
            </Text>
          </View>
        ) : (
          <Kerangka terang style={gaya.kerangkaPil} />
        )}
      </View>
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
        placeholder="Cari nama atau nomor HP pelanggan"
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
            accessibilityLabel={f.label + (jumlah ? ', ' + jumlah[f.nilai] + ' pelanggan' : '')}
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

function BarisPelanggan({ r, garis, onTagih }: { r: RingkasKasbon; garis: boolean; onTagih: () => void }) {
  const lunas = r.sisa <= 0;
  const persen = r.totalKasbon > 0 ? Math.min(100, (r.totalBayar / r.totalKasbon) * 100) : 0;
  const sub = r.terakhir ? 'Terakhir kasbon ' + tanggal(r.terakhir) : r.pelanggan.kode;

  return (
    <View style={gaya.wadahBaris}>
      {garis && <View style={gaya.garisBaris} />}
      <Pressable
        onPress={() => router.push(`/kasbon/${r.pelanggan.id}`)}
        accessibilityRole="button"
        accessibilityLabel={[r.pelanggan.nama, lunas ? 'lunas' : 'sisa ' + rupiah(r.sisa), sub].join(', ')}
        accessibilityHint="Buka rincian dan catat pembayaran"
        style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
      >
        <AvatarPelanggan nama={r.pelanggan.nama} />
        <View style={gaya.tengahBaris}>
          <Text style={gaya.nama} numberOfLines={1}>{r.pelanggan.nama}</Text>
          <Text style={gaya.sub} numberOfLines={1}>{sub}</Text>
          {!lunas && r.totalBayar > 0 && (
            <View style={gaya.relProgresKecil}>
              <View style={[gaya.isiProgresKecil, { width: `${Math.max(persen, 4)}%` }]} />
            </View>
          )}
        </View>
        <View style={gaya.kananBaris}>
          {lunas ? (
            <View style={gaya.pilLunasBaris}>
              <Ionicons name="checkmark-circle" size={13} color={warna.hijauTua} accessible={false} />
              <Text style={gaya.teksLunasBaris}>Lunas</Text>
            </View>
          ) : (
            <>
              <Text style={gaya.sisa}>{rupiah(r.sisa)}</Text>
              <Text style={gaya.dari}>dari {rupiah(r.totalKasbon)}</Text>
            </>
          )}
        </View>
      </Pressable>
      {!lunas && (
        <Pressable
          onPress={onTagih}
          accessibilityRole="button"
          accessibilityLabel={'Tagih ' + r.pelanggan.nama + ' lewat WhatsApp'}
          hitSlop={4}
          style={(s) => [gaya.tombolWa, tekan(s)]}
        >
          <Ionicons name="logo-whatsapp" size={19} color={warna.hijauTua} accessible={false} />
        </Pressable>
      )}
    </View>
  );
}

function KerangkaDaftar() {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={gaya.baris}>
          {i > 0 && <View style={gaya.garisBaris} />}
          <Kerangka style={gaya.kerangkaAvatar} />
          <View style={gaya.tengahBaris}>
            <Kerangka style={gaya.kerangkaNama} />
            <Kerangka style={gaya.kerangkaSub} />
          </View>
          <Kerangka style={gaya.kerangkaSisa} />
        </View>
      ))}
    </View>
  );
}

function Kosong({ ikon, judul, teks, warnaIkon }: {
  ikon: 'wallet-outline' | 'search-outline' | 'checkmark-done';
  judul: string;
  teks: string;
  warnaIkon?: 'hijau';
}) {
  const hijau = warnaIkon === 'hijau';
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
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 18, paddingBottom: 32, gap: 18 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },
  tebal: { fontWeight: '800', color: warna.teksSekunder },

  kepala: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  judulKepala: { flex: 1, minWidth: 0, gap: 2 },
  judul: { color: warna.teks, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  subjudul: { color: warna.teksRedup, fontSize: 13, fontWeight: '600' },
  tombolPelanggan: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksPelanggan: { color: warna.utamaTua, fontSize: 13, fontWeight: '800' },

  kartuTotal: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18, gap: 4 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70, backgroundColor: 'rgba(109, 40, 217, 0.5)' },
  barisLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ikonTotal: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  labelTotal: { color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilaiTotal: { color: warna.putih, fontSize: 34, fontWeight: '800', letterSpacing: -1, marginTop: 6, fontVariant: ['tabular-nums'] },
  progresTotal: { gap: 7, marginTop: 10 },
  relProgres: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255, 255, 255, 0.12)', overflow: 'hidden' },
  isiProgres: { height: '100%', borderRadius: 4, backgroundColor: MINT },
  teksProgres: { color: warna.teksTerang, fontSize: 12 },
  tebalTerang: { color: warna.putih, fontWeight: '800' },
  barisPil: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  pilLunas: { backgroundColor: 'rgba(167, 243, 208, 0.14)' },
  teksPil: { color: warna.putih, fontSize: 12, fontWeight: '700' },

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
  baris: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingLeft: 14, paddingRight: 8, paddingVertical: 12 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 72, right: 14, height: 1, backgroundColor: warna.garis },
  tengahBaris: { flex: 1, minWidth: 0, gap: 3 },
  nama: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  sub: { color: warna.teksRedup, fontSize: 12 },
  relProgresKecil: { height: 4, borderRadius: 2, backgroundColor: warna.latar, overflow: 'hidden', marginTop: 3, maxWidth: 140 },
  isiProgresKecil: { height: '100%', borderRadius: 2, backgroundColor: warna.hijau },
  kananBaris: { alignItems: 'flex-end', gap: 2, maxWidth: '40%' },
  sisa: { color: warna.merahTua, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right' },
  dari: { color: warna.teksSamar, fontSize: 11, fontVariant: ['tabular-nums'], textAlign: 'right' },
  pilLunasBaris: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.penuh, backgroundColor: warna.hijauMuda },
  teksLunasBaris: { color: warna.hijauTua, fontSize: 12, fontWeight: '800' },
  tombolWa: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: warna.hijauMuda },

  petunjuk: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 6 },
  teksPetunjuk: { flex: 1, minWidth: 0, color: warna.teksRedup, fontSize: 12, lineHeight: 18 },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },

  kerangkaTotal: { width: 190, height: 40, marginTop: 8 },
  kerangkaPil: { width: 170, height: 28, borderRadius: radius.penuh },
  kerangkaAvatar: { width: 46, height: 46, borderRadius: 23 },
  kerangkaNama: { width: '60%', height: 14 },
  kerangkaSub: { width: '40%', height: 11, marginTop: 6 },
  kerangkaSisa: { width: 70, height: 16 },
});
