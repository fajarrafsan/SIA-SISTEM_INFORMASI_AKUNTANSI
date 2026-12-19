import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gayaLayar, JudulSeksi, PitaInfo, tekan } from '@/components/Daftar';
import { PitaGalat, TombolUtama } from '@/components/FormUang';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { Kolom, TombolKedua, TombolKolom } from '@/components/Kolom';
import { ApiError, permintaan } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { lengkapiServer, PORT_BACKEND, serverBawaan } from '@/lib/config';
import { kembali } from '@/lib/navigasi';
import { warna } from '@/lib/theme';

type Keadaan = 'mengecek' | 'tersambung' | 'terputus';

const KEADAAN = {
  mengecek: { label: 'Memeriksa sambungan…', ikon: 'sync', hiasan: 'biru' },
  tersambung: { label: 'Tersambung', ikon: 'checkmark-circle', hiasan: 'hijau' },
  terputus: { label: 'Tidak tersambung', ikon: 'cloud-offline', hiasan: 'merah' },
} as const;

const LANGKAH = [
  { judul: 'Nyalakan Buku Konter di komputer', isi: 'Biarkan komputernya menyala selama HP dipakai berjualan.' },
  { judul: 'Pakai Wi-Fi yang sama', isi: 'HP dan komputer harus tersambung ke Wi-Fi yang sama.' },
  { judul: 'Isi alamat IP komputer', isi: 'Di Windows, buka Command Prompt, ketik ipconfig, lalu salin angka di baris IPv4 Address.' },
];

/** http:// adalah anggapan bila tidak ditulis, jadi cukup https:// yang perlu terlihat. */
const tanpaSkema = (alamat: string) => alamat.replace(/^http:\/\//i, '');

/** Null bila alamat itu benar-benar server Buku Konter, selain itu penjelasan yang bisa ditindaklanjuti. */
async function periksaServer(server: string): Promise<string | null> {
  const bukan = `Ada yang menjawab di ${tanpaSkema(server)}, tetapi bukan Buku Konter. Periksa lagi alamat dan nomor portnya.`;
  try {
    const status = await permintaan<{ aplikasi?: string } | null>('/status', { server, batasWaktuMs: 8000 });
    return status?.aplikasi ? null : bukan;
  } catch (e) {
    if (e instanceof ApiError && e.status >= 500) return `Server ditemukan, tetapi sedang bermasalah (kode ${e.status}). Coba nyalakan ulang Buku Konter di komputer.`;
    if (e instanceof ApiError && e.status > 0) return bukan;
    return `Tidak ada jawaban dari ${tanpaSkema(server)}. Pastikan Buku Konter menyala di komputer dan Wi-Fi-nya sama.`;
  }
}

export default function LayarServer() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { status, server, gantiServer } = useAuth();
  const [alamat, setAlamat] = useState(tanpaSkema(server));
  const [keadaan, setKeadaan] = useState<Keadaan>('mengecek');
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<{ pesan: string; bisaDisimpan: boolean } | null>(null);
  const nomorCek = useRef(0);

  const bawaan = serverBawaan();
  // Alamat tersimpan ditampilkan tanpa http:// agar mudah dibaca, jadi bentuk itu dikembalikan ke aslinya.
  const tujuan = alamat.trim() === tanpaSkema(server) ? server : lengkapiServer(alamat);
  const berubah = tujuan !== server;
  const selesai = !berubah && keadaan === 'tersambung';

  useEffect(() => {
    const nomor = ++nomorCek.current;
    periksaServer(server).then((masalah) => {
      if (nomor === nomorCek.current) setKeadaan(masalah ? 'terputus' : 'tersambung');
    });
    return () => { nomorCek.current++; };
    // Hanya saat halaman dibuka; setelah itu pemeriksaan dijalankan oleh tombol.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ubah = (teks: string) => {
    setAlamat(teks);
    setGalat(null);
  };

  const pakai = async () => {
    await gantiServer(tujuan === bawaan ? null : tujuan);
    setAlamat(tanpaSkema(tujuan));
    setGalat(null);
  };

  const sambungkan = async () => {
    if (proses) return;
    if (selesai) {
      kembali('/');
      return;
    }
    if (!/^https?:\/\/[^\s/:]+(:\d{1,5})?(\/\S*)?$/i.test(tujuan)) {
      setGalat({ pesan: 'Alamatnya belum benar. Contoh: 192.168.1.10', bisaDisimpan: false });
      return;
    }
    const nomor = ++nomorCek.current;
    setProses(true);
    setGalat(null);
    const masalah = await periksaServer(tujuan);
    if (nomor !== nomorCek.current) return;
    if (masalah) {
      setGalat({ pesan: masalah, bisaDisimpan: berubah });
      if (!berubah) setKeadaan('terputus');
    } else {
      await pakai();
      setKeadaan('tersambung');
    }
    setProses(false);
  };

  const tetapSimpan = async () => {
    await pakai();
    setKeadaan('terputus');
  };

  const k = KEADAAN[keadaan];

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: width >= 900 ? 24 : 16, paddingBottom: 28 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View accessibilityLiveRegion="polite">
          <KartuHero ikon={k.ikon} label={k.label} nilai={tanpaSkema(server)} hiasan={k.hiasan} nilaiPanjang>
            <DeretPil>
              <PilHero ikon={server === bawaan ? 'home' : 'create'} teks={server === bawaan ? 'Alamat bawaan' : 'Diatur sendiri'} />
            </DeretPil>
            {keadaan === 'terputus' && <CatatanHero>Aplikasi belum bisa mencatat atau menampilkan data sampai tersambung lagi.</CatatanHero>}
          </KartuHero>
        </View>

        <View style={gaya.kartu}>
          <Kolom
            label="Alamat komputer toko"
            ikon="desktop-outline"
            value={alamat}
            onChangeText={ubah}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={sambungkan}
            placeholder="Contoh: 192.168.1.10"
            petunjuk={
              berubah
                ? `Akan dipakai: ${tujuan}`
                : `Cukup angka IP-nya. Port ${PORT_BACKEND} ditambahkan otomatis.`
            }
            aksesori={alamat.length > 0 && <TombolKolom ikon="close-circle" label="Hapus alamat" onPress={() => ubah('')} />}
          />
          {tujuan !== bawaan && (
            <Pressable onPress={() => ubah(tanpaSkema(bawaan))} accessibilityRole="button" accessibilityLabel={`Pakai alamat bawaan, ${tanpaSkema(bawaan)}`} style={(s) => [gaya.chip, tekan(s)]}>
              <Ionicons name="refresh" size={15} color={warna.utamaTua} accessible={false} />
              <Text style={gaya.teksChip} numberOfLines={1}>Pakai bawaan · {tanpaSkema(bawaan)}</Text>
            </Pressable>
          )}
          {berubah && status === 'masuk' && (
            <PitaInfo ikon="information-circle" skema="biru">Kalau alamat ini milik komputer lain, Anda perlu masuk lagi.</PitaInfo>
          )}
        </View>

        <View style={gayaLayar.bagian}>
          <JudulSeksi>Cara menyambungkan HP</JudulSeksi>
          <View style={gaya.kartu}>
            {LANGKAH.map((l, i) => (
              <View key={l.judul} style={gaya.langkah}>
                <View style={gaya.nomor}>
                  <Text style={gaya.teksNomor}>{i + 1}</Text>
                </View>
                <View style={gaya.isiLangkah}>
                  <Text style={gaya.judulLangkah}>{l.judul}</Text>
                  <Text style={gaya.ketLangkah}>{l.isi}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gayaLayar.isiKaki}>
          {galat && <PitaGalat>{galat.pesan}</PitaGalat>}
          <View style={gaya.aksi}>
            <TombolUtama
              judul={selesai ? 'Selesai' : berubah ? 'Sambungkan' : 'Periksa lagi'}
              ikon={selesai ? 'checkmark' : berubah ? 'link' : 'refresh'}
              onPress={sambungkan}
              memuat={proses || (!berubah && keadaan === 'mengecek')}
            />
            {galat?.bisaDisimpan && <TombolKedua judul="Tetap simpan alamat ini" ikon="save-outline" onPress={tetapSimpan} />}
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const gaya = StyleSheet.create({
  kartu: { gap: 14, padding: 16, backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  chip: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: warna.utamaMuda },
  teksChip: { flexShrink: 1, color: warna.utamaTua, fontSize: 13, fontWeight: '700' },

  langkah: { flexDirection: 'row', gap: 12 },
  nomor: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda },
  teksNomor: { color: warna.utamaTua, fontSize: 14, fontWeight: '800' },
  isiLangkah: { flex: 1, minWidth: 0 },
  judulLangkah: { color: warna.teks, fontSize: 14, fontWeight: '700' },
  ketLangkah: { color: warna.teksRedup, fontSize: 13, lineHeight: 19, marginTop: 2 },

  aksi: { gap: 10 },
});
