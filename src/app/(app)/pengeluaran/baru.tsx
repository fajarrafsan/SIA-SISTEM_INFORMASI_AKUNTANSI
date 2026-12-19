import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableStateCallbackType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IsianNominal, PilihSumberDana, PilihTanggal, PitaGalat, TombolUtama } from '@/components/FormUang';
import { Kerangka } from '@/components/Kerangka';
import { Galat, Isian } from '@/components/ui';
import { ApiError, pesanGalat } from '@/lib/api';
import { hariIniIso, rupiah, tanggalPanjang, tanggalSah, uraiNominal } from '@/lib/format';
import { gayaPengeluaran } from '@/lib/gayaPengeluaran';
import { titipKabar } from '@/lib/kabar';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { nada, warna } from '@/lib/theme';
import type { HasilPengeluaran, KategoriPengeluaran, SumberDana } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const NOMINAL_CEPAT = [10_000, 20_000, 50_000, 100_000, 200_000];

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

export default function CatatPengeluaran() {
  const insets = useSafeAreaInsets();
  const { data: kategori, galat: galatMuat, segarkan } = useApi<KategoriPengeluaran[]>('/penjualan/pengeluaran/kategori');
  const [akunId, setAkunId] = useState<number | null>(null);
  const [jumlah, setJumlah] = useState('');
  const [sumber, setSumber] = useState<SumberDana>('KAS');
  const [tgl, setTgl] = useState(hariIniIso());
  const [catatan, setCatatan] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const { kirim } = useSekaliKirim();
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});

  if (galatMuat && !kategori) return <Galat galat={galatMuat} onUlang={segarkan} />;

  const nominal = uraiNominal(jumlah);
  const dipilih = kategori?.find((k) => k.akunId === akunId) ?? null;

  /** Galat tidak berlaku lagi begitu isiannya diperbaiki. */
  const hapusGalat = (nama: string) => {
    setGalat(null);
    setKolom(({ [nama]: _, ...sisa }) => sisa);
  };

  const simpan = async () => {
    setGalat(null);
    const kurang: Record<string, string> = {};
    if (nominal <= 0) kurang.jumlah = 'Isi dulu jumlah uangnya.';
    if (!dipilih) kurang.akunId = 'Pilih dulu jenis pengeluarannya.';
    if (!tanggalSah(tgl)) kurang.tanggal = 'Tanggal tidak valid.';
    setKolom(kurang);
    const pesan = Object.values(kurang)[0];
    if (pesan || !dipilih) {
      setGalat(pesan);
      return;
    }
    setMenyimpan(true);
    try {
      await kirim<HasilPengeluaran>('/penjualan/pengeluaran', {
        tanggal: tgl,
        akunId: dipilih.akunId,
        jumlah: nominal,
        sumberDana: sumber,
        catatan: catatan.trim() || null,
      });
      titipKabar(`${dipilih.label} ${rupiah(nominal)} tersimpan untuk ${tanggalPanjang(tgl)}.`);
      router.dismissTo('/pengeluaran');
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(false);
    }
  };

  return (
    <KeyboardAvoidingView style={gaya.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView style={gaya.layar} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
        <View style={[gaya.kartu, gaya.isiKartu]}>
          <IsianNominal label="Keluar berapa?" nilai={jumlah} onUbah={(t) => { setJumlah(t); hapusGalat('jumlah'); }} cepat={NOMINAL_CEPAT} galat={kolom.jumlah} />
        </View>

        <View style={[gaya.kartu, gaya.isiKartu]}>
          <Text style={gaya.label}>Untuk apa?</Text>
          <View style={gaya.kisi}>
            {kategori ? (
              kategori.map((k) => {
                const aktif = k.akunId === akunId;
                const { ikon, skema } = gayaPengeluaran(k.noReff);
                return (
                  <View key={k.akunId} style={gaya.sel}>
                    <Pressable
                      onPress={() => {
                        setAkunId(k.akunId);
                        hapusGalat('akunId');
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: aktif }}
                      accessibilityLabel={k.label}
                      style={(s) => [gaya.ubin, aktif && gaya.ubinAktif, tekan(s)]}
                    >
                      <View style={[gaya.ikonUbin, { backgroundColor: nada[skema].latar }]}>
                        <Ionicons name={ikon} size={21} color={nada[skema].teks} accessible={false} />
                      </View>
                      <Text style={[gaya.teksUbin, aktif && { color: warna.utamaTua }]} numberOfLines={1}>{k.label}</Text>
                      {aktif && (
                        <View style={gaya.centang}>
                          <Ionicons name="checkmark" size={12} color={warna.putih} accessible={false} />
                        </View>
                      )}
                    </Pressable>
                  </View>
                );
              })
            ) : (
              [0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} style={gaya.sel}>
                  <Kerangka style={gaya.kerangkaUbin} />
                </View>
              ))
            )}
          </View>
          {kolom.akunId ? <Text style={gaya.teksGalat}>{kolom.akunId}</Text> : null}
          <Pressable
            onPress={() => router.push({ pathname: '/akun/form', params: { tipe: 'BEBAN' } })}
            accessibilityRole="button"
            accessibilityHint="Tambahkan akun beban bernomor 5xx"
            style={(s) => [gaya.jenisLain, tekan(s)]}
          >
            <Ionicons name="add-circle-outline" size={18} color={warna.utamaTua} accessible={false} />
            <Text style={gaya.teksJenisLain}>Jenis lain? Tambah akun beban (5xx)</Text>
          </Pressable>
        </View>

        <View style={[gaya.kartu, gaya.isiKartu, gaya.rincian]}>
          <PilihSumberDana nilai={sumber} onUbah={setSumber} />
          <PilihTanggal nilai={tgl} onUbah={(iso) => { setTgl(iso); hapusGalat('tanggal'); }} galat={kolom.tanggal} />
          <Isian
            label="Catatan (opsional)"
            value={catatan}
            onChangeText={setCatatan}
            maxLength={100}
            placeholder="Contoh: token listrik bulan ini"
            galat={kolom.catatan}
            style={gaya.isianAkhir}
          />
        </View>
      </ScrollView>

      <View style={[gaya.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.isiKaki}>
          {galat && <PitaGalat>{galat}</PitaGalat>}
          <TombolUtama judul={nominal > 0 ? `Simpan ${rupiah(nominal)}` : 'Simpan pengeluaran'} onPress={simpan} memuat={menyimpan} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 14 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  isiKartu: { padding: 16 },
  rincian: { gap: 18 },
  label: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: 6 },

  kisi: { flexDirection: 'row', flexWrap: 'wrap', margin: -4 },
  sel: { width: '33.333%', padding: 4 },
  ubin: { alignItems: 'center', gap: 7, paddingHorizontal: 4, paddingVertical: 12, borderRadius: 17, backgroundColor: warna.putih, borderWidth: 1.5, borderColor: warna.garis },
  ubinAktif: { borderColor: warna.utama, backgroundColor: warna.utamaMuda },
  ikonUbin: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  teksUbin: { maxWidth: '100%', color: warna.teks, fontSize: 12, fontWeight: '700' },
  centang: { position: 'absolute', top: 7, right: 7, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utama },
  jenisLain: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, minHeight: 38, marginTop: 12 },
  teksJenisLain: { color: warna.utamaTua, fontSize: 13, fontWeight: '700' },
  isianAkhir: { marginBottom: 0 },

  kaki: { backgroundColor: warna.putih, borderTopWidth: 1, borderTopColor: warna.garis, paddingTop: 12, paddingHorizontal: 16 },
  isiKaki: { width: '100%', maxWidth: 608, alignSelf: 'center' },
  kerangkaUbin: { height: 88, borderRadius: 17 },
});
