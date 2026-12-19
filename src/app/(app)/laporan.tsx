import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PitaGalat } from '@/components/FormUang';
import { BandingHero, CatatanHero, DeretPil, KartuHero, KORAL, MINT, PilHero } from '@/components/KartuHero';
import { Kerangka } from '@/components/Kerangka';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { Galat, type NamaIkon } from '@/components/ui';
import { angka, rupiah } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import { usePeriodeAktif } from '@/lib/periode';
import { nada, warna, type Nada } from '@/lib/theme';
import type { Laporan, NilaiAkun } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Jenis = 'laba-rugi' | 'neraca' | 'modal';

const JENIS: readonly { nilai: Jenis; label: string; ikon: NamaIkon; judulHero: string }[] = [
  { nilai: 'laba-rugi', label: 'Laba rugi', ikon: 'stats-chart-outline', judulHero: 'Laba bersih' },
  { nilai: 'neraca', label: 'Neraca', ikon: 'scale-outline', judulHero: 'Total aset' },
  { nilai: 'modal', label: 'Modal', ikon: 'person-outline', judulHero: 'Modal pemilik' },
];

const LAINNYA: readonly { judul: string; sub: string; ikon: NamaIkon; skema: Nada; rute: Href }[] = [
  { judul: 'Neraca saldo', sub: 'Cek debit dan kredit tiap akun', ikon: 'scale-outline', skema: 'hijau', rute: '/neraca-saldo' },
  { judul: 'Buku besar', sub: 'Mutasi dan saldo berjalan tiap akun', ikon: 'library-outline', skema: 'biru', rute: '/buku-besar' },
];

export default function LaporanKeuangan() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { kueri } = usePeriodeAktif();
  const [jenis, setJenis] = useState<Jenis>('laba-rugi');
  const { data, galat, menyegarkan, segarkan } = useApi<Laporan>('/laporan', kueri);

  return (
    <ScrollView
      style={gaya.layar}
      contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <PemilihPeriode periode={data?.periode} />

      <View style={gaya.tab} accessibilityRole="tablist">
        {JENIS.map((j) => {
          const aktif = j.nilai === jenis;
          return (
            <Pressable
              key={j.nilai}
              onPress={() => setJenis(j.nilai)}
              accessibilityRole="tab"
              accessibilityState={{ selected: aktif }}
              accessibilityLabel={j.label}
              style={({ pressed }) => [gaya.butirTab, aktif && gaya.butirTabAktif, pressed && !aktif && gaya.butirTabDitekan]}
            >
              <Ionicons name={j.ikon} size={16} color={aktif ? MINT : warna.teksRedup} accessible={false} />
              <Text style={[gaya.teksTab, aktif && gaya.teksTabAktif]} numberOfLines={1}>{j.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : !data ? (
        <Memuat jenis={jenis} />
      ) : (
        <>
          {jenis === 'laba-rugi' && <IsiLabaRugi data={data} />}
          {jenis === 'neraca' && <IsiNeraca data={data} />}
          {jenis === 'modal' && <IsiModal data={data} />}
        </>
      )}

      <View style={gaya.bagian}>
        <Text accessibilityRole="header" aria-level={2} style={[gaya.judulBagian, gaya.tepiJudul]}>Periksa lebih rinci</Text>
        <View style={[gaya.kartu, gaya.daftar]}>
          {LAINNYA.map((m, i) => (
            <Pressable
              key={m.judul}
              onPress={() => router.push(m.rute)}
              accessibilityRole="button"
              accessibilityLabel={`${m.judul}. ${m.sub}`}
              style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
            >
              {i > 0 && <View style={gaya.garisBaris} />}
              <Ikon ikon={m.ikon} skema={m.skema} />
              <View style={gaya.tengah}>
                <Text style={gaya.judulBaris}>{m.judul}</Text>
                <Text style={gaya.subBaris}>{m.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={warna.teksSamar} accessible={false} />
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

// ------------------------------------------------------------------ laba rugi

function IsiLabaRugi({ data: { labaRugi: lr, periode } }: { data: Laporan }) {
  const rugi = lr.labaBersih < 0;
  return (
    <>
      <KartuHero
        ikon="stats-chart-outline"
        label={`${rugi ? 'Rugi' : 'Laba'} bersih ${periode.label}`}
        nilai={rupiah(lr.labaBersih)}
        hiasan={lr.kosong ? 'biru' : rugi ? 'merah' : 'hijau'}
      >
        {lr.kosong ? (
          <CatatanHero>Belum ada pendapatan atau beban yang diposting pada bulan ini.</CatatanHero>
        ) : (
          <>
            <DeretPil>
              <PilHero ikon={rugi ? 'trending-down' : 'trending-up'} teks={rugi ? 'Rugi' : 'Untung'} bahaya={rugi} />
              {lr.totalPendapatan > 0 && <PilHero ikon="pie-chart-outline" teks={`Margin ${angka(lr.persenMargin)}%`} />}
            </DeretPil>
            <BandingHero
              baris={[
                { label: 'Pendapatan', teks: rupiah(lr.totalPendapatan), nilai: lr.totalPendapatan, warnaBatang: MINT },
                { label: 'Beban', teks: rupiah(lr.totalBeban), nilai: lr.totalBeban, warnaBatang: KORAL },
              ]}
            />
            <CatatanHero>
              {rugi
                ? `Beban lebih besar ${rupiah(-lr.labaBersih)} daripada pendapatan.`
                : `Dari pendapatan ${rupiah(lr.totalPendapatan)}, tersisa ${rupiah(lr.labaBersih)} setelah dikurangi beban.`}
            </CatatanHero>
          </>
        )}
      </KartuHero>

      <KelompokAkun judul="Pendapatan" total={lr.totalPendapatan} skemaTotal="hijau" akun={lr.pendapatan} kosong="Belum ada pendapatan bulan ini." />
      <KelompokAkun judul="Beban" total={lr.totalBeban} skemaTotal="merah" akun={lr.beban} kosong="Belum ada beban bulan ini." />
    </>
  );
}

// ------------------------------------------------------------------ neraca

function IsiNeraca({ data: { neraca: n, periode } }: { data: Laporan }) {
  return (
    <>
      <KartuHero ikon="scale-outline" label={`Total aset akhir ${periode.label}`} nilai={rupiah(n.totalAset)} hiasan={n.seimbang ? 'biru' : 'merah'}>
        <DeretPil>
          {n.seimbang ? (
            <PilHero ikon="checkmark-circle" teks="Seimbang" />
          ) : (
            <PilHero ikon="warning" teks={`Selisih ${rupiah(Math.abs(n.selisih))}`} bahaya />
          )}
        </DeretPil>
        <BandingHero
          baris={[
            { label: 'Dari utang (kewajiban)', teks: rupiah(n.totalKewajiban), nilai: n.totalKewajiban, warnaBatang: KORAL },
            { label: 'Dari pemilik (ekuitas)', teks: rupiah(n.totalEkuitas), nilai: n.totalEkuitas, warnaBatang: MINT },
          ]}
        />
        <CatatanHero>Aset adalah semua milik toko. Jumlahnya harus sama dengan utang ditambah modal pemilik.</CatatanHero>
      </KartuHero>

      {!n.seimbang && (
        <PitaGalat>
          {`Aset ${rupiah(n.totalAset)} tidak sama dengan kewajiban dan ekuitas ${rupiah(n.totalKewajibanDanEkuitas)}. Periksa Neraca saldo.`}
        </PitaGalat>
      )}

      <KelompokAkun judul="Aset" total={n.totalAset} skemaTotal="netral" akun={n.aset} kosong="Belum ada aset yang tercatat." />
      <KelompokAkun judul="Kewajiban" total={n.totalKewajiban} skemaTotal="netral" akun={n.kewajiban} kosong="Toko tidak punya utang." />
      <KelompokAkun
        judul="Ekuitas"
        total={n.totalEkuitas}
        skemaTotal="netral"
        akun={n.ekuitas}
        kosong="Belum ada modal yang tercatat."
        tambahan={
          n.labaBerjalan !== 0
            ? {
                judul: n.labaBerjalan < 0 ? 'Rugi berjalan' : 'Laba berjalan',
                sub: 'Pindah ke modal setelah tutup buku',
                nilai: n.labaBerjalan,
              }
            : undefined
        }
      />
    </>
  );
}

// ------------------------------------------------------------------ perubahan modal

function IsiModal({ data: { perubahanModal: m, periode } }: { data: Laporan }) {
  const rugi = m.labaBersih < 0;
  const ditarik = m.setoranModal < 0;
  return (
    <>
      <KartuHero ikon="person-outline" label={`Modal pemilik akhir ${periode.label}`} nilai={rupiah(m.modalAkhir)}>
        <CatatanHero>Hak pemilik atas toko setelah semua utang dikurangkan. Angkanya sama dengan ekuitas di Neraca.</CatatanHero>
      </KartuHero>

      <View style={gaya.bagian}>
        <Text accessibilityRole="header" aria-level={2} style={[gaya.judulBagian, gaya.tepiJudul]}>Perubahan bulan ini</Text>
        <View style={[gaya.kartu, gaya.daftar]}>
          <LangkahModal ikon="flag-outline" skema="netral" judul="Modal awal" sub="Ekuitas di akhir bulan lalu" nilai={rupiah(m.modalAwal)} />
          <LangkahModal
            garis
            ikon={ditarik ? 'remove-circle-outline' : 'add-circle-outline'}
            skema="biru"
            judul={ditarik ? 'Modal ditarik' : 'Setoran modal'}
            sub={ditarik ? 'Diambil langsung dari akun Modal' : 'Uang atau barang dari pemilik'}
            nilai={bertanda(m.setoranModal)}
            warnaNilai={warnaTanda(m.setoranModal)}
          />
          <LangkahModal
            garis
            ikon={rugi ? 'trending-down' : 'trending-up'}
            skema={rugi ? 'merah' : 'hijau'}
            judul={rugi ? 'Rugi bersih' : 'Laba bersih'}
            sub="Pendapatan dikurangi beban"
            nilai={bertanda(m.labaBersih)}
            warnaNilai={warnaTanda(m.labaBersih)}
          />
          <LangkahModal
            garis
            ikon="hand-left-outline"
            skema="kuning"
            judul="Prive"
            sub="Diambil pemilik untuk pribadi"
            nilai={bertanda(-m.prive)}
            warnaNilai={warnaTanda(-m.prive)}
          />
          <View style={gaya.barisTotal}>
            <Text style={gaya.labelTotal}>Modal akhir</Text>
            <Text style={gaya.nilaiTotal}>{rupiah(m.modalAkhir)}</Text>
          </View>
        </View>
      </View>
    </>
  );
}

const bertanda = (n: number) => (n > 0 ? '+' : '') + rupiah(n === 0 ? 0 : n);
const warnaTanda = (n: number) => (n > 0 ? warna.hijauTua : n < 0 ? warna.merahTua : undefined);

function LangkahModal({ ikon, skema, judul, sub, nilai, warnaNilai, garis }: {
  ikon: NamaIkon;
  skema: Nada;
  judul: string;
  sub: string;
  nilai: string;
  warnaNilai?: string;
  garis?: boolean;
}) {
  return (
    <View style={gaya.baris} accessible accessibilityLabel={`${judul}, ${nilai}. ${sub}`}>
      {garis && <View style={gaya.garisBaris} />}
      <Ikon ikon={ikon} skema={skema} />
      <View style={gaya.tengah}>
        <Text style={gaya.judulBaris}>{judul}</Text>
        <Text style={gaya.subBaris}>{sub}</Text>
      </View>
      <Text style={[gaya.jumlah, !!warnaNilai && { color: warnaNilai }]}>{nilai}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ bagian bersama

function Ikon({ ikon, skema }: { ikon: NamaIkon; skema: Nada }) {
  return (
    <View style={[gaya.ikonBaris, { backgroundColor: nada[skema].latar }]}>
      <Ionicons name={ikon} size={20} color={nada[skema].teks} accessible={false} />
    </View>
  );
}

function KelompokAkun({ judul, total, skemaTotal, akun, kosong, tambahan }: {
  judul: string;
  total: number;
  skemaTotal: Nada;
  akun: NilaiAkun[];
  kosong: string;
  /** Baris yang bukan akun, jadi tidak punya buku besar. */
  tambahan?: { judul: string; sub: string; nilai: number };
}) {
  return (
    <View style={gaya.bagian}>
      <View style={[gaya.kepalaBagian, gaya.tepiJudul]}>
        <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>{judul}</Text>
        <Text style={[gaya.totalBagian, { color: total < 0 ? warna.merahTua : nada[skemaTotal].teks }]}>{rupiah(total)}</Text>
      </View>
      <View style={[gaya.kartu, gaya.daftar]}>
        {akun.length === 0 && !tambahan && <Text style={gaya.teksKosong}>{kosong}</Text>}
        {akun.map((a, i) => (
          <BarisAkun key={a.accountId} a={a} total={total} garis={i > 0} />
        ))}
        {tambahan && (
          <View style={gaya.baris} accessible accessibilityLabel={`${tambahan.judul}, ${rupiah(tambahan.nilai)}. ${tambahan.sub}`}>
            {akun.length > 0 && <View style={gaya.garisBaris} />}
            <Ikon ikon={tambahan.nilai < 0 ? 'trending-down' : 'trending-up'} skema={tambahan.nilai < 0 ? 'merah' : 'hijau'} />
            <View style={gaya.tengah}>
              <Text style={gaya.judulBaris}>{tambahan.judul}</Text>
              <Text style={gaya.subBaris}>{tambahan.sub}</Text>
            </View>
            <Text style={[gaya.jumlah, tambahan.nilai < 0 && { color: warna.merahTua }]}>{rupiah(tambahan.nilai)}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function BarisAkun({ a, total, garis }: { a: NilaiAkun; total: number; garis: boolean }) {
  const { ikon, skema } = gayaAkun(a.noReff);
  // Nilai negatif, atau yang melebihi total karena ada pengurang, tidak punya porsi yang masuk akal.
  const persen = a.nilai > 0 && a.nilai <= total ? (a.nilai / total) * 100 : null;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/buku-besar/[akunId]', params: { akunId: String(a.accountId) } })}
      accessibilityRole="button"
      accessibilityLabel={[a.namaReff, `akun ${a.noReff}`, rupiah(a.nilai), persen !== null ? `${Math.round(persen)} persen` : null].filter(Boolean).join(', ')}
      accessibilityHint="Buka buku besar akun ini"
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <Ikon ikon={ikon} skema={skema} />
      <View style={gaya.tengah}>
        <View style={gaya.kepalaAkun}>
          <Text style={[gaya.judulBaris, gaya.namaAkun]} numberOfLines={2}>{a.namaReff}</Text>
          <Text style={[gaya.jumlah, a.nilai < 0 && { color: warna.merahTua }]}>{rupiah(a.nilai)}</Text>
        </View>
        <View style={gaya.kakiAkun}>
          <Text style={gaya.nomorAkun}>{a.kontra ? `${a.noReff} · pengurang` : a.noReff}</Text>
          {persen !== null && (
            <>
              <View style={gaya.rel}>
                <View style={[gaya.isiRel, { width: `${Math.max(2, persen)}%`, backgroundColor: nada[skema].teks }]} />
              </View>
              <Text style={gaya.persen}>{Math.round(persen)}%</Text>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

function Memuat({ jenis }: { jenis: Jenis }): ReactNode {
  const j = JENIS.find((x) => x.nilai === jenis)!;
  return (
    <>
      <KartuHero ikon={j.ikon} label={j.judulHero} nilai={null} />
      <View style={[gaya.kartu, gaya.daftar]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={gaya.baris}>
            {i > 0 && <View style={gaya.garisBaris} />}
            <Kerangka style={gaya.kerangkaIkon} />
            <View style={gaya.tengah}>
              <Kerangka style={gaya.kerangkaJudul} />
              <Kerangka style={gaya.kerangkaSub} />
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, gap: 18 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  tengah: { flex: 1, minWidth: 0 },

  tab: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: 19, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garis },
  butirTab: { flex: 1, minWidth: 0, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4, borderRadius: 14 },
  butirTabAktif: { backgroundColor: warna.navyGelap },
  butirTabDitekan: { backgroundColor: warna.latar },
  teksTab: { flexShrink: 1, color: warna.teksRedup, fontSize: 13, fontWeight: '700' },
  teksTabAktif: { color: warna.putih },

  bagian: { gap: 12 },
  tepiJudul: { paddingHorizontal: 2 },
  kepalaBagian: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  totalBagian: { flexShrink: 1, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },

  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 68, right: 14, height: 1, backgroundColor: warna.garis },
  ikonBaris: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  judulBaris: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  subBaris: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  jumlah: { color: warna.teks, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },

  kepalaAkun: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  namaAkun: { flex: 1, minWidth: 0 },
  kakiAkun: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5 },
  nomorAkun: { minWidth: 26, color: warna.teksRedup, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  rel: { flex: 1, height: 7, borderRadius: 4, backgroundColor: warna.latar, overflow: 'hidden' },
  isiRel: { height: '100%', borderRadius: 4 },
  persen: { width: 36, color: warna.teksRedup, fontSize: 12, fontWeight: '700', textAlign: 'right', fontVariant: ['tabular-nums'] },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', paddingVertical: 20, paddingHorizontal: 16 },

  barisTotal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, margin: 10, marginTop: 4, paddingHorizontal: 14, paddingVertical: 14, borderRadius: 16, backgroundColor: warna.latar },
  labelTotal: { color: warna.teks, fontSize: 15, fontWeight: '800' },
  nilaiTotal: { color: warna.teks, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },

  kerangkaIkon: { width: 42, height: 42, borderRadius: 14 },
  kerangkaJudul: { width: '55%', height: 14 },
  kerangkaSub: { width: '80%', height: 11, marginTop: 7 },
});
