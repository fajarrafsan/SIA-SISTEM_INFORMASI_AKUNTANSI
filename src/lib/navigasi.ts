import { type Href, router } from 'expo-router';
import { Platform } from 'react-native';

import { warna } from './theme';

export function tampilkanBilahSamping(lebar: number): boolean {
  return Platform.OS === 'web' && lebar >= 1024;
}

export const opsiKepala = {
  headerStyle: { backgroundColor: warna.putih },
  headerTintColor: warna.teks,
  headerTitleStyle: { fontWeight: '700' as const },
  contentStyle: { backgroundColor: warna.latar },
};

/**
 * Kembali ke layar sebelumnya, atau ke {@code cadangan} bila layar ini dibuka
 * langsung dari tautan (misalnya memuat ulang halaman di versi web) sehingga
 * tidak ada riwayat untuk dituju.
 */
export function kembali(cadangan: Href): void {
  if (router.canGoBack()) router.back();
  else router.replace(cadangan);
}
