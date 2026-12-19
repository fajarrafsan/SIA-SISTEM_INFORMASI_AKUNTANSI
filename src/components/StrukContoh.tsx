import { Fragment } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/lib/theme';

const HURUF = Platform.select({ ios: 'Menlo', android: 'monospace', default: "'Cascadia Mono', Consolas, ui-monospace, monospace" });
const GARIS = '-'.repeat(60);

const RINCI = {
  barang: [
    { nama: 'Pulsa Telkomsel 50.000', hitung: '1 x Rp51.500', harga: 'Rp51.500' },
    { nama: 'Token PLN 100.000', hitung: '1 x Rp102.500', harga: 'Rp102.500' },
    { nama: 'Kartu perdana XL', hitung: '2 x Rp15.000', harga: 'Rp30.000' },
  ],
  total: 'Rp184.000',
};
const RINGKAS = {
  barang: [
    { nama: 'Pulsa 50rb', hitung: '', harga: 'Rp51.500' },
    { nama: 'Token PLN 100rb', hitung: '', harga: 'Rp102.500' },
  ],
  total: 'Rp154.000',
};

/** Gambar struk penghias halaman masuk, mengikuti susunan struk yang dicetak aplikasi. */
export function StrukContoh({ besar }: { besar?: boolean }) {
  const { barang, total } = besar ? RINCI : RINGKAS;
  const teks = [gaya.teks, besar && gaya.teksBesar];
  // Sengaja kepanjangan: sisanya turun ke baris kedua yang tertutup.
  const garis = (
    <View style={[gaya.garis, besar && gaya.garisBesar]}>
      <Text allowFontScaling={false} style={[teks, { color: warna.teksSamar }]}>{GARIS}</Text>
    </View>
  );
  const baris = (kiri: string, kanan: string, tebal?: boolean) => (
    <View style={gaya.baris}>
      <Text allowFontScaling={false} style={[teks, tebal && gaya.tebal]}>{kiri}</Text>
      <Text allowFontScaling={false} style={[teks, tebal && gaya.tebal]}>{kanan}</Text>
    </View>
  );
  return (
    <View style={{ width: besar ? 288 : 118 }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <View style={[gaya.kertas, besar && gaya.kertasBesar]}>
        <Text allowFontScaling={false} style={[teks, gaya.tebal, gaya.tengah]}>Konter Pulsa</Text>
        <Text allowFontScaling={false} style={[teks, gaya.tengah, gaya.redup]}>Contoh struk</Text>
        {garis}
        {barang.map((b) => (
          <Fragment key={b.nama}>
            <Text allowFontScaling={false} style={teks}>{b.nama}</Text>
            {baris(b.hitung, b.harga)}
          </Fragment>
        ))}
        {garis}
        {baris('TOTAL', total, true)}
        {besar && baris('Bayar', 'Tunai')}
        {besar && garis}
        {besar && <Text allowFontScaling={false} style={[teks, gaya.tengah]}>Terima kasih!</Text>}
      </View>
      <View style={gaya.sobekan}>
        {Array.from({ length: besar ? 24 : 12 }, (_, i) => (
          <View key={i} style={gaya.lekuk}>
            <View style={gaya.gigi} />
          </View>
        ))}
      </View>
    </View>
  );
}

const gaya = StyleSheet.create({
  kertas: { backgroundColor: warna.putih, paddingHorizontal: 10, paddingTop: 10, paddingBottom: 5 },
  kertasBesar: { paddingHorizontal: 22, paddingTop: 40, paddingBottom: 14 },
  teks: { color: warna.teks, fontFamily: HURUF, fontSize: 10, lineHeight: 15 },
  teksBesar: { fontSize: 14, lineHeight: 23 },
  tebal: { fontWeight: '700' },
  tengah: { textAlign: 'center' },
  redup: { color: warna.teksRedup },
  garis: { height: 15, overflow: 'hidden' },
  garisBesar: { height: 23 },
  baris: { flexDirection: 'row', justifyContent: 'space-between' },

  // Tepi sobekan: persegi yang diputar, separuh atasnya tertutup kertas.
  sobekan: { flexDirection: 'row', height: 6, overflow: 'hidden' },
  lekuk: { flex: 1, alignItems: 'center' },
  gigi: { width: 8, height: 8, marginTop: -4, backgroundColor: warna.putih, transform: [{ rotate: '45deg' }] },
});
