import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { nada, radius, warna, type Nada } from '@/lib/theme';

import type { NamaIkon } from './ui';

export interface ButirPilihan {
  id: number;
  judul: string;
  subjudul?: string;
  kanan?: string;
  nonaktif?: boolean;
  ikon?: NamaIkon;
  skema?: Nada;
}

/** Lembar pilihan dengan kotak cari — dipakai memilih akun, pelanggan, dan produk. */
export function PilihModal({
  terlihat,
  judul,
  butir,
  onPilih,
  onTutup,
  teksKosong = 'Tidak ada data.',
}: {
  terlihat: boolean;
  judul: string;
  butir: ButirPilihan[];
  onPilih: (id: number) => void;
  onTutup: () => void;
  teksKosong?: string;
}) {
  const insets = useSafeAreaInsets();
  const [cari, setCari] = useState('');

  const tersaring = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    if (!kata) return butir;
    return butir.filter(
      (b) => b.judul.toLowerCase().includes(kata) || (b.subjudul ?? '').toLowerCase().includes(kata),
    );
  }, [butir, cari]);

  return (
    <Modal visible={terlihat} transparent animationType="slide" onRequestClose={onTutup}>
      <Pressable style={gaya.latar} onPress={onTutup} accessibilityLabel="Tutup" />
      <View style={[gaya.lembar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={gaya.pegangan} />
        <View style={gaya.kepala}>
          <Text style={gaya.judul}>{judul}</Text>
          <Pressable onPress={onTutup} hitSlop={10} accessibilityLabel="Tutup">
            <Ionicons name="close" size={22} color={warna.teksRedup} />
          </Pressable>
        </View>
        <View style={gaya.kotakCari}>
          <Ionicons name="search" size={16} color={warna.teksSamar} />
          <TextInput
            value={cari}
            onChangeText={setCari}
            placeholder="Cari…"
            placeholderTextColor={warna.teksSamar}
            accessibilityLabel="Cari"
            style={[gaya.isianCari, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
        <FlatList
          data={tersaring}
          keyExtractor={(b) => String(b.id)}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 460 }}
          ListEmptyComponent={<Text style={gaya.kosong}>{teksKosong}</Text>}
          renderItem={({ item }) => (
            <Pressable
              disabled={item.nonaktif}
              accessibilityRole="button"
              onPress={() => {
                onPilih(item.id);
                setCari('');
              }}
              style={({ pressed }) => [gaya.butir, pressed && { backgroundColor: warna.latarLembut }, item.nonaktif && { opacity: 0.45 }]}
            >
              {item.ikon && (
                <View style={[gaya.ikonButir, { backgroundColor: nada[item.skema ?? 'netral'].latar }]}>
                  <Ionicons name={item.ikon} size={19} color={nada[item.skema ?? 'netral'].teks} accessible={false} />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={gaya.judulButir}>{item.judul}</Text>
                {item.subjudul ? <Text style={gaya.subButir}>{item.subjudul}</Text> : null}
              </View>
              {item.kanan ? <Text style={gaya.kanan}>{item.kanan}</Text> : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const gaya = StyleSheet.create({
  latar: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  lembar: {
    backgroundColor: warna.putih,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: warna.garisInput, marginBottom: 10 },
  kepala: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  judul: { fontSize: 17, fontWeight: '700', color: warna.teks },
  kotakCari: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: warna.garisInput,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  isianCari: { flex: 1, minWidth: 0, minHeight: 44, fontSize: 15, color: warna.teks },
  butir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: warna.garis,
    minHeight: 52,
  },
  ikonButir: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  judulButir: { fontSize: 15, fontWeight: '600', color: warna.teks },
  subButir: { fontSize: 12, color: warna.teksRedup, marginTop: 2 },
  kanan: { fontSize: 13, color: warna.teksSekunder, fontVariant: ['tabular-nums'] },
  kosong: { textAlign: 'center', color: warna.teksRedup, paddingVertical: 24 },
});
