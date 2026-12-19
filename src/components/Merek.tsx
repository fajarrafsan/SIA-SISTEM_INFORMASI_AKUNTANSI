import { Image, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/lib/theme';

export function LambangSIA({ ukuran }: { ukuran: number }) {
  return (
    <Image
      source={require('../../assets/brand/badge.png')}
      style={{ width: ukuran, height: ukuran }}
      resizeMode="contain"
      accessible={false}
    />
  );
}

export function Merek({ terang, kecil, subjudul }: { terang?: boolean; kecil?: boolean; subjudul?: string }) {
  return (
    <View style={gaya.merek}>
      <LambangSIA ukuran={kecil ? 42 : 48} />
      <View style={gaya.teks}>
        <Text style={[gaya.nama, kecil && { fontSize: 18 }, terang && { color: warna.putih }]}>Buku Konter</Text>
        {subjudul && <Text style={[gaya.subjudul, terang && { color: warna.teksTerang }]}>{subjudul}</Text>}
      </View>
    </View>
  );
}

const gaya = StyleSheet.create({
  merek: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  teks: { flexShrink: 1 },
  nama: { color: warna.teks, fontSize: 21, fontWeight: '800', letterSpacing: -0.5 },
  subjudul: { color: warna.teksRedup, fontSize: 12 },
});
