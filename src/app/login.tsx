import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { PitaInfo, tekan } from '@/components/Daftar';
import { PitaGalat } from '@/components/FormUang';
import { KerangkaMasuk, TombolMasuk } from '@/components/KerangkaMasuk';
import { Kolom, TombolKedua, TombolMata, type IsianTeks } from '@/components/Kolom';
import { api, ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { serverRender, tautanTerjangkau } from '@/lib/config';
import { radius, warna } from '@/lib/theme';
import type { HasilDaftar } from '@/lib/types';

export default function LayarMasuk() {
  const { masuk, server, pesanKeluar } = useAuth();
  const diRender = serverRender(server);
  const isianSandi = useRef<IsianTeks>(null);
  const percobaan = useRef<AbortController | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [lihatSandi, setLihatSandi] = useState(false);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<ApiError | null>(null);
  const [kolom, setKolom] = useState<{ username?: string; password?: string }>({});
  const [kirimUlang, setKirimUlang] = useState<{ proses: boolean; hasil?: HasilDaftar; galat?: string }>({ proses: false });

  const batalkan = useCallback(() => {
    percobaan.current?.abort();
    percobaan.current = null;
    setProses(false);
  }, []);

  useFocusEffect(useCallback(() => batalkan, [batalkan]));

  const ubah = (nama: 'username' | 'password', teks: string) => {
    (nama === 'username' ? setUsername : setPassword)(teks);
    setGalat(null);
    setKolom((lama) => ({ ...lama, [nama]: undefined }));
  };

  const kirim = async () => {
    if (percobaan.current) return;
    const kurang = {
      username: username.trim() ? undefined : 'Isi dulu username.',
      password: password ? undefined : 'Isi dulu password.',
    };
    setKolom(kurang);
    setGalat(null);
    if (kurang.username || kurang.password) return;
    const pengendali = new AbortController();
    percobaan.current = pengendali;
    setProses(true);
    setKirimUlang({ proses: false });
    try {
      await masuk(username, password, pengendali.signal);
    } catch (e) {
      if (!pengendali.signal.aborted) setGalat(e instanceof ApiError ? e : new ApiError(0, pesanGalat(e)));
    } finally {
      if (percobaan.current === pengendali) {
        percobaan.current = null;
        setProses(false);
      }
    }
  };

  const cekServer = async () => {
    try {
      await Linking.openURL(`${server}/api/status`);
    } catch {
      setGalat(new ApiError(0, 'Browser tidak bisa dibuka. Periksa koneksi internet lalu coba lagi.'));
    }
  };

  const mintaKirimUlang = async () => {
    setKirimUlang({ proses: true });
    try {
      const hasil = await api.post<HasilDaftar>('/auth/kirim-ulang-verifikasi', {
        usernameAtauEmail: username.trim(),
      });
      setKirimUlang({ proses: false, hasil });
    } catch (e) {
      setKirimUlang({ proses: false, galat: pesanGalat(e) });
    }
  };

  const tautanAktivasi = kirimUlang.hasil?.tautanAktivasi;
  // Status 403 juga dipakai untuk akun yang belum disetujui atau dicabut; kirim ulang email tidak menolong di sana.
  const belumVerifikasi = galat?.status === 403 && /verifikasi/i.test(galat.message);

  return (
    <KerangkaMasuk
      halaman="masuk"
      sub="Pakai akun yang sama dengan Buku Konter di web."
      kaki={
        <Pressable
          onPress={() => router.push('/server')}
          style={(s) => [gaya.server, tekan(s)]}
          accessibilityRole="button"
          accessibilityLabel="Ubah alamat server"
          accessibilityHint={server}
        >
          <Ionicons name="server-outline" size={15} color={warna.teksRedup} accessible={false} />
          <Text style={gaya.teksServer} numberOfLines={1}>{server.replace(/^https?:\/\//, '')}</Text>
          <Ionicons name="chevron-forward" size={14} color={warna.teksSamar} accessible={false} />
        </Pressable>
      }
    >
      {pesanKeluar && !galat && <PitaInfo ikon="time" skema="kuning">{pesanKeluar}</PitaInfo>}

      <Kolom
        label="Username"
        ikon="person-outline"
        value={username}
        onChangeText={(t) => ubah('username', t)}
        galat={kolom.username}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => isianSandi.current?.focus()}
        placeholder="Masukkan username"
      />
      <Kolom
        ref={isianSandi}
        label="Password"
        ikon="lock-closed-outline"
        value={password}
        onChangeText={(t) => ubah('password', t)}
        galat={kolom.password}
        secureTextEntry={!lihatSandi}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={kirim}
        placeholder="Masukkan password"
        aksesori={<TombolMata terlihat={lihatSandi} onUbah={setLihatSandi} />}
      />
      <Pressable
        onPress={() => router.push({ pathname: '/lupa-password', params: { akun: username.trim() } })}
        accessibilityRole="button"
        style={(s) => [gaya.lupa, tekan(s)]}
      >
        <Text style={gaya.teksLupa}>Lupa password?</Text>
      </Pressable>

      <View accessibilityLiveRegion="polite">
        {proses && diRender && (
          <PitaInfo ikon="cloud-outline" skema="biru">Menunggu respons server. Setelah lama tidak dipakai, server perlu waktu untuk aktif kembali.</PitaInfo>
        )}
        {galat && <PitaGalat>{galat.message}</PitaGalat>}
        <TombolMasuk judul="Masuk" onPress={kirim} memuat={proses} />
      </View>

      {proses && diRender && <TombolKedua judul="Batal" ikon="close-outline" onPress={batalkan} />}
      {galat?.status === 0 && (diRender
        ? <TombolKedua judul="Cek server di browser" ikon="open-outline" onPress={cekServer} />
        : <TombolKedua judul="Ubah alamat server" ikon="server-outline" onPress={() => router.push('/server')} />
      )}

      {belumVerifikasi && (
        <View style={gaya.verifikasi}>
          {kirimUlang.hasil && <PitaInfo ikon="mail" skema={kirimUlang.hasil.emailTerkirim ? 'hijau' : 'kuning'}>{kirimUlang.hasil.pesan}</PitaInfo>}
          {kirimUlang.galat ? <PitaGalat>{kirimUlang.galat}</PitaGalat> : null}
          {tautanAktivasi ? (
            <TombolKedua judul="Buka tautan aktivasi" ikon="open-outline" onPress={() => Linking.openURL(tautanTerjangkau(tautanAktivasi, server))} />
          ) : (
            <TombolKedua judul="Kirim ulang tautan verifikasi" ikon="mail-unread-outline" memuat={kirimUlang.proses} onPress={mintaKirimUlang} />
          )}
        </View>
      )}
    </KerangkaMasuk>
  );
}

const gaya = StyleSheet.create({
  verifikasi: { gap: 10 },
  lupa: { alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center', paddingHorizontal: 4, marginVertical: -10 },
  teksLupa: { color: warna.utamaTua, fontSize: 14, fontWeight: '700' },
  server: { alignSelf: 'center', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.penuh },
  teksServer: { flexShrink: 1, color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
});
