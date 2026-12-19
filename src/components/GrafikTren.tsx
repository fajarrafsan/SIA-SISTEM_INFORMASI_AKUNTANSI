import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { rupiah } from '@/lib/format';
import { radius, warna } from '@/lib/theme';
import type { Tren } from '@/lib/types';

const TINGGI = 146;

export function GrafikTren({
  tren,
  namaA = 'Pendapatan',
  namaB = 'Beban',
  warnaA = warna.hijau,
  warnaTeksA = warna.hijauTua,
  warnaB = warna.kuning,
  warnaTeksB = warna.kuningTua,
  teksKosong = 'Belum ada pendapatan atau beban yang diposting dalam enam bulan ini.',
  labelSumbu = (t: Tren) => t.label.slice(0, 3),
}: {
  tren: Tren[];
  namaA?: string;
  namaB?: string;
  warnaA?: string;
  warnaTeksA?: string;
  warnaB?: string;
  warnaTeksB?: string;
  teksKosong?: string;
  labelSumbu?: (t: Tren) => string;
}) {
  const [periode, setPeriode] = useState<string | null>(null);
  const nilai = tren.flatMap((t) => [t.pendapatan, t.beban]);
  const tertinggi = Math.max(0, ...nilai);
  const terendah = Math.min(0, ...nilai);
  const kosong = tertinggi === 0 && terendah === 0;
  const skala = TINGGI / Math.max(1, tertinggi - terendah);
  const titikNol = kosong ? TINGGI : tertinggi * skala;
  const terpilih = tren.find((t) => t.periode === periode) ?? tren.at(-1);

  return (
    <View>
      <View style={gaya.legenda}>
        <TitikLegenda warnaTitik={warnaA} teks={namaA} />
        <TitikLegenda warnaTitik={warnaB} teks={namaB} />
      </View>

      {tren.length > 0 && (
        <View style={gaya.area}>
          <View style={gaya.kisi} pointerEvents="none">
            {[0, 1, 2, 3].map((garis) => (
              <View key={garis} style={[gaya.garis, { top: (TINGGI * garis) / 4 }]} />
            ))}
            <View style={[gaya.garis, gaya.garisNol, { top: titikNol }]} />
          </View>
          {tren.map((t) => {
            const aktif = t === terpilih && !kosong;
            return (
              <Pressable
                key={t.periode}
                onPress={() => setPeriode(t.periode)}
                style={({ pressed }) => [gaya.kolom, pressed && { opacity: 0.72 }]}
                accessibilityRole="button"
                accessibilityState={{ selected: aktif }}
                accessibilityLabel={[t.label, namaA + ' ' + rupiah(t.pendapatan), namaB + ' ' + rupiah(t.beban)].join(', ')}
              >
                <View style={[gaya.pasangan, aktif && gaya.pasanganAktif]}>
                  <Batang nilai={t.pendapatan} skala={skala} titikNol={titikNol} warnaBatang={warnaA} />
                  <Batang nilai={t.beban} skala={skala} titikNol={titikNol} warnaBatang={warnaB} />
                </View>
                <Text style={[gaya.bulan, aktif && gaya.bulanAktif]}>{labelSumbu(t)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {kosong ? (
        <Text style={gaya.catatan}>{teksKosong}</Text>
      ) : terpilih && (
        <View style={gaya.rincian} accessibilityLiveRegion="polite">
          <Text style={gaya.judulRincian}>{terpilih.label}</Text>
          <View style={gaya.barisRincian}>
            <Text style={gaya.labelRincian}>{namaA}</Text>
            <Text style={[gaya.angka, { color: warnaTeksA }]}>{rupiah(terpilih.pendapatan)}</Text>
          </View>
          <View style={gaya.barisRincian}>
            <Text style={gaya.labelRincian}>{namaB}</Text>
            <Text style={[gaya.angka, { color: warnaTeksB }]}>{rupiah(terpilih.beban)}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function Batang({ nilai, skala, titikNol, warnaBatang }: { nilai: number; skala: number; titikNol: number; warnaBatang: string }) {
  const tinggi = nilai === 0 ? 2 : Math.abs(nilai) * skala;
  const atas = nilai < 0 ? titikNol : Math.max(0, titikNol - tinggi);
  return (
    <View style={gaya.slotBatang}>
      <View style={[gaya.batang, { top: atas, height: tinggi, backgroundColor: warnaBatang, opacity: nilai === 0 ? 0.27 : 1 }]} />
    </View>
  );
}

function TitikLegenda({ warnaTitik, teks }: { warnaTitik: string; teks: string }) {
  return (
    <View style={gaya.seri}>
      <View style={[gaya.titik, { backgroundColor: warnaTitik }]} />
      <Text style={gaya.labelRincian}>{teks}</Text>
    </View>
  );
}

const gaya = StyleSheet.create({
  legenda: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 16 },
  seri: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titik: { width: 9, height: 9, borderRadius: 3 },
  area: { flexDirection: 'row', alignItems: 'flex-start' },
  kisi: { position: 'absolute', left: 0, right: 0, top: 0, height: TINGGI },
  garis: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: warna.garis },
  garisNol: { backgroundColor: warna.garisInput },
  kolom: { flex: 1, minWidth: 0, alignItems: 'center' },
  pasangan: { flexDirection: 'row', justifyContent: 'center', width: '88%', maxWidth: 58, gap: 3, paddingHorizontal: 2, borderRadius: radius.sm, height: TINGGI },
  pasanganAktif: { backgroundColor: warna.utamaMuda },
  slotBatang: { flex: 1, maxWidth: 15, height: '100%' },
  batang: { position: 'absolute', width: '100%', borderRadius: 3 },
  bulan: { fontSize: 11, color: warna.teksRedup, marginTop: 7, textAlign: 'center' },
  bulanAktif: { color: warna.utamaTua, fontWeight: '800' },
  catatan: { fontSize: 13, color: warna.teksRedup, marginTop: 14, textAlign: 'center' },
  rincian: { marginTop: 16, padding: 12, borderRadius: radius.md, backgroundColor: warna.latarLembut, gap: 4 },
  judulRincian: { fontSize: 13, fontWeight: '700', color: warna.teks, marginBottom: 3 },
  barisRincian: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  labelRincian: { fontSize: 13, color: warna.teksSekunder },
  angka: { flexShrink: 1, textAlign: 'right', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
