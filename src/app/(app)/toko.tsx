import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gayaLayar, JudulSeksi, PitaInfo } from '@/components/Daftar';
import { TombolUtama } from '@/components/FormUang';
import { Kolom, TombolKolom } from '@/components/Kolom';
import { hariIniIso } from '@/lib/format';
import { kembali } from '@/lib/navigasi';
import { bacaNamaToko, buatStruk, NAMA_TOKO_BAWAAN, simpanNamaToko, type IsiStruk } from '@/lib/struk';
import { warna } from '@/lib/theme';

const PANJANG_NAMA = 40;

const contohStruk = (): IsiStruk => ({
  nomor: 'FJ-2026-12-0001',
  tanggal: hariIniIso(),
  dibuatPada: null,
  items: [{ namaProduk: 'Telkomsel 10rb', kuantitas: 1, hargaJual: 12000, subtotal: 12000 }],
  total: 12000,
  caraBayar: 'TUNAI',
  nomorTujuan: '0812-3456-7890',
  pelangganUmum: true,
  pelanggan: { nama: 'Pelanggan Umum' },
  dibatalkan: false,
});

/** Nama yang dipakai di kepala aplikasi, struk, dan pesan tagihan. Disimpan di perangkat ini. */
export default function PengaturanToko() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [nama, setNama] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    bacaNamaToko().then((n) => setNama(n === NAMA_TOKO_BAWAAN ? '' : n));
  }, []);

  const struk = useMemo(() => buatStruk(contohStruk(), nama.trim() || NAMA_TOKO_BAWAAN), [nama]);

  const simpan = async () => {
    if (menyimpan) return;
    setMenyimpan(true);
    await simpanNamaToko(nama);
    kembali('/lainnya');
  };

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: width >= 900 ? 24 : 16, paddingBottom: 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={gaya.kartu}>
          <Kolom
            label="Nama toko"
            ikon="storefront-outline"
            value={nama}
            onChangeText={setNama}
            placeholder={NAMA_TOKO_BAWAAN}
            maxLength={PANJANG_NAMA}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={simpan}
            petunjuk={nama.trim() ? `${nama.length} dari ${PANJANG_NAMA} huruf` : `Kalau dikosongkan, dipakai nama "${NAMA_TOKO_BAWAAN}".`}
            aksesori={nama.length > 0 && <TombolKolom ikon="close-circle" label="Hapus nama" onPress={() => setNama('')} />}
          />
        </View>

        <View style={gayaLayar.bagian}>
          <JudulSeksi>Contoh struk di WhatsApp</JudulSeksi>
          <View style={gaya.obrolan}>
            <View style={gaya.balon} accessible accessibilityLabel={`Contoh struk ${nama.trim() || NAMA_TOKO_BAWAAN}`}>
              {struk.split('\n').map((baris, i) => {
                // WhatsApp menebalkan teks yang diapit tanda bintang.
                const tebal = /^\*(.*)\*$/.exec(baris);
                if (/^-+$/.test(baris)) return <View key={i} style={gaya.garis} />;
                return <Text key={i} style={[gaya.teks, i === 0 && gaya.nama, tebal && gaya.tebal]}>{tebal ? tebal[1] : baris.trim()}</Text>;
              })}
            </View>
          </View>
        </View>

        <PitaInfo ikon="phone-portrait" skema="biru">Nama ini juga tampil di bagian atas aplikasi dan di pesan tagihan kasbon. Simpanannya hanya di HP ini, jadi atur juga di HP lain yang dipakai berjualan.</PitaInfo>
      </ScrollView>

      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gayaLayar.isiKaki}>
          <TombolUtama judul="Simpan nama toko" onPress={simpan} memuat={menyimpan} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const gaya = StyleSheet.create({
  kartu: { padding: 16, backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  // Warna latar dan balon obrolan WhatsApp.
  obrolan: { alignItems: 'flex-end', padding: 16, borderRadius: 22, backgroundColor: '#efeae2' },
  balon: { width: '86%', maxWidth: 320, gap: 2, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, borderTopRightRadius: 4, backgroundColor: '#d9fdd3', boxShadow: '0 1px 2px rgba(16, 24, 49, 0.14)' },
  garis: { height: 1, marginVertical: 6, backgroundColor: 'rgba(16, 24, 49, 0.16)' },
  teks: { color: warna.teksSekunder, fontSize: 13, lineHeight: 19 },
  tebal: { color: warna.teks, fontWeight: '800' },
  nama: { fontSize: 16, lineHeight: 22 },
});
