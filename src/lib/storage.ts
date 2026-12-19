import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Penyimpanan kecil yang bertahan antar sesi aplikasi.
 *
 * Di Android dan iOS memakai SecureStore (Keystore / Keychain) karena isinya
 * token login. SecureStore tidak tersedia di web, jadi versi web memakai
 * localStorage — cukup untuk keperluan pengembangan.
 */
export const KUNCI = {
  token: 'sia.token',
  kedaluwarsa: 'sia.kedaluwarsa',
  diperbarui: 'sia.diperbarui',
  pengguna: 'sia.pengguna',
  server: 'sia.server',
  namaToko: 'sia.namaToko',
} as const;

/** Pesanan yang belum tersimpan, terpisah untuk tiap pengguna HP ini. */
export const kunciDraf = (penggunaId: number) => `sia.draf.${penggunaId}`;

export async function baca(kunci: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return globalThis.localStorage?.getItem(kunci) ?? null;
    }
    return await SecureStore.getItemAsync(kunci);
  } catch {
    return null;
  }
}

export async function simpan(kunci: string, nilai: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (nilai === null) globalThis.localStorage?.removeItem(kunci);
      else globalThis.localStorage?.setItem(kunci, nilai);
      return;
    }
    if (nilai === null) await SecureStore.deleteItemAsync(kunci);
    else await SecureStore.setItemAsync(kunci, nilai);
  } catch {
    // Penyimpanan gagal (misalnya mode privat di browser): aplikasi tetap
    // berjalan, hanya saja login tidak diingat setelah ditutup.
  }
}
