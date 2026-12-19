import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { warna } from '@/lib/theme';

/**
 * Kotak berdenyut sebagai pengganti angka atau baris selama data dimuat.
 * {@code terang} untuk latar gelap.
 */
export function Kerangka({ style, terang }: { style?: StyleProp<ViewStyle>; terang?: boolean }) {
  const denyut = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const native = Platform.OS !== 'web';
    const putaran = Animated.loop(
      Animated.sequence([
        Animated.timing(denyut, { toValue: 1, duration: 650, useNativeDriver: native }),
        Animated.timing(denyut, { toValue: 0.45, duration: 650, useNativeDriver: native }),
      ]),
    );
    putaran.start();
    return () => putaran.stop();
  }, [denyut]);
  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Memuat"
      style={[gaya.kerangka, terang && gaya.terang, style, { opacity: denyut }]}
    />
  );
}

const gaya = StyleSheet.create({
  kerangka: { borderRadius: 10, backgroundColor: warna.garis },
  terang: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
});
