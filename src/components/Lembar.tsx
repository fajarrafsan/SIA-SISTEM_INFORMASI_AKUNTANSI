import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { NamaIkon } from '@/components/ui';
import { nada, warna, type Nada } from '@/lib/theme';

/**
 * Lembar yang muncul dari bawah layar untuk formulir dan rincian singkat.
 * {@code kaki} tetap terlihat saat isinya digulir. Selama {@code terkunci},
 * lembar tidak bisa ditutup; {@code abaikanLatar} membuat ketukan di luar
 * lembar tidak menutupnya, agar ketikan tidak hilang tanpa sengaja.
 */
export function Lembar({ judul, sub, ikon, skema = 'biru', onTutup, terkunci, abaikanLatar, kaki, children }: {
  judul: string;
  sub?: string;
  ikon: NamaIkon;
  skema?: Nada;
  onTutup: () => void;
  terkunci?: boolean;
  abaikanLatar?: boolean;
  kaki?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const tutup = () => {
    if (!terkunci) onTutup();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={tutup}>
      <KeyboardAvoidingView style={gaya.wadah} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => !abaikanLatar && tutup()} accessible={false}>
          <View style={gaya.tirai} />
        </Pressable>
        <View style={[gaya.lembar, { maxHeight: height * 0.92, paddingBottom: 14 + insets.bottom }]}>
          <View style={gaya.pegangan} />
          <View style={gaya.kepala}>
            <View style={[gaya.ikon, { backgroundColor: nada[skema].latar }]}>
              <Ionicons name={ikon} size={22} color={nada[skema].teks} accessible={false} />
            </View>
            <View style={gaya.teks}>
              <Text accessibilityRole="header" style={gaya.judul}>{judul}</Text>
              {sub ? <Text style={gaya.sub} numberOfLines={1}>{sub}</Text> : null}
            </View>
            <Pressable
              onPress={tutup}
              disabled={terkunci}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              hitSlop={6}
              style={({ pressed }) => [gaya.tutup, pressed && gaya.ditekan]}
            >
              <Ionicons name="close" size={20} color={warna.teksSekunder} accessible={false} />
            </Pressable>
          </View>
          <ScrollView style={gaya.gulir} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {kaki}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const gaya = StyleSheet.create({
  wadah: { flex: 1, justifyContent: 'flex-end' },
  tirai: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  lembar: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    backgroundColor: warna.putih,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  pegangan: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: warna.garisInput, marginBottom: 14 },
  kepala: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  ikon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  teks: { flex: 1, minWidth: 0 },
  judul: { color: warna.teks, fontSize: 18, fontWeight: '800' },
  sub: { color: warna.teksRedup, fontSize: 13, marginTop: 1 },
  tutup: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  gulir: { flexGrow: 0, flexShrink: 1, marginHorizontal: -18 },
  isi: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14 },
});
