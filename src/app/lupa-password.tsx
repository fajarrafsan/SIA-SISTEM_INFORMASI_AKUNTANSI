import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PitaInfo } from '@/components/Daftar';
import { PitaGalat } from '@/components/FormUang';
import { KerangkaMasuk, TombolMasuk } from '@/components/KerangkaMasuk';
import { Kolom, TombolKedua } from '@/components/Kolom';
import { api, pesanGalat } from '@/lib/api';
import { kembali } from '@/lib/navigasi';
import { warna } from '@/lib/theme';
import type { Pesan } from '@/lib/types';

const keMasuk = () => kembali('/login');

/** Meminta tautan pembuatan password baru. Passwordnya sendiri dibuat di halaman web yang dibuka dari email. */
export default function LayarLupaPassword() {
  const { akun } = useLocalSearchParams<{ akun?: string }>();
  const [isi, setIsi] = useState(akun ?? '');
  const [kolom, setKolom] = useState<string | undefined>();
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  const kirim = async () => {
    if (memuat) return;
    setGalat(null);
    setHasil(null);
    if (!isi.trim()) {
      setKolom('Isi dulu username atau email.');
      return;
    }
    setMemuat(true);
    try {
      setHasil((await api.post<Pesan>('/auth/lupa-password', { usernameAtauEmail: isi.trim() })).pesan);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setMemuat(false);
    }
  };

  return (
    <KerangkaMasuk judul="Lupa password" sub="Tautan untuk membuat password baru akan dikirim ke email akun Anda." onKembali={keMasuk}>
      <Kolom
        label="Username atau email"
        ikon="person-outline"
        value={isi}
        onChangeText={(t) => { setIsi(t); setKolom(undefined); setGalat(null); }}
        galat={kolom}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        maxLength={120}
        returnKeyType="send"
        onSubmitEditing={kirim}
        placeholder="Masukkan username atau email"
      />
      {hasil && <PitaInfo ikon="mail" skema="biru">{hasil}</PitaInfo>}
      <View>
        {galat && <PitaGalat>{galat}</PitaGalat>}
        {hasil ? (
          <TombolKedua judul="Kembali ke halaman masuk" ikon="arrow-back" onPress={keMasuk} />
        ) : (
          <TombolMasuk judul="Kirim tautan" onPress={kirim} memuat={memuat} />
        )}
      </View>
      {!hasil && <Text style={gaya.catatan}>Staf juga bisa minta manajer membuatkan password baru di menu Staf.</Text>}
    </KerangkaMasuk>
  );
}

const gaya = StyleSheet.create({
  catatan: { color: warna.teksRedup, fontSize: 13, lineHeight: 19, textAlign: 'center' },
});
