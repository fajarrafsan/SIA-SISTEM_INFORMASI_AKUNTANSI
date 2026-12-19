import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Port bawaan backend Spring Boot (server.port di application.properties). */
export const PORT_BACKEND = 8010;

/**
 * Alamat server bawaan bila pengguna belum mengaturnya sendiri.
 *
 * Urutannya:
 * 1. EXPO_PUBLIC_API_URL dari berkas .env, bila diisi.
 * 2. Di web: host yang sama dengan halaman yang sedang dibuka.
 * 3. Saat dijalankan lewat Expo Go / dev client: alamat IP komputer yang
 *    menjalankan Metro. Backend berjalan di komputer yang sama, jadi ponsel
 *    di jaringan Wi-Fi yang sama dapat langsung menjangkaunya.
 * 4. Emulator Android: 10.0.2.2 adalah alias localhost komputer host.
 * 5. Selain itu: localhost.
 */
export function serverBawaan(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env && env.trim()) return rapikanServer(env);

  if (Platform.OS === 'web') {
    const host = globalThis.location?.hostname || 'localhost';
    return `http://${host}:${PORT_BACKEND}`;
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:${PORT_BACKEND}`;
    }
  }

  if (Platform.OS === 'android') return `http://10.0.2.2:${PORT_BACKEND}`;
  return `http://localhost:${PORT_BACKEND}`;
}

/** Menghapus garis miring di ujung dan menambahkan http:// bila lupa ditulis. */
export function rapikanServer(alamat: string): string {
  let hasil = alamat.trim().replace(/\/+$/, '');
  if (hasil.endsWith('/api')) hasil = hasil.slice(0, -4);
  if (!/^https?:\/\//i.test(hasil)) hasil = 'http://' + hasil;
  return hasil;
}

/**
 * Alamat lengkap dari yang diketik pengguna. Alamat IP tanpa {@code http://}
 * dan tanpa port dianggap komputer yang menjalankan Buku Konter, jadi port
 * bawaannya ditambahkan. Kosong berarti alamat bawaan.
 */
export function lengkapiServer(alamat: string): string {
  const teks = alamat.trim();
  if (!teks) return serverBawaan();
  const hasil = rapikanServer(teks);
  const ipSaja = /^(localhost|\d{1,3}(\.\d{1,3}){3})\/*$/i.test(teks);
  return ipSaja ? `${hasil}:${PORT_BACKEND}` : hasil;
}

export function serverRender(alamat: string): boolean {
  return /^https:\/\/[a-z0-9-]+\.onrender\.com(?::443)?(?:\/|$)/i.test(alamat);
}

/**
 * Server membuat tautan dengan alamatnya sendiri, yang bawaannya localhost.
 * Dari HP, localhost adalah HP itu sendiri, jadi diganti dengan alamat server
 * yang sedang dipakai aplikasi.
 */
export function tautanTerjangkau(tautan: string, server: string): string {
  return tautan.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?=\/|$)/i, server);
}
