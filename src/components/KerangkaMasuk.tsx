import { Ionicons } from '@expo/vector-icons';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tekan } from '@/components/Daftar';
import { Merek } from '@/components/Merek';
import { StrukContoh } from '@/components/StrukContoh';
import { kembali } from '@/lib/navigasi';
import { warna } from '@/lib/theme';

type Halaman = 'masuk' | 'daftar';

/**
 * Bingkai halaman sebelum masuk: kepala gelap di HP, panel samping di layar
 * lebar. Masuk dan Daftar memakai kepala yang sama supaya tab keduanya tidak
 * bergeser saat berpindah.
 */
export function KerangkaMasuk({ sub, kaki, children, ...jenis }: {
  sub: string;
  /** Pelengkap di dasar halaman, misalnya alamat server. */
  kaki?: ReactNode;
  children: ReactNode;
} & ({ halaman: Halaman } | { judul: string; onKembali: () => void })) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Halaman yang tertutup halaman lain tetap terpasang di belakangnya.
  const tampil = useIsFocused();
  const bertab = 'halaman' in jenis;

  if (width >= 900) {
    return (
      <View style={gaya.layarLebar}>
        <View style={[gaya.panel, { paddingTop: insets.top + 36, paddingBottom: insets.bottom + 44 }]}>
          <View style={[gaya.strukPanel, { top: insets.top }]}>
            <StrukContoh besar={height >= 760 && width >= 1080} />
          </View>
          <Merek terang />
          <View style={gaya.pengantarPanel}>
            <Semboyan besar />
            <Text style={gaya.deskripsiPanel}>Catat penjualan, pantau saldo deposit, dan kelola kasbon di satu tempat.</Text>
          </View>
        </View>
        <ScrollView style={gaya.kolomFormLebar} contentContainerStyle={[gaya.isiLebar, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          <View style={gaya.form}>
            {bertab ? (
              <TabAkun aktif={jenis.halaman} />
            ) : (
              <>
                <TombolKembali onPress={jenis.onKembali} />
                <Text accessibilityRole="header" style={gaya.judul}>{jenis.judul}</Text>
              </>
            )}
            <Text style={[gaya.sub, !bertab && gaya.subJudul]}>{sub}</Text>
            {children}
            {kaki}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={gaya.layarPonsel} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {tampil && <StatusBar style="light" />}
      <ScrollView contentContainerStyle={gaya.isiPonsel} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[gaya.kepala, { paddingTop: insets.top + 16 }, bertab && { minHeight: insets.top + Math.min(260, Math.max(196, height * 0.31)) }]}>
          <View style={gaya.isiKepala}>
            {bertab ? <Merek terang kecil={width < 390} /> : <TombolKembali terang onPress={jenis.onKembali} />}
            {bertab ? (
              <Semboyan kecil={width < 390} />
            ) : (
              <View>
                <Text accessibilityRole="header" style={gaya.judulRingkas}>{jenis.judul}</Text>
                <Text style={gaya.subRingkas}>{sub}</Text>
              </View>
            )}
            {/* Di bawah lebar ini struk menabrak semboyan. */}
            {bertab && width >= 360 && (
              <View style={gaya.strukKepala}>
                <View style={gaya.celah} />
                <StrukContoh />
              </View>
            )}
          </View>
        </View>
        <View style={[gaya.lembar, { paddingBottom: insets.bottom + 18 }]}>
          <View style={[gaya.form, gaya.formPonsel]}>
            {bertab && (
              <>
                <TabAkun aktif={jenis.halaman} />
                <Text style={gaya.sub}>{sub}</Text>
              </>
            )}
            {children}
            {kaki && <View style={gaya.kaki}>{kaki}</View>}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Semboyan({ besar, kecil }: { besar?: boolean; kecil?: boolean }) {
  return (
    <Text accessibilityRole="header" style={[gaya.semboyan, besar && gaya.semboyanBesar, kecil && gaya.semboyanKecil]}>
      Pembukuan{'\n'}<Text style={gaya.aksen}>konter pulsa.</Text>
    </Text>
  );
}

function TombolKembali({ terang, onPress }: { terang?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Kembali" style={(s) => [gaya.tombolKembali, terang && gaya.tombolKembaliTerang, tekan(s)]}>
      <Ionicons name="arrow-back" size={22} color={terang ? warna.putih : warna.teks} accessible={false} />
    </Pressable>
  );
}

const TAB: { halaman: Halaman; judul: string; buka: () => void }[] = [
  { halaman: 'masuk', judul: 'Masuk', buka: () => kembali('/login') },
  { halaman: 'daftar', judul: 'Daftar', buka: () => router.push('/register') },
];

function TabAkun({ aktif }: { aktif: Halaman }) {
  return (
    <View style={gaya.tab} accessibilityRole="tablist">
      {TAB.map(({ halaman, judul, buka }) => {
        const terpilih = halaman === aktif;
        return (
          <Pressable
            key={halaman}
            onPress={terpilih ? undefined : buka}
            accessibilityRole="tab"
            accessibilityLabel={judul}
            accessibilityState={{ selected: terpilih }}
            aria-selected={terpilih}
            style={(s) => [gaya.pilihanTab, terpilih ? gaya.pilihanAktif : tekan(s)]}
          >
            <Text style={[gaya.teksTab, terpilih && gaya.teksTabAktif]}>{judul}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Tombol biru utama halaman Masuk dan Daftar akun. */
export function TombolMasuk({ judul, onPress, memuat }: { judul: string; onPress: () => void; memuat?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={memuat}
      accessibilityRole="button"
      accessibilityLabel={judul}
      accessibilityState={{ disabled: memuat, busy: memuat }}
      style={(s) => [gaya.tombolMasuk, memuat && { opacity: 0.7 }, tekan(s)]}
    >
      {memuat ? <ActivityIndicator color={warna.putih} /> : <Text style={gaya.teksMasuk}>{judul}</Text>}
    </Pressable>
  );
}

const gaya = StyleSheet.create({
  semboyan: { color: warna.putih, fontSize: 31, fontWeight: '800', lineHeight: 35, letterSpacing: -1.1 },
  semboyanKecil: { fontSize: 28, lineHeight: 32, letterSpacing: -1 },
  semboyanBesar: { fontSize: 54, lineHeight: 57, letterSpacing: -2.3 },
  aksen: { color: warna.utamaLembut },

  // layar lebar
  layarLebar: { flex: 1, flexDirection: 'row', backgroundColor: warna.putih },
  panel: { flex: 1.08, minWidth: 0, justifyContent: 'space-between', paddingHorizontal: 48, backgroundColor: warna.navyGelap, overflow: 'hidden' },
  strukPanel: { position: 'absolute', right: 48 },
  pengantarPanel: { gap: 14 },
  deskripsiPanel: { color: warna.teksTerang, fontSize: 16, lineHeight: 25, maxWidth: 360 },
  kolomFormLebar: { flex: 1, minWidth: 0 },
  isiLebar: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },

  // ponsel
  layarPonsel: { flex: 1, backgroundColor: warna.putih },
  isiPonsel: { flexGrow: 1 },
  kepala: { alignItems: 'center', paddingHorizontal: 22, paddingBottom: 48, backgroundColor: warna.navyGelap },
  strukKepala: { position: 'absolute', top: 0, right: 0, alignItems: 'center' },
  celah: { width: 130, height: 6, marginBottom: -3, borderRadius: 3, backgroundColor: '#060a18' },
  isiKepala: { flexGrow: 1, width: '100%', maxWidth: 400, justifyContent: 'space-between', gap: 18 },
  judulRingkas: { color: warna.putih, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  subRingkas: { color: warna.teksTerang, fontSize: 14, lineHeight: 20, marginTop: 3 },
  lembar: { flexGrow: 1, alignItems: 'center', marginTop: -28, paddingHorizontal: 22, paddingTop: 22, backgroundColor: warna.putih, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  formPonsel: { flexGrow: 1 },
  kaki: { marginTop: 'auto' },

  tombolKembali: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  tombolKembaliTerang: { backgroundColor: 'rgba(255, 255, 255, 0.2)' },

  // tab
  tab: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 18, backgroundColor: warna.latar },
  pilihanTab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  pilihanAktif: { backgroundColor: warna.putih, boxShadow: '0 1px 4px rgba(20, 30, 59, 0.14)' },
  teksTab: { color: warna.teksRedup, fontSize: 15, fontWeight: '700' },
  teksTabAktif: { color: warna.utamaTua, fontWeight: '800' },

  // formulir
  form: { width: '100%', maxWidth: 400, gap: 18 },
  judul: { color: warna.teks, fontSize: 30, fontWeight: '800', letterSpacing: -0.9 },
  sub: { color: warna.teksRedup, fontSize: 14, lineHeight: 20 },
  subJudul: { marginTop: -12 },
  tombolMasuk: { height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: warna.utama, boxShadow: '0 8px 18px rgba(54, 75, 220, 0.28)' },
  teksMasuk: { color: warna.putih, fontSize: 17, fontWeight: '800' },
});
