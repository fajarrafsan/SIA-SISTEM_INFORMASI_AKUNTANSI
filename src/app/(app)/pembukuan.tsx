import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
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

import { GrafikTren } from '@/components/GrafikTren';
import { BandingHero, CatatanHero, DeretPil, KartuHero, KORAL, MINT, PilHero } from '@/components/KartuHero';
import { Kerangka } from '@/components/Kerangka';
import { PemilihPeriode } from '@/components/PemilihPeriode';
import { Galat, type NamaIkon } from '@/components/ui';
import { angka, labelHari, rupiah } from '@/lib/format';
import { tampilanJurnal } from '@/lib/gayaJurnal';
import { usePeriodeAktif } from '@/lib/periode';
import { nada, radius, warna, type Nada } from '@/lib/theme';
import type { Dashboard, JurnalRingkas } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const PINTASAN: readonly { label: string; ikon: NamaIkon; skema: Nada; rute: Href }[] = [
  { label: 'Catat jurnal', ikon: 'create-outline', skema: 'ungu', rute: '/jurnal/baru' },
  { label: 'Laporan', ikon: 'bar-chart-outline', skema: 'hijau', rute: '/laporan' },
  { label: 'Buku besar', ikon: 'library-outline', skema: 'biru', rute: '/buku-besar' },
  { label: 'Jual', ikon: 'cart-outline', skema: 'kuning', rute: '/faktur/baru' },
];

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

export default function RingkasanPembukuan() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { kueri } = usePeriodeAktif();
  const { data, galat, menyegarkan, segarkan } = useApi<Dashboard>('/dashboard', kueri);

  return (
    <ScrollView
      style={gaya.layar}
      contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <PemilihPeriode periode={data?.periode} />

      {galat && !data ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <>
          <KartuLaba data={data} />

          <View style={gaya.deretPintasan}>
            {PINTASAN.map((p) => (
              <Pressable
                key={p.label}
                onPress={() => router.push(p.rute)}
                accessibilityRole="button"
                accessibilityLabel={p.label}
                style={(s) => [gaya.pintasan, tekan(s)]}
              >
                <View style={gaya.ikonPintasan}>
                  <Ionicons name={p.ikon} size={22} color={nada[p.skema].teks} accessible={false} />
                </View>
                <Text style={gaya.teksPintasan} numberOfLines={2}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          <Bagian judul="Kondisi buku">
            {data ? <KondisiBuku data={data} /> : <KerangkaDaftar baris={3} />}
          </Bagian>

          <Bagian judul="Tren 6 bulan">
            <View style={[gaya.kartu, gaya.isiGrafik]}>
              {data ? <GrafikTren tren={data.tren} /> : <Kerangka style={gaya.kerangkaGrafik} />}
            </View>
          </Bagian>

          <Bagian
            judul="Jurnal terbaru"
            aksi={
              <Pressable
                onPress={() => router.push('/jurnal')}
                accessibilityRole="button"
                accessibilityLabel="Lihat semua jurnal"
                hitSlop={12}
                style={(s) => [gaya.tautan, tekan(s)]}
              >
                <Text style={gaya.teksTautan}>Lihat semua</Text>
                <Ionicons name="chevron-forward" size={15} color={warna.utamaTua} accessible={false} />
              </Pressable>
            }
          >
            {!data ? (
              <KerangkaDaftar baris={4} />
            ) : data.jurnalTerbaru.length === 0 ? (
              <View style={[gaya.kartu, gaya.kosong]}>
                <View style={gaya.ikonKosong}>
                  <Ionicons name="book-outline" size={28} color={warna.utamaTua} accessible={false} />
                </View>
                <Text style={gaya.judulKosong}>Belum ada jurnal</Text>
                <Text style={gaya.teksKosong}>Belum ada yang tercatat di {data.periode.label}.</Text>
              </View>
            ) : (
              <View style={[gaya.kartu, gaya.daftar]}>
                {data.jurnalTerbaru.map((j, i) => (
                  <BarisJurnal key={j.id} j={j} garis={i > 0} />
                ))}
              </View>
            )}
          </Bagian>
        </>
      )}
    </ScrollView>
  );
}

function Bagian({ judul, aksi, children }: { judul: string; aksi?: ReactNode; children: ReactNode }) {
  return (
    <View style={gaya.bagian}>
      <View style={gaya.kepalaBagian}>
        <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>{judul}</Text>
        {aksi}
      </View>
      {children}
    </View>
  );
}

// ------------------------------------------------------------------ laba

function KartuLaba({ data }: { data: Dashboard | null }) {
  if (!data) return <KartuHero ikon="stats-chart-outline" label="Laba bersih" nilai={null} />;
  const { totalPendapatan, totalBeban, labaBersih, margin, periode } = data;
  const kosong = totalPendapatan === 0 && totalBeban === 0;
  const rugi = labaBersih < 0;
  return (
    <KartuHero
      ikon="stats-chart-outline"
      label={`${rugi ? 'Rugi' : 'Laba'} bersih ${periode.label}`}
      nilai={rupiah(labaBersih)}
      hiasan={kosong ? 'biru' : rugi ? 'merah' : 'hijau'}
    >
      {kosong ? (
        <CatatanHero>Belum ada pendapatan atau beban yang diposting pada bulan ini.</CatatanHero>
      ) : (
        <>
          <DeretPil>
            <PilHero ikon={rugi ? 'trending-down' : 'trending-up'} teks={rugi ? 'Rugi' : 'Untung'} bahaya={rugi} />
            {margin !== null && <PilHero ikon="pie-chart-outline" teks={`Margin ${angka(margin)}%`} />}
          </DeretPil>
          <BandingHero
            baris={[
              { label: 'Pendapatan', teks: rupiah(totalPendapatan), nilai: totalPendapatan, warnaBatang: MINT },
              { label: 'Beban', teks: rupiah(totalBeban), nilai: totalBeban, warnaBatang: KORAL },
            ]}
          />
        </>
      )}
    </KartuHero>
  );
}

// ------------------------------------------------------------------ kondisi

function KondisiBuku({ data }: { data: Dashboard }) {
  const { neracaSaldoSeimbang: seimbang, neracaSaldoDebit: debit, neracaSaldoKredit: kredit, jumlahDraftPeriode: draf, periode } = data;
  const drafLain = data.jumlahDraft - draf;
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      <BarisKondisi
        ikon={seimbang ? 'checkmark-circle' : 'alert-circle'}
        skema={seimbang ? 'hijau' : 'merah'}
        judul={seimbang ? 'Neraca saldo seimbang' : 'Neraca saldo tidak seimbang'}
        sub={seimbang ? `Debit dan kredit sama, ${rupiah(debit)}` : `Debit ${rupiah(debit)}, kredit ${rupiah(kredit)}`}
        rute="/neraca-saldo"
      />
      <BarisKondisi
        garis
        ikon={draf > 0 ? 'time' : 'checkmark-circle'}
        skema={draf > 0 ? 'kuning' : 'hijau'}
        judul={draf > 0 ? `${angka(draf)} jurnal masih draf` : 'Tidak ada jurnal draf'}
        sub={
          draf > 0
            ? 'Belum dihitung di laporan sampai diposting'
            : drafLain > 0
              ? `Ada ${angka(drafLain)} draf di bulan lain`
              : 'Semua jurnal sudah diposting'
        }
        rute={draf > 0 ? '/jurnal?saring=draf' : '/jurnal'}
      />
      <BarisKondisi
        garis
        ikon={periode.tertutup ? 'lock-closed' : 'lock-open'}
        skema={periode.tertutup ? 'ungu' : 'biru'}
        judul={periode.tertutup ? 'Buku sudah ditutup' : 'Buku masih terbuka'}
        sub={periode.tertutup ? `${periode.label} tidak bisa diubah lagi` : `Masih bisa mencatat di ${periode.label}`}
        rute="/periode"
      />
      <BarisKondisi
        garis
        ikon="list"
        skema="netral"
        judul={`${angka(data.jumlahAkunAktif)} akun aktif`}
        sub={`Dari ${angka(data.jumlahAkun)} akun yang terdaftar`}
        rute="/akun"
      />
    </View>
  );
}

function BarisKondisi({ ikon, skema, judul, sub, rute, garis }: {
  ikon: NamaIkon;
  skema: Nada;
  judul: string;
  sub: string;
  rute: Href;
  garis?: boolean;
}) {
  return (
    <Pressable
      onPress={() => router.push(rute)}
      accessibilityRole="button"
      accessibilityLabel={`${judul}. ${sub}`}
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <View style={[gaya.ikonBaris, { backgroundColor: nada[skema].latar }]}>
        <Ionicons name={ikon} size={20} color={nada[skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <Text style={gaya.judulBaris}>{judul}</Text>
        <Text style={gaya.subBaris}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={warna.teksSamar} accessible={false} />
    </Pressable>
  );
}

// ------------------------------------------------------------------ jurnal

function BarisJurnal({ j, garis }: { j: JurnalRingkas; garis: boolean }) {
  const t = tampilanJurnal(j);
  const draf = j.status === 'DRAFT';
  return (
    <Pressable
      onPress={() => router.push(`/jurnal/${j.id}`)}
      accessibilityRole="button"
      accessibilityLabel={[t.judul, t.sub, labelHari(j.tanggal), rupiah(j.total), draf ? 'draf' : null].filter(Boolean).join(', ')}
      accessibilityHint="Lihat jurnal"
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <View style={[gaya.ikonBaris, { backgroundColor: nada[t.skema].latar }]}>
        <Ionicons name={t.ikon} size={20} color={nada[t.skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <Text style={gaya.judulBaris} numberOfLines={1}>{t.judul}</Text>
        <Text style={gaya.subBaris} numberOfLines={1}>{t.sub}</Text>
      </View>
      <View style={gaya.kanan}>
        <Text style={gaya.jumlah}>{rupiah(j.total)}</Text>
        {draf ? (
          <View style={gaya.pilDraf}>
            <Text style={gaya.teksDraf}>Draf</Text>
          </View>
        ) : (
          <Text style={gaya.subBaris}>{labelHari(j.tanggal)}</Text>
        )}
      </View>
    </Pressable>
  );
}

function KerangkaDaftar({ baris }: { baris: number }) {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {Array.from({ length: baris }, (_, i) => (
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
  );
}

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, gap: 18 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  tengah: { flex: 1, minWidth: 0 },

  deretPintasan: { flexDirection: 'row', gap: 8 },
  pintasan: { flex: 1, minWidth: 0, alignItems: 'center', gap: 7, paddingVertical: 4 },
  ikonPintasan: {
    width: 56,
    height: 56,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: warna.putih,
    borderWidth: 1,
    borderColor: warna.garis,
    boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)',
  },
  teksPintasan: { color: warna.teksSekunder, fontSize: 12, fontWeight: '700', textAlign: 'center' },

  bagian: { gap: 12 },
  kepalaBagian: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 2 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  tautan: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  teksTautan: { color: warna.utamaTua, fontSize: 13, fontWeight: '700' },

  isiGrafik: { padding: 16 },
  kerangkaGrafik: { height: 190, borderRadius: 14 },

  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 68, right: 14, height: 1, backgroundColor: warna.garis },
  ikonBaris: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  judulBaris: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  subBaris: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  kanan: { alignItems: 'flex-end' },
  jumlah: { color: warna.teks, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pilDraf: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.penuh, backgroundColor: warna.kuningMuda },
  teksDraf: { color: warna.kuningTua, fontSize: 11, fontWeight: '800' },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },

  kerangkaIkon: { width: 42, height: 42, borderRadius: 14 },
  kerangkaJudul: { width: '55%', height: 14 },
  kerangkaSub: { width: '75%', height: 11, marginTop: 7 },
});
