import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarPelanggan } from '@/components/AvatarPelanggan';
import { Isian } from '@/components/ui';
import { api, ApiError, pesanGalat } from '@/lib/api';
import { nomorWhatsApp } from '@/lib/struk';
import { warna } from '@/lib/theme';
import type { Pelanggan } from '@/lib/types';

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

/** Usulan kode dari nama yang belum dipakai: "Budi Tetangga" menjadi BUDI, lalu BUDI2, dan seterusnya. */
function kodeDari(nama: string, dipakai: Set<string>): string {
  const kata = nama.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').filter(Boolean);
  if (kata.length === 0) return '';
  const dasar = (kata[0].length >= 4 ? kata[0] : kata.slice(0, 2).join('')).slice(0, 16);
  if (!dipakai.has(dasar)) return dasar;
  let n = 2;
  while (dipakai.has(dasar + n)) n += 1;
  return dasar + n;
}

/** Formulir pelanggan baru, atau perbaikan data bila {@code pelanggan} diisi. */
export function LembarPelanggan({ pelanggan, kodeDipakai, onTutup, onTersimpan }: {
  pelanggan?: Pelanggan;
  /** Kode yang sudah dipakai, untuk mengusulkan kode pelanggan baru. */
  kodeDipakai?: Set<string>;
  onTutup: () => void;
  onTersimpan: (nama: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [nama, setNama] = useState(pelanggan?.nama ?? '');
  const [telepon, setTelepon] = useState(pelanggan?.telepon ?? '');
  const [alamat, setAlamat] = useState(pelanggan?.alamat ?? '');
  const [kodeManual, setKodeManual] = useState<string | null>(pelanggan?.kode ?? null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});

  const kode = kodeManual ?? kodeDari(nama, kodeDipakai ?? new Set());
  const awal = [pelanggan?.nama, pelanggan?.telepon, pelanggan?.alamat, pelanggan?.kode];
  const berubah = [nama, telepon, alamat, kodeManual ?? ''].some((nilai, i) => nilai.trim() !== (awal[i] ?? ''));
  const bisaWa = nomorWhatsApp(telepon) !== null;

  const simpan = async () => {
    setGalat(null);
    setKolom({});
    setMenyimpan(true);
    try {
      const isi = {
        kode: kode.trim(),
        nama: nama.trim(),
        alamat: alamat.trim() || null,
        telepon: telepon.trim() || null,
      };
      if (pelanggan) await api.put<Pelanggan>(`/penjualan/pelanggan/${pelanggan.id}`, isi);
      else await api.post<Pelanggan>('/penjualan/pelanggan', isi);
      onTersimpan(isi.nama);
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(false);
    }
  };

  const tutup = () => {
    if (!menyimpan) onTutup();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={tutup}>
      <KeyboardAvoidingView style={gaya.wadahLembar} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {/* Ketuk latar hanya menutup bila belum ada yang diketik, agar ketikan tidak hilang tanpa sengaja. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={() => !berubah && tutup()} accessible={false}>
          <View style={gaya.tirai} />
        </Pressable>
        <View style={[gaya.lembar, { maxHeight: height * 0.92, paddingBottom: 12 + insets.bottom }]}>
          <View style={gaya.pegangan} />
          <View style={gaya.kepalaLembar}>
            {nama.trim() ? (
              <AvatarPelanggan nama={nama} ukuran={44} />
            ) : (
              <View style={gaya.avatarKosong}>
                <Ionicons name="person-add-outline" size={20} color={warna.utamaTua} accessible={false} />
              </View>
            )}
            <View style={gaya.tengah}>
              <Text accessibilityRole="header" style={gaya.judulLembar}>{pelanggan ? 'Ubah pelanggan' : 'Pelanggan baru'}</Text>
              <Text style={gaya.subLembar} numberOfLines={1}>{nama.trim() || 'Isi nama dan nomor HP-nya'}</Text>
            </View>
            <Pressable onPress={tutup} disabled={menyimpan} accessibilityRole="button" accessibilityLabel="Tutup formulir" hitSlop={6} style={(s) => [gaya.tombolTutup, tekan(s)]}>
              <Ionicons name="close" size={20} color={warna.teksSekunder} accessible={false} />
            </Pressable>
          </View>

          <ScrollView style={gaya.gulirForm} contentContainerStyle={gaya.isiForm} keyboardShouldPersistTaps="handled">
            <Isian label="Nama" value={nama} onChangeText={setNama} placeholder="Contoh: Budi Tetangga" ikon="person-outline" maxLength={100} galat={kolom.nama} autoFocus={!pelanggan} autoCapitalize="words" />
            <Isian
              label="Nomor HP (opsional)"
              value={telepon}
              onChangeText={setTelepon}
              placeholder="08xx"
              ikon="call-outline"
              keyboardType="phone-pad"
              maxLength={30}
              galat={kolom.telepon}
              petunjuk={bisaWa ? 'Nomor ini bisa dihubungi lewat WhatsApp.' : 'Dipakai untuk menagih kasbon lewat WhatsApp.'}
              aksesori={bisaWa ? <Ionicons name="logo-whatsapp" size={19} color={warna.hijauTua} style={gaya.ikonWa} accessible={false} /> : undefined}
            />
            <Isian label="Alamat (opsional)" value={alamat} onChangeText={setAlamat} placeholder="Contoh: gang sebelah masjid" ikon="location-outline" maxLength={200} galat={kolom.alamat} />
            <Isian
              label="Kode"
              value={kode}
              onChangeText={setKodeManual}
              placeholder="Contoh: BUDI"
              ikon="pricetag-outline"
              autoCapitalize="characters"
              maxLength={20}
              galat={kolom.kode}
              petunjuk={kodeManual === null && kode ? 'Dibuat otomatis dari nama. Boleh diganti.' : 'Singkat dan tidak boleh sama dengan pelanggan lain.'}
              style={{ marginBottom: 4 }}
            />
          </ScrollView>

          {galat && !Object.keys(kolom).length ? (
            <View style={gaya.galat} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={18} color={warna.merahTua} accessible={false} />
              <Text style={gaya.teksGalat}>{galat}</Text>
            </View>
          ) : null}
          <Pressable
            onPress={simpan}
            disabled={menyimpan}
            accessibilityRole="button"
            accessibilityState={{ disabled: menyimpan, busy: menyimpan }}
            style={(s) => [gaya.tombolSimpan, menyimpan && { opacity: 0.7 }, tekan(s)]}
          >
            {menyimpan ? (
              <ActivityIndicator color={warna.putih} />
            ) : (
              <>
                <Ionicons name="checkmark" size={20} color={warna.putih} accessible={false} />
                <Text style={gaya.teksSimpan}>{pelanggan ? 'Simpan perubahan' : 'Simpan pelanggan'}</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const gaya = StyleSheet.create({
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  tengah: { flex: 1, minWidth: 0 },
  wadahLembar: { flex: 1, justifyContent: 'flex-end' },
  tirai: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  lembar: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    backgroundColor: warna.putih,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: warna.garisInput, marginBottom: 14 },
  kepalaLembar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  avatarKosong: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda },
  judulLembar: { color: warna.teks, fontSize: 18, fontWeight: '800' },
  subLembar: { color: warna.teksRedup, fontSize: 13, marginTop: 1 },
  tombolTutup: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  gulirForm: { flexGrow: 0, flexShrink: 1, marginHorizontal: -18 },
  isiForm: { paddingHorizontal: 18, paddingTop: 2, paddingBottom: 12 },
  ikonWa: { marginRight: 14 },
  galat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: warna.merahMuda, marginBottom: 10 },
  teksGalat: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  tombolSimpan: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 18,
    backgroundColor: warna.hijauTua,
    boxShadow: '0 6px 14px rgba(4, 120, 87, 0.25)',
  },
  teksSimpan: { color: warna.putih, fontSize: 16, fontWeight: '800' },
});
