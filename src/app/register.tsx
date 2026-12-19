import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { PitaInfo } from '@/components/Daftar';
import { PitaGalat } from '@/components/FormUang';
import { KerangkaMasuk, TombolMasuk } from '@/components/KerangkaMasuk';
import { Kolom, TombolKedua, TombolMata, type IsianTeks } from '@/components/Kolom';
import { api, ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { tautanTerjangkau } from '@/lib/config';
import { kembali } from '@/lib/navigasi';
import { warna } from '@/lib/theme';
import type { HasilDaftar } from '@/lib/types';

const URUTAN = ['username', 'email', 'password', 'ulang'] as const;
type NamaKolom = (typeof URUTAN)[number];
type GalatKolom = Partial<Record<NamaKolom, string>>;

/** Sama dengan syarat di server. */
const PANJANG_PASSWORD = 8;

function petunjukSandi(password: string): string {
  if (!password) return `Minimal ${PANJANG_PASSWORD} karakter, jangan yang mudah ditebak.`;
  const kurang = PANJANG_PASSWORD - password.length;
  return kurang > 0 ? `Kurang ${kurang} karakter lagi.` : 'Panjangnya sudah cukup.';
}

const keMasuk = () => kembali('/login');

/** Server menolak username atau email kembar dengan pesan umum; di sini pesannya ditaruh di kolom yang dimaksud. */
function galatPerKolom(e: ApiError): GalatKolom {
  if (Object.keys(e.kolom).length > 0) return e.kolom;
  if (e.status === 0) return {};
  if (/^username\b/i.test(e.message)) return { username: e.message };
  if (/^email\b/i.test(e.message)) return { email: e.message };
  if (/^password\b/i.test(e.message)) return { password: e.message };
  return {};
}

export default function LayarDaftar() {
  const [isi, setIsi] = useState<Record<NamaKolom, string>>({ username: '', email: '', password: '', ulang: '' });
  const [kolom, setKolom] = useState<GalatKolom>({});
  const [galat, setGalat] = useState<ApiError | null>(null);
  const [lihatSandi, setLihatSandi] = useState(false);
  const [proses, setProses] = useState(false);
  const [hasil, setHasil] = useState<HasilDaftar | null>(null);

  const isian = {
    username: useRef<IsianTeks>(null),
    email: useRef<IsianTeks>(null),
    password: useRef<IsianTeks>(null),
    ulang: useRef<IsianTeks>(null),
  };

  const ubah = (nama: NamaKolom) => (teks: string) => {
    setIsi((lama) => ({ ...lama, [nama]: teks }));
    setGalat(null);
    // Pesan "belum sama" ikut hilang saat password di atasnya yang dibetulkan.
    setKolom((lama) => ({ ...lama, [nama]: undefined, ...(nama === 'password' && { ulang: undefined }) }));
  };

  const tunjukkan = (baru: GalatKolom) => {
    setKolom(baru);
    const pertama = URUTAN.find((nama) => baru[nama]);
    if (pertama) isian[pertama].current?.focus();
    return !!pertama;
  };

  const kirim = async () => {
    if (proses) return;
    const username = isi.username.trim();
    const email = isi.email.trim();
    const kurang: GalatKolom = {};
    if (!username) kurang.username = 'Isi dulu username.';
    else if (username.length < 3) kurang.username = 'Username minimal 3 karakter.';
    if (!email) kurang.email = 'Isi dulu email.';
    else if (!/^\S+@\S+$/.test(email)) kurang.email = 'Alamat emailnya belum lengkap.';
    if (!isi.password.trim()) kurang.password = 'Isi dulu password.';
    else if (isi.password.length < PANJANG_PASSWORD) kurang.password = `Password minimal ${PANJANG_PASSWORD} karakter.`;
    if (!isi.ulang) kurang.ulang = 'Ketik ulang password di atas.';
    else if (isi.ulang !== isi.password) kurang.ulang = 'Belum sama dengan password di atas.';
    setGalat(null);
    if (tunjukkan(kurang)) return;

    setProses(true);
    try {
      setHasil(await api.post<HasilDaftar>('/auth/register', { username, email, password: isi.password }));
    } catch (e) {
      const galatApi = e instanceof ApiError ? e : new ApiError(0, pesanGalat(e));
      if (!tunjukkan(galatPerKolom(galatApi))) setGalat(galatApi);
    } finally {
      setProses(false);
    }
  };

  if (hasil) return <AkunDibuat hasil={hasil} username={isi.username.trim()} email={isi.email.trim()} onHasil={setHasil} />;

  const sandiSama = isi.ulang.length > 0 && isi.ulang === isi.password;

  return (
    <KerangkaMasuk halaman="daftar" sub="Akun pertama menjadi manajer. Akun berikutnya menjadi staf dan perlu disetujui manajer.">
      <Kolom
        ref={isian.username}
        label="Username"
        ikon="person-outline"
        value={isi.username}
        onChangeText={ubah('username')}
        galat={kolom.username}
        petunjuk="Minimal 3 karakter. Dipakai untuk masuk."
        maxLength={60}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => isian.email.current?.focus()}
        placeholder="Contoh: budi"
      />
      <Kolom
        ref={isian.email}
        label="Email"
        ikon="mail-outline"
        value={isi.email}
        onChangeText={ubah('email')}
        galat={kolom.email}
        petunjuk="Tautan verifikasi dikirim ke alamat ini."
        maxLength={120}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => isian.password.current?.focus()}
        placeholder="nama@email.com"
      />
      <Kolom
        ref={isian.password}
        label="Password"
        ikon="lock-closed-outline"
        value={isi.password}
        onChangeText={ubah('password')}
        galat={kolom.password}
        secureTextEntry={!lihatSandi}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => isian.ulang.current?.focus()}
        placeholder="Buat password"
        petunjuk={petunjukSandi(isi.password)}
        aksesori={<TombolMata terlihat={lihatSandi} onUbah={setLihatSandi} />}
      />
      <Kolom
        ref={isian.ulang}
        label="Ulangi password"
        ikon="lock-closed-outline"
        value={isi.ulang}
        onChangeText={ubah('ulang')}
        galat={kolom.ulang}
        secureTextEntry={!lihatSandi}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={kirim}
        placeholder="Ketik sekali lagi"
        aksesori={sandiSama && (
          <View style={gaya.sama} accessible accessibilityLabel="Password sudah sama">
            <Ionicons name="checkmark-circle" size={22} color={warna.hijau} accessible={false} />
          </View>
        )}
      />

      <View>
        {galat && <PitaGalat>{galat.message}</PitaGalat>}
        <TombolMasuk judul="Buat akun" onPress={kirim} memuat={proses} />
      </View>
      {galat?.status === 0 && <TombolKedua judul="Ubah alamat server" ikon="server-outline" onPress={() => router.push('/server')} />}
    </KerangkaMasuk>
  );
}

/** Akun baru belum bisa dipakai sebelum emailnya diverifikasi, jadi langkah berikutnya ditunjukkan di sini. */
function AkunDibuat({ hasil, username, email, onHasil }: {
  hasil: HasilDaftar;
  username: string;
  email: string;
  onHasil: (hasil: HasilDaftar) => void;
}) {
  const { server } = useAuth();
  const [ulang, setUlang] = useState<{ proses: boolean; sudah?: boolean; galat?: string }>({ proses: false });
  const { emailTerkirim, tautanAktivasi, perluPersetujuan } = hasil;

  const kirimUlang = async () => {
    setUlang({ proses: true });
    try {
      onHasil({ ...(await api.post<HasilDaftar>('/auth/kirim-ulang-verifikasi', { usernameAtauEmail: username })), perluPersetujuan });
      setUlang({ proses: false, sudah: true });
    } catch (e) {
      setUlang({ proses: false, galat: pesanGalat(e) });
    }
  };

  return (
    <KerangkaMasuk judul="Akun dibuat" sub={perluPersetujuan ? 'Tinggal dua langkah sebelum bisa dipakai.' : 'Tinggal satu langkah sebelum bisa dipakai.'} onKembali={keMasuk}>
      <View style={gaya.hasil}>
        <View style={[gaya.ikonHasil, !emailTerkirim && { backgroundColor: warna.kuningMuda }]}>
          <Ionicons name={emailTerkirim ? 'mail-unread' : 'key'} size={34} color={emailTerkirim ? warna.hijauTua : warna.kuningTua} accessible={false} />
        </View>
        <Text accessibilityRole="header" aria-level={2} style={gaya.judulHasil}>{emailTerkirim ? 'Cek email Anda' : 'Aktifkan akun Anda'}</Text>
        <Text style={gaya.teksHasil}>
          {emailTerkirim ? (
            <>Tautan verifikasi dikirim ke <Text style={gaya.tebal}>{email}</Text>. Ketuk tautannya, lalu kembali ke sini untuk masuk. Kalau tidak ketemu, cek folder Spam.</>
          ) : tautanAktivasi ? (
            <>Email verifikasi gagal terkirim, jadi akun <Text style={gaya.tebal}>{username}</Text> diaktifkan lewat tombol di bawah. Setelah itu kembali ke sini untuk masuk.</>
          ) : (
            <>Email verifikasi untuk <Text style={gaya.tebal}>{username}</Text> gagal terkirim. Minta kirim ulang lewat tombol di bawah.</>
          )}
        </Text>
      </View>

      {perluPersetujuan && <PitaInfo ikon="shield-checkmark" skema="biru">Supaya bisa masuk, akun ini juga harus disetujui manajer di menu Lainnya, lalu Staf.</PitaInfo>}
      {ulang.sudah && emailTerkirim && <PitaInfo ikon="checkmark-circle" skema="hijau">Tautan yang baru sudah dikirim. Tautan sebelumnya tidak berlaku lagi.</PitaInfo>}
      {ulang.galat && <PitaGalat>{ulang.galat}</PitaGalat>}

      {tautanAktivasi ? (
        <>
          <TombolMasuk judul="Aktifkan akun" onPress={() => Linking.openURL(tautanTerjangkau(tautanAktivasi, server))} />
          <TombolKedua judul="Ke halaman masuk" ikon="log-in-outline" onPress={keMasuk} />
        </>
      ) : (
        <>
          <TombolMasuk judul="Ke halaman masuk" onPress={keMasuk} />
          <TombolKedua judul="Kirim ulang email" ikon="refresh" memuat={ulang.proses} onPress={kirimUlang} />
        </>
      )}
    </KerangkaMasuk>
  );
}

const gaya = StyleSheet.create({
  sama: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hasil: { alignItems: 'center', paddingTop: 10, paddingBottom: 4 },
  ikonHasil: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.hijauMuda },
  judulHasil: { color: warna.teks, fontSize: 22, fontWeight: '800', letterSpacing: -0.5, marginTop: 16, textAlign: 'center' },
  teksHasil: { color: warna.teksRedup, fontSize: 14, lineHeight: 21, marginTop: 6, textAlign: 'center' },
  tebal: { color: warna.teks, fontWeight: '800' },
});
