import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radius, warna } from '@/lib/theme';

import { Kerangka } from './Kerangka';
import type { NamaIkon } from './ui';

/** Aksen hijau mint di atas kartu gelap, serasi dengan halaman lain. */
export const MINT = '#a7f3d0';
/** Pasangan mint untuk angka yang mengurangi: beban, rugi, utang. */
export const KORAL = '#fda4af';

const HIASAN = {
  biru: 'rgba(54, 75, 220, 0.5)',
  hijau: 'rgba(5, 150, 105, 0.42)',
  merah: 'rgba(185, 28, 28, 0.42)',
} as const;

/** Kartu gelap di puncak halaman: satu angka utama beserta pendukungnya. */
export function KartuHero({ ikon, label, nilai, hiasan = 'biru', nilaiPanjang, children }: {
  ikon: NamaIkon;
  label: string;
  /** Kosong selama data dimuat. */
  nilai: string | null;
  hiasan?: keyof typeof HIASAN;
  /** Untuk teks seperti alamat: hurufnya lebih kecil dan boleh dua baris. */
  nilaiPanjang?: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={gaya.hero}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={[gaya.hiasan, { backgroundColor: HIASAN[hiasan] }]} />
      </View>
      <View style={gaya.barisLabel}>
        <View style={gaya.ikon}>
          <Ionicons name={ikon} size={18} color={MINT} accessible={false} />
        </View>
        <Text style={gaya.label}>{label}</Text>
      </View>
      {nilai === null ? (
        <Kerangka terang style={gaya.kerangkaNilai} />
      ) : (
        <Text style={[gaya.nilai, nilaiPanjang && gaya.nilaiPanjang]} numberOfLines={nilaiPanjang ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.6}>{nilai}</Text>
      )}
      {children}
    </View>
  );
}

export function DeretPil({ children }: { children: ReactNode }) {
  return <View style={gaya.deretPil}>{children}</View>;
}

export function PilHero({ ikon, teks, bahaya }: { ikon: NamaIkon; teks: string; bahaya?: boolean }) {
  return (
    <View style={[gaya.pil, bahaya && gaya.pilBahaya]}>
      <Ionicons name={ikon} size={13} color={bahaya ? KORAL : warna.putih} accessible={false} />
      <Text style={[gaya.teksPil, bahaya && { color: KORAL }]}>{teks}</Text>
    </View>
  );
}

/** Dua angka yang dibandingkan, masing-masing dengan batang terhadap nilai terbesar. */
export function BandingHero({ baris }: { baris: { label: string; teks: string; nilai: number; warnaBatang: string }[] }) {
  const terbesar = Math.max(1, ...baris.map((b) => Math.abs(b.nilai)));
  return (
    <View style={gaya.banding}>
      {baris.map((b) => (
        <View key={b.label} accessible accessibilityLabel={`${b.label} ${b.teks}`}>
          <View style={gaya.kepalaBanding}>
            <Text style={gaya.labelBanding} numberOfLines={1}>{b.label}</Text>
            <Text style={gaya.nilaiBanding}>{b.teks}</Text>
          </View>
          <View style={gaya.rel}>
            {b.nilai !== 0 && (
              <View style={[gaya.isiRel, { width: `${Math.max(2, (Math.abs(b.nilai) / terbesar) * 100)}%`, backgroundColor: b.warnaBatang }]} />
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

export function CatatanHero({ children }: { children: ReactNode }) {
  return <Text style={gaya.catatan}>{children}</Text>;
}

const gaya = StyleSheet.create({
  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasan: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70 },
  barisLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ikon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  label: { flex: 1, color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilai: { color: warna.putih, fontSize: 36, fontWeight: '800', letterSpacing: -1.1, marginTop: 6, fontVariant: ['tabular-nums'] },
  nilaiPanjang: { fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
  kerangkaNilai: { width: 190, height: 42, marginTop: 8 },

  deretPil: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  pilBahaya: { backgroundColor: 'rgba(253, 164, 175, 0.16)' },
  teksPil: { color: warna.putih, fontSize: 12, fontWeight: '700' },

  banding: { marginTop: 14, padding: 14, gap: 12, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  kepalaBanding: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  labelBanding: { flex: 1, minWidth: 0, color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  nilaiBanding: { color: warna.putih, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  rel: { height: 7, marginTop: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  isiRel: { height: '100%', borderRadius: 4 },

  catatan: { color: warna.teksTerang, fontSize: 12, lineHeight: 18, marginTop: 12 },
});
