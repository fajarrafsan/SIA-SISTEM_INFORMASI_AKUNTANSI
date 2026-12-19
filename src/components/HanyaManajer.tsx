import { StyleSheet, View } from 'react-native';

import { gayaLayar, KartuKosong } from './Daftar';

/** Pengganti halaman yang aksinya akan ditolak server bila dibuka staf. */
export function HanyaManajer({ teks }: { teks: string }) {
  return (
    <View style={[gayaLayar.layar, gaya.isi]}>
      <KartuKosong ikon="lock-closed-outline" judul="Khusus manajer" teks={teks} />
    </View>
  );
}

const gaya = StyleSheet.create({
  isi: { padding: 16 },
});
