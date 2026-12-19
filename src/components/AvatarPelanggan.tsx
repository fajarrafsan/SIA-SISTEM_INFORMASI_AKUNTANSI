import { StyleSheet, Text, View } from 'react-native';

import { nada, type Nada } from '@/lib/theme';

const PILIHAN_WARNA: Nada[] = ['biru', 'ungu', 'hijau', 'kuning', 'merah'];

/** Warna tetap per nama, agar pelanggan yang sama selalu dikenali dari warnanya. */
function warnaNama(nama: string): Nada {
  let hash = 0;
  for (const huruf of nama) hash = (hash * 31 + huruf.charCodeAt(0)) >>> 0;
  return PILIHAN_WARNA[hash % PILIHAN_WARNA.length];
}

function inisial(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  return ((kata[0]?.[0] ?? '?') + (kata[1]?.[0] ?? '')).toUpperCase();
}

/** Lingkaran berisi inisial pelanggan, seperti foto profil di aplikasi chat. */
export function AvatarPelanggan({ nama, ukuran = 46, terang }: { nama: string; ukuran?: number; terang?: boolean }) {
  const skema = nada[warnaNama(nama)];
  return (
    <View
      style={[
        gaya.avatar,
        { width: ukuran, height: ukuran, borderRadius: ukuran / 2, backgroundColor: terang ? 'rgba(255, 255, 255, 0.14)' : skema.latar },
      ]}
      accessible={false}
    >
      <Text style={[gaya.inisial, { fontSize: ukuran * 0.36, color: terang ? '#ffffff' : skema.teks }]}>{inisial(nama)}</Text>
    </View>
  );
}

const gaya = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  inisial: { fontWeight: '800', letterSpacing: 0.3 },
});
