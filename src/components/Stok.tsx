import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { angka, rupiah } from '@/lib/format';
import { gayaJenis } from '@/lib/gayaProduk';
import { nada, warna } from '@/lib/theme';
import type { Produk } from '@/lib/types';

/** Bagian layar yang dipakai bersama oleh Tambah stok dan Koreksi stok. */

/** Nama, harga, dan stok produk yang sedang diubah. */
export function KepalaProduk({ produk }: { produk: Produk }) {
  const { ikon, skema } = gayaJenis(produk.nama, produk.kategori, produk.jenis);
  const habis = produk.stok <= 0;
  return (
    <View style={[gaya.kartu, gaya.kepala]}>
      <View style={[gaya.ikon, { backgroundColor: nada[skema].latar }]}>
        <Ionicons name={ikon} size={23} color={nada[skema].teks} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <Text style={gaya.nama} numberOfLines={2}>{produk.nama}</Text>
        <Text style={gaya.sub}>Modal {rupiah(produk.hargaPokok)} · Jual {rupiah(produk.hargaJual)}</Text>
      </View>
      <View style={[gaya.stok, habis && { backgroundColor: warna.merahMuda }]} accessible accessibilityLabel={`Stok sekarang ${angka(produk.stok)} ${produk.satuan ?? 'pcs'}`}>
        <Text style={[gaya.nilaiStok, habis && { color: warna.merahTua }]}>{angka(produk.stok)}</Text>
        <Text style={[gaya.satuanStok, habis && { color: warna.merahTua }]}>{habis ? 'habis' : (produk.satuan ?? 'pcs')}</Text>
      </View>
    </View>
  );
}

/** Satu baris "dari sekian menjadi sekian". */
export function Perubahan({ label, lama, baru, warnaBaru }: { label: string; lama?: string; baru: string; warnaBaru?: string }) {
  return (
    <View style={gaya.barisPerubahan} accessible accessibilityLabel={lama ? `${label} dari ${lama} menjadi ${baru}` : `${label} ${baru}`}>
      <Text style={gaya.labelPerubahan}>{label}</Text>
      {lama !== undefined && lama !== baru && (
        <>
          <Text style={gaya.lama}>{lama}</Text>
          <Ionicons name="arrow-forward" size={14} color={warna.teksSamar} accessible={false} />
        </>
      )}
      <Text style={[gaya.baru, !!warnaBaru && { color: warnaBaru }]}>{baru}</Text>
    </View>
  );
}

const gaya = StyleSheet.create({
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  tengah: { flex: 1, minWidth: 0 },
  kepala: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  ikon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  nama: { color: warna.teks, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  sub: { color: warna.teksRedup, fontSize: 12, marginTop: 3 },
  stok: { minWidth: 58, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 15, backgroundColor: warna.utamaMuda },
  nilaiStok: { color: warna.utamaTua, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  satuanStok: { color: warna.utamaTua, fontSize: 11, fontWeight: '700' },

  barisPerubahan: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 9 },
  labelPerubahan: { flex: 1, minWidth: 0, color: warna.teksRedup, fontSize: 13 },
  lama: { color: warna.teksRedup, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  baru: { color: warna.teks, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
