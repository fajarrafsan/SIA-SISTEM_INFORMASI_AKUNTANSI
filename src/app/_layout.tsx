import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Memuat } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { opsiKepala } from '@/lib/navigasi';
import { PeriodeProvider, usePeriodeAktif } from '@/lib/periode';
import { warna } from '@/lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PeriodeProvider>
          <StatusBar style="dark" />
          <Navigasi />
        </PeriodeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

/**
 * Layar di dalam (app) hanya bisa dibuka setelah masuk; layar masuk dan
 * daftar hanya bisa dibuka sebelum masuk. Expo Router memindahkan pengguna
 * secara otomatis saat status login berubah.
 */
function Navigasi() {
  const { status } = useAuth();
  const { atur } = usePeriodeAktif();
  const masuk = status === 'masuk';

  // Pilihan periode milik sesi sebelumnya tidak dibawa ke pengguna berikutnya.
  useEffect(() => {
    if (status === 'keluar') atur(null);
  }, [status, atur]);

  if (status === 'memuat') {
    return (
      <View style={{ flex: 1, backgroundColor: warna.latar }}>
        <Memuat teks="Membuka Buku Konter…" />
      </View>
    );
  }

  return (
    <Stack screenOptions={opsiKepala}>
      <Stack.Protected guard={masuk}>
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!masuk}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="register" options={{ title: 'Daftar akun', headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="lupa-password" options={{ title: 'Lupa password', headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="server" options={{ title: 'Alamat server', presentation: 'modal' }} />
    </Stack>
  );
}
