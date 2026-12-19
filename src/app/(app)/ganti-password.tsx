import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { gayaLayar, PitaInfo } from '@/components/Daftar';
import { PitaGalat, PitaSukses, TombolUtama } from '@/components/FormUang';
import { Kolom, TombolMata, type IsianTeks } from '@/components/Kolom';
import { ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { warna } from '@/lib/theme';

/** Sama dengan syarat di server. */
const PANJANG_PASSWORD = 8;

type GalatKolom = { lama?: string; baru?: string };

/** Server mengirim satu pesan; di sini pesannya ditaruh di isian yang dimaksud. */
function galatPerKolom(e: ApiError): GalatKolom {
  if (e.status !== 422 && e.status !== 400) return {};
  return /^password lama/i.test(e.message) ? { lama: e.message } : { baru: e.message };
}

export default function LayarGantiPassword() {
  const { gantiPassword, pengguna } = useAuth();
  const isianBaru = useRef<IsianTeks>(null);
  const [lama, setLama] = useState('');
  const [baru, setBaru] = useState('');
  const [terlihat, setTerlihat] = useState(false);
  const [kolom, setKolom] = useState<GalatKolom>({});
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [berhasil, setBerhasil] = useState(false);

  const ubah = (nama: keyof GalatKolom, teks: string) => {
    (nama === 'lama' ? setLama : setBaru)(teks);
    setKolom((k) => ({ ...k, [nama]: undefined }));
    setGalat(null);
    setBerhasil(false);
  };

  const simpan = async () => {
    const kurang: GalatKolom = {
      lama: lama ? undefined : 'Isi dulu password lama.',
      baru: baru.length >= PANJANG_PASSWORD ? undefined : `Password baru minimal ${PANJANG_PASSWORD} karakter.`,
    };
    setKolom(kurang);
    setGalat(null);
    if (memuat || kurang.lama || kurang.baru) return;
    setMemuat(true);
    try {
      await gantiPassword(lama, baru);
      setLama('');
      setBaru('');
      setTerlihat(false);
      setBerhasil(true);
    } catch (e) {
      const perKolom = e instanceof ApiError ? galatPerKolom(e) : {};
      setKolom(perKolom);
      if (!perKolom.lama && !perKolom.baru) setGalat(pesanGalat(e));
    } finally {
      setMemuat(false);
    }
  };

  const mata = <TombolMata terlihat={terlihat} onUbah={setTerlihat} />;

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
        {berhasil ? (
          <PitaSukses>Password sudah diganti. Perangkat lain yang memakai akun ini sudah keluar.</PitaSukses>
        ) : (
          <PitaInfo ikon="information-circle" skema="biru">HP ini tetap masuk. Perangkat lain yang memakai akun ini akan keluar.</PitaInfo>
        )}
        <View style={gaya.kartu}>
          <Kolom
            label="Password lama"
            ikon="lock-closed-outline"
            value={lama}
            onChangeText={(t) => ubah('lama', t)}
            galat={kolom.lama}
            secureTextEntry={!terlihat}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => isianBaru.current?.focus()}
            aksesori={mata}
          />
          <Kolom
            ref={isianBaru}
            label="Password baru"
            ikon="key-outline"
            value={baru}
            onChangeText={(t) => ubah('baru', t)}
            galat={kolom.baru}
            petunjuk={`Minimal ${PANJANG_PASSWORD} karakter, jangan sama dengan ${pengguna?.username ?? 'username'}.`}
            secureTextEntry={!terlihat}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={simpan}
            aksesori={mata}
          />
          <View>
            {galat && <PitaGalat>{galat}</PitaGalat>}
            <TombolUtama judul="Simpan password baru" onPress={simpan} memuat={memuat} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const gaya = StyleSheet.create({
  isi: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 16, gap: 14 },
  kartu: { gap: 18, padding: 16, backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
});
