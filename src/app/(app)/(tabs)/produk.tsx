import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Kerangka } from '@/components/Kerangka';
import { DeretChip, Galat, JudulBagian, Kartu, KepalaLayar, Kosong, Layar, Lencana, Memuat, Pencarian, Tombol, type NamaIkon } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { angka, rupiah } from '@/lib/format';
import { tampilkanBilahSamping } from '@/lib/navigasi';
import { nada, radius, warna, type Nada } from '@/lib/theme';
import type { Deposit, JenisProduk, Produk } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Filter = 'SEMUA' | JenisProduk | 'NONAKTIF';

const PILIHAN: { nilai: Filter; label: string }[] = [
  { nilai: 'SEMUA', label: 'Semua' },
  { nilai: 'ELEKTRIK', label: 'Elektrik' },
  { nilai: 'FISIK', label: 'Barang' },
  { nilai: 'JASA', label: 'Jasa' },
];

const JENIS: Record<JenisProduk, { ikon: NamaIkon; skema: Nada }> = {
  ELEKTRIK: { ikon: 'phone-portrait-outline', skema: 'biru' },
  FISIK: { ikon: 'cube-outline', skema: 'kuning' },
  JASA: { ikon: 'construct-outline', skema: 'ungu' },
};

const MINT = '#a7f3d0';
const STOK_MENIPIS = 5;
const TANPA_KATEGORI = 'Tanpa kategori';

export default function TabProduk() {
  const { width, fontScale } = useWindowDimensions();
  const ponsel = !tampilkanBilahSamping(width);
  const sempit = width < 365;
  const tumpuk = ponsel && (sempit || fontScale > 1.25);
  const produk = useApi<Produk[]>('/penjualan/produk');
  const deposit = useApi<Deposit>('/penjualan/deposit');
  const [filter, setFilter] = useState<Filter>('SEMUA');
  const [cari, setCari] = useState('');

  const segarkan = () => {
    produk.segarkan();
    deposit.segarkan();
  };
  const tambahProduk = () => router.push('/produk/form');
  const manajer = !!useAuth().pengguna?.manajer;

  const { kelompok, aktif, nonaktif, menipis, ditampilkan } = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    const kategori = new Map<string, Produk[]>();
    let aktif = 0;
    let nonaktif = 0;
    let menipis = 0;
    let ditampilkan = 0;

    for (const p of produk.data ?? []) {
      if (p.aktif) {
        aktif++;
        if (p.berstok && p.stok <= STOK_MENIPIS) menipis++;
      } else {
        nonaktif++;
      }

      if (kata && ![p.kode, p.nama, p.kategori ?? ''].some((t) => t.toLowerCase().includes(kata))) continue;

      if (filter === 'NONAKTIF' ? p.aktif : !p.aktif || (filter !== 'SEMUA' && p.jenis !== filter)) continue;
      const kunci = p.kategori || TANPA_KATEGORI;
      const daftar = kategori.get(kunci);
      if (daftar) daftar.push(p);
      else kategori.set(kunci, [p]);
      ditampilkan++;
    }

    const kelompok = [...kategori].sort(([a], [b]) =>
      a === TANPA_KATEGORI ? 1 : b === TANPA_KATEGORI ? -1 : a.localeCompare(b),
    );
    return { kelompok, aktif, nonaktif, menipis, ditampilkan };
  }, [produk.data, filter, cari]);

  const pilihan = nonaktif > 0 || filter === 'NONAKTIF'
    ? [...PILIHAN, { nilai: 'NONAKTIF' as const, label: ponsel ? 'Nonaktif' : 'Nonaktif (' + angka(nonaktif) + ')' }]
    : PILIHAN;
  const kontrol = (
    <View style={[gaya.kontrol, ponsel && gaya.kontrolPonsel]}>
      <Pencarian
        nilai={cari}
        onUbah={setCari}
        label="Cari produk"
        placeholder={ponsel ? 'Cari produk' : 'Cari nama, kode, atau kategori'}
        ringkas={ponsel}
      />
      <DeretChip nilai={filter} onUbah={setFilter} pilihan={pilihan} terkelompok={ponsel} />
    </View>
  );
  const isiKatalog = kelompok.map(([kategori, daftar]) => {
    const baris = daftar.map((p, i) => <BarisProduk key={p.id} p={p} garis={i > 0} ponsel={ponsel} tumpuk={tumpuk} />);
    return ponsel ? (
      <View key={kategori}>
        <View style={gaya.kategori}>
          <Text accessibilityRole="header" aria-level={3} style={gaya.namaKategori}>{kategori}</Text>
        </View>
        <View style={gaya.isiKategori}>{baris}</View>
      </View>
    ) : (
      <View key={kategori} style={gaya.kelompok}>
        <JudulBagian>{kategori} · {daftar.length}</JudulBagian>
        <Kartu style={gaya.daftar}>{baris}</Kartu>
      </View>
    );
  });

  return (
    <Layar onRefresh={segarkan} menyegarkan={produk.menyegarkan || deposit.menyegarkan}>
      <View style={[gaya.isi, ponsel && gaya.isiPonsel, sempit && gaya.isiSempit]}>
        {ponsel ? (
          <View style={gaya.kepala}>
            <View style={gaya.identitasProduk}>
              <Text accessibilityRole="header" style={[gaya.judul, sempit && gaya.judulSempit]}>Produk</Text>
              {produk.data && (
                <Text style={gaya.statusKatalog}>
                  {angka(aktif)} produk aktif
                  {menipis > 0 && <Text style={gaya.peringatan}> · {angka(menipis)} stok menipis</Text>}
                </Text>
              )}
            </View>
            {manajer && (
              <Pressable
                onPress={tambahProduk}
                accessibilityRole="button"
                accessibilityLabel="Tambah produk"
                style={({ pressed }) => [gaya.tambah, pressed && gaya.ditekan]}
              >
                <Ionicons name="add" size={19} color={warna.putih} accessible={false} />
                <Text style={gaya.labelTambah}>Tambah</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <KepalaLayar judul="Produk & saldo" aksi={manajer && <Tombol judul="Tambah produk" ikon="add" onPress={tambahProduk} />} />
        )}

        <SaldoDeposit
          saldo={deposit.data?.saldo ?? null}
          memuat={deposit.memuat || deposit.menyegarkan}
          ponsel={ponsel}
        />

        {ponsel ? (
          <Kartu style={gaya.katalogPonsel}>
            <View style={gaya.alatKatalog}>
              <View style={gaya.kepalaKatalog}>
                <Text accessibilityRole="header" aria-level={2} style={gaya.judulKatalog}>Katalog produk</Text>
                {produk.data && (
                  <Text accessibilityLiveRegion="polite" style={gaya.jumlahKatalog}>{angka(ditampilkan)} produk</Text>
                )}
              </View>
              {kontrol}
            </View>
            {produk.memuat ? <KerangkaKatalog /> : isiKatalog}
          </Kartu>
        ) : (
          <>
            {kontrol}
            {produk.memuat ? <Memuat /> : isiKatalog}
          </>
        )}

        {!produk.memuat && kelompok.length === 0 && (
          produk.galat && !produk.data ? (
            <Galat galat={produk.galat} onUlang={produk.segarkan} />
          ) : produk.data?.length === 0 ? (
            <Kosong
              ikon="cube-outline"
              judul="Belum ada produk"
              teks={manajer ? 'Tambahkan barang, produk elektrik, atau jasa untuk mulai berjualan.' : 'Minta manajer menambahkan produk yang dijual dulu.'}
            />
          ) : (
            <Kosong ikon="search-outline" judul="Tidak ada produk yang cocok" teks="Coba kata kunci atau jenis produk lain." />
          )
        )}
      </View>
    </Layar>
  );
}

function SaldoDeposit({ saldo, memuat, ponsel }: {
  saldo: number | null;
  memuat: boolean;
  ponsel: boolean;
}) {
  const nominal = saldo === null ? (memuat ? 'Memuat saldo' : 'Saldo belum tersedia') : rupiah(saldo);
  const bukaDeposit = () => router.push('/deposit');
  const ajakan = useAuth().pengguna?.manajer ? 'Isi saldo' : 'Riwayat';

  if (!ponsel) {
    return (
      <Pressable accessibilityRole="button" onPress={bukaDeposit} style={({ pressed }) => [gaya.depositDesktop, pressed && gaya.redup]}>
        <View style={gaya.ikonDeposit}>
          <Ionicons name="phone-portrait-outline" size={22} color={warna.putih} accessible={false} />
        </View>
        <View style={gaya.teksDeposit}>
          <Text style={gaya.labelDeposit}>Saldo deposit</Text>
          <Text style={gaya.nilaiDesktop} numberOfLines={1} adjustsFontSizeToFit>{saldo === null && memuat ? '…' : nominal}</Text>
        </View>
        <View style={gaya.isiDeposit}>
          <Text style={gaya.labelIsi}>{ajakan}</Text>
          <Ionicons name="arrow-forward-outline" size={17} color={warna.utamaLembut} accessible={false} />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Saldo deposit, ' + nominal + ', ' + ajakan.toLowerCase()}
      onPress={bukaDeposit}
      style={({ pressed }) => [gaya.depositPonsel, pressed && gaya.redup]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, gaya.hiasan]}>
        <View style={gaya.lingkaran} />
      </View>
      <View style={gaya.teksDeposit}>
        <Text style={gaya.labelDeposit}>Saldo deposit</Text>
        {saldo === null && memuat ? (
          <Kerangka terang style={gaya.kerangkaSaldo} />
        ) : (
          <Text
            style={[gaya.nilaiSaldo, saldo === null && gaya.saldoGalat]}
            numberOfLines={saldo === null ? undefined : 1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
          >
            {nominal}
          </Text>
        )}
      </View>
      <View style={[gaya.isiDeposit, gaya.pilIsi]}>
        <Text style={gaya.teksPilIsi}>{ajakan}</Text>
        <Ionicons name="arrow-forward" size={15} color={warna.navyGelap} accessible={false} />
      </View>
    </Pressable>
  );
}

function KerangkaKatalog() {
  return (
    <View style={gaya.isiKategori}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[gaya.kerangkaBaris, i > 0 && gaya.garisAtas]}>
          <Kerangka style={gaya.ikonProduk} />
          <View style={gaya.infoProduk}>
            <Kerangka style={gaya.kerangkaNama} />
            <Kerangka style={gaya.kerangkaKode} />
          </View>
          <Kerangka style={gaya.kerangkaHarga} />
        </View>
      ))}
    </View>
  );
}

function BarisProduk({ p, garis, ponsel, tumpuk }: { p: Produk; garis: boolean; ponsel: boolean; tumpuk: boolean }) {
  const { ikon, skema } = JENIS[p.jenis];
  const manajer = !!useAuth().pengguna?.manajer;
  const warnaIkon = nada[skema];
  const stokHabis = p.stok <= 0;
  const stokRendah = p.berstok && p.stok <= STOK_MENIPIS;
  const bisaTambahStok = p.berstok && p.aktif;
  const status = p.berstok
    ? (stokHabis ? 'Stok habis' : 'Stok ' + angka(p.stok) + ' ' + (p.satuan ?? 'pcs'))
    : p.jenisLabel;
  const harga = rupiah(p.hargaJual);
  const laba = 'Laba ' + rupiah(p.laba);

  return (
    <View style={[gaya.baris, garis && gaya.garisAtas]}>
      <Pressable
        onPress={() => router.push({ pathname: '/produk/form', params: { id: String(p.id) } })}
        disabled={!manajer}
        accessibilityRole={manajer ? 'button' : undefined}
        accessibilityLabel={ponsel ? [p.nama, status, p.aktif ? null : 'Nonaktif', p.kode, harga, laba].filter(Boolean).join(', ') : undefined}
        accessibilityHint={manajer ? 'Ubah produk' : undefined}
        style={({ pressed }) => [gaya.produk, ponsel && gaya.produkPonsel, pressed && gaya.redup]}
      >
        {ponsel && (
          <View style={[gaya.ikonProduk, { backgroundColor: warnaIkon.latar }, !p.aktif && gaya.redup]}>
            <Ionicons name={ikon} size={21} color={warnaIkon.teks} accessible={false} />
          </View>
        )}
        <View style={[gaya.rincianProduk, tumpuk && gaya.rincianTumpuk]}>
          <View style={gaya.infoProduk}>
            <Text style={[gaya.nama, ponsel && gaya.namaPonsel, !p.aktif && gaya.nonaktif]} numberOfLines={ponsel && !tumpuk ? 2 : undefined}>{p.nama}</Text>
            <View style={gaya.labelProduk}>
              {ponsel && <Text style={gaya.kode}>{p.kode}</Text>}
              {ponsel && !stokRendah ? (
                <Text style={gaya.kode}>· {status}</Text>
              ) : (
                <Lencana
                  teks={status}
                  nadaWarna={p.berstok ? (stokHabis ? 'merah' : stokRendah ? 'kuning' : 'netral') : skema}
                />
              )}
              {!p.aktif && <Lencana teks="Nonaktif" />}
              {!ponsel && <Text style={gaya.kode}>{p.kode}</Text>}
            </View>
          </View>
          <View style={[gaya.hargaProduk, tumpuk && gaya.hargaTumpuk]}>
            <Text style={gaya.harga}>{harga}</Text>
            <Text style={[gaya.laba, ponsel && (p.laba < 0 ? gaya.labaRugi : gaya.labaPositif)]}>{laba}</Text>
          </View>
        </View>
        {ponsel && manajer && !bisaTambahStok && (
          <View style={gaya.penunjukProduk}>
            <Ionicons name="chevron-forward" size={16} color={warna.teksSamar} accessible={false} />
          </View>
        )}
      </Pressable>
      {bisaTambahStok && (
        <Pressable
          onPress={() => router.push({ pathname: '/produk/stok', params: { id: String(p.id) } })}
          accessibilityRole="button"
          accessibilityLabel={'Tambah stok ' + p.nama}
          style={({ pressed }) => [gaya.tombolStok, ponsel && gaya.tombolStokPonsel, pressed && gaya.ditekan]}
        >
          <Ionicons name="add" size={20} color={warna.utamaTua} accessible={false} />
        </Pressable>
      )}
    </View>
  );
}

const gaya = StyleSheet.create({
  isi: { width: '100%', alignSelf: 'center', gap: 20 },
  isiPonsel: { maxWidth: 720, gap: 14 },
  isiSempit: { gap: 12 },
  kepala: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identitasProduk: { flex: 1, minWidth: 0, gap: 2 },
  judul: { color: warna.teks, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  judulSempit: { fontSize: 24 },
  statusKatalog: { color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
  peringatan: { color: warna.kuningTua },
  tambah: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.penuh, backgroundColor: warna.utama },
  labelTambah: { color: warna.putih, fontSize: 13, fontWeight: '800' },
  ditekan: { transform: [{ scale: 0.97 }], opacity: 0.85 },

  depositDesktop: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: warna.navy, borderRadius: radius.xl, padding: 19 },
  ikonDeposit: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: warna.navyMuda, alignItems: 'center', justifyContent: 'center' },
  teksDeposit: { flex: 1, minWidth: 0 },
  labelDeposit: { flexShrink: 1, color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilaiDesktop: { color: warna.putih, fontSize: 25, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  isiDeposit: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  labelIsi: { color: warna.utamaLembut, fontSize: 13, fontWeight: '700' },

  depositPonsel: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 83, paddingHorizontal: 15, paddingVertical: 11, backgroundColor: warna.navyGelap, borderRadius: 22 },
  hiasan: { overflow: 'hidden', borderRadius: 22 },
  lingkaran: { position: 'absolute', width: 150, height: 150, borderRadius: radius.penuh, top: -75, right: -35, backgroundColor: 'rgba(54, 75, 220, 0.37)' },
  pilIsi: { minHeight: 36, paddingHorizontal: 10, borderRadius: radius.penuh, backgroundColor: MINT },
  teksPilIsi: { color: warna.navyGelap, fontSize: 12, fontWeight: '800' },
  nilaiSaldo: { color: warna.putih, fontSize: 28, fontWeight: '800', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  saldoGalat: { color: warna.teksTerang, fontSize: 15, letterSpacing: 0, paddingTop: 3 },
  kerangkaSaldo: { width: '70%', maxWidth: 154, height: 27, marginVertical: 4 },

  kontrol: { gap: 20 },
  kontrolPonsel: { gap: 8 },
  katalogPonsel: { padding: 0, overflow: 'hidden', borderRadius: 22, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  alatKatalog: { gap: 10, padding: 13 },
  kepalaKatalog: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  judulKatalog: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  jumlahKatalog: { color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
  kelompok: { gap: 8 },
  kategori: { paddingHorizontal: 13, paddingVertical: 7, backgroundColor: warna.latarLembut, borderTopWidth: 1, borderBottomWidth: 1, borderColor: warna.garis },
  namaKategori: { flexShrink: 1, color: warna.teksSekunder, fontSize: 13, fontWeight: '800' },
  isiKategori: { paddingHorizontal: 13 },
  daftar: { paddingVertical: 2 },

  baris: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  garisAtas: { borderTopWidth: 1, borderTopColor: warna.garis },
  produk: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingVertical: 12 },
  produkPonsel: { minHeight: 68, paddingVertical: 10 },
  ikonProduk: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rincianProduk: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  rincianTumpuk: { flexDirection: 'column', alignItems: 'stretch', gap: 5 },
  infoProduk: { flex: 1, minWidth: 0, gap: 4 },
  labelProduk: { flexDirection: 'row', columnGap: 5, rowGap: 3, alignItems: 'center', flexWrap: 'wrap' },
  hargaProduk: { alignItems: 'flex-end', gap: 3, maxWidth: '48%' },
  hargaTumpuk: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, maxWidth: '100%' },
  nama: { fontSize: 15, fontWeight: '600', color: warna.teks },
  namaPonsel: { fontWeight: '700' },
  nonaktif: { color: warna.teksRedup },
  kode: { fontSize: 11, color: warna.teksRedup },
  harga: { fontSize: 15, fontWeight: '800', color: warna.teks, fontVariant: ['tabular-nums'] },
  laba: { fontSize: 12, color: warna.teksRedup, fontVariant: ['tabular-nums'] },
  labaPositif: { color: warna.hijauTua, fontWeight: '600' },
  labaRugi: { color: warna.merahTua, fontWeight: '600' },
  tombolStok: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: warna.utamaMuda, alignItems: 'center', justifyContent: 'center' },
  tombolStokPonsel: { borderRadius: radius.penuh },
  penunjukProduk: { width: 44, alignItems: 'center', justifyContent: 'center' },
  redup: { opacity: 0.68 },
  kerangkaBaris: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 9 },
  kerangkaNama: { width: '70%', height: 15 },
  kerangkaKode: { width: '43%', height: 12, marginTop: 3 },
  kerangkaHarga: { width: 60, height: 15 },
});
