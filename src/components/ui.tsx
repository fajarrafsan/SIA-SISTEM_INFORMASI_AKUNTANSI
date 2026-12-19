import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';

import { ApiError } from '@/lib/api';
import { bayangan, Nada, nada, radius, warna } from '@/lib/theme';

export type NamaIkon = ComponentProps<typeof Ionicons>['name'];

// ------------------------------------------------------------------ tata letak

interface PropsLayar {
  children: ReactNode;
  onRefresh?: () => void;
  menyegarkan?: boolean;
  /** Ruang kosong di bawah agar konten tidak tertutup tombol melayang. */
  ruangBawah?: boolean;
}

/** Layar bergulir standar dengan tarik-untuk-menyegarkan opsional. */
export function Layar({ children, onRefresh, menyegarkan = false, ruangBawah }: PropsLayar) {
  const { width } = useWindowDimensions();
  return (
    <ScrollView
      style={gaya.layar}
      contentContainerStyle={[gaya.isiLayar, width >= 768 && gaya.isiLebar, ruangBawah && { paddingBottom: 96 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={menyegarkan} onRefresh={onRefresh} tintColor={warna.navy} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

/** Layar form: menggeser isi saat keyboard muncul. */
export function LayarForm({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: warna.latar }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        style={gaya.layar}
        contentContainerStyle={[gaya.isiLayar, width >= 768 && gaya.isiLebar, gaya.isiForm]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function KepalaLayar({ judul, aksi }: { judul: string; aksi?: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <View style={gaya.kepalaLayar}>
      <Text accessibilityRole="header" style={[gaya.judulLayar, width >= 768 && gaya.judulLayarLebar]}>{judul}</Text>
      {aksi}
    </View>
  );
}

export function Kartu({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [gaya.kartu, style, pressed && gaya.tertekan]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[gaya.kartu, style]}>{children}</View>;
}

export function JudulBagian({ children, aksi }: { children: ReactNode; aksi?: ReactNode }) {
  return (
    <View style={gaya.judulBagian}>
      <Text accessibilityRole="header" aria-level={2} style={gaya.teksJudulBagian}>{children}</Text>
      {aksi}
    </View>
  );
}

export function Pemisah({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[gaya.pemisah, style]} />;
}

export function Baris({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[gaya.baris, style]}>{children}</View>;
}

// ------------------------------------------------------------------ tombol

type VarianTombol = 'utama' | 'kedua' | 'bahaya' | 'hantu' | 'sukses';

export function Tombol({
  judul,
  onPress,
  varian = 'utama',
  ikon,
  memuat = false,
  nonaktif = false,
  kecil = false,
  style,
}: {
  judul: string;
  onPress: () => void;
  varian?: VarianTombol;
  ikon?: NamaIkon;
  memuat?: boolean;
  nonaktif?: boolean;
  kecil?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const skema = skemaTombol[varian];
  const mati = nonaktif || memuat;
  return (
    <Pressable
      onPress={onPress}
      disabled={mati}
      accessibilityRole="button"
      accessibilityLabel={judul}
      accessibilityState={{ disabled: mati, busy: memuat }}
      style={({ pressed }) => [
        gaya.tombol,
        kecil && gaya.tombolKecil,
        { backgroundColor: skema.latar, borderColor: skema.garis },
        pressed && !mati && { opacity: 0.85 },
        mati && { opacity: 0.55 },
        style,
      ]}
    >
      {memuat ? (
        <ActivityIndicator color={skema.teks} size="small" />
      ) : (
        <>
          {ikon && <Ionicons name={ikon} size={kecil ? 16 : 18} color={skema.teks} />}
          <Text style={[gaya.teksTombol, kecil && { fontSize: 13 }, { color: skema.teks }]}>{judul}</Text>
        </>
      )}
    </Pressable>
  );
}

const skemaTombol: Record<VarianTombol, { latar: string; teks: string; garis: string }> = {
  utama: { latar: warna.utama, teks: warna.putih, garis: warna.utama },
  kedua: { latar: warna.putih, teks: warna.teks, garis: warna.garisInput },
  bahaya: { latar: warna.merahMuda, teks: warna.merahTua, garis: '#fecaca' },
  hantu: { latar: 'transparent', teks: warna.utamaTua, garis: 'transparent' },
  sukses: { latar: warna.hijauTua, teks: warna.putih, garis: warna.hijauTua },
};

export function TombolMelayang({ ikon = 'add', onPress, label }: { ikon?: NamaIkon; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [gaya.fab, pressed && { opacity: 0.85 }]}
    >
      <Ionicons name={ikon} size={22} color={warna.putih} />
      <Text style={gaya.teksFab}>{label}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------------ isian

export function Isian({
  label,
  galat,
  petunjuk,
  style,
  ikon,
  aksesori,
  ...props
}: TextInputProps & { label: string; galat?: string; petunjuk?: string; ikon?: NamaIkon; aksesori?: ReactNode }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={[gaya.grupIsian, style as StyleProp<ViewStyle>]}>
      <Text style={gaya.labelIsian}>{label}</Text>
      <View style={[gaya.bingkaiIsian, fokus && gaya.isianFokus, galat && gaya.isianGalat]}>
        {ikon && <Ionicons name={ikon} size={18} color={warna.teksRedup} style={gaya.ikonIsian} accessible={false} />}
        <TextInput
          placeholderTextColor={warna.teksSamar}
          accessibilityLabel={label}
          accessibilityHint={galat || petunjuk}
          {...props}
          onFocus={(event) => {
            setFokus(true);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFokus(false);
            props.onBlur?.(event);
          }}
          style={[gaya.isian, ikon && { paddingLeft: 10 }, props.multiline && gaya.isianMultiline]}
        />
        {aksesori}
      </View>
      {galat ? (
        <Text style={gaya.teksGalatIsian}>{galat}</Text>
      ) : petunjuk ? (
        <Text style={gaya.petunjuk}>{petunjuk}</Text>
      ) : null}
    </View>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[gaya.labelIsian, style]}>{children}</Text>;
}

export function Pencarian({ nilai, onUbah, placeholder, label, ringkas }: {
  nilai: string;
  onUbah: (nilai: string) => void;
  placeholder: string;
  label: string;
  ringkas?: boolean;
}) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={[gaya.bingkaiIsian, gaya.pencarian, ringkas && gaya.pencarianRingkas, fokus && gaya.isianFokus]}>
      <Ionicons name="search-outline" size={19} color={warna.teksRedup} style={gaya.ikonIsian} accessible={false} />
      <TextInput
        value={nilai}
        onChangeText={onUbah}
        placeholder={placeholder}
        placeholderTextColor={warna.teksSamar}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFokus(true)}
        onBlur={() => setFokus(false)}
        style={[gaya.isian, gaya.isianCari, ringkas && gaya.isianCariRingkas]}
      />
      {nilai.length > 0 && (
        <Pressable
          onPress={() => onUbah('')}
          accessibilityRole="button"
          accessibilityLabel="Hapus pencarian"
          style={({ pressed }) => [gaya.hapusCari, pressed && gaya.tertekan]}
        >
          <Ionicons name="close-circle-outline" size={18} color={warna.teksRedup} />
        </Pressable>
      )}
    </View>
  );
}

/** Pilihan tersegmen, misalnya Debit / Kredit. */
export function Segmen<T extends string>({
  pilihan,
  nilai,
  onUbah,
  style,
}: {
  pilihan: { nilai: T; label: string }[];
  nilai: T;
  onUbah: (nilai: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[gaya.segmen, style]} accessibilityRole="tablist">
      {pilihan.map((p) => {
        const aktif = p.nilai === nilai;
        return (
          <Pressable
            key={p.nilai}
            onPress={() => onUbah(p.nilai)}
            accessibilityRole="tab"
            accessibilityState={{ selected: aktif }}
            style={({ pressed }) => [gaya.butirSegmen, aktif && gaya.butirSegmenAktif, pressed && gaya.tertekan]}
          >
            <Text style={[gaya.teksSegmen, aktif && gaya.teksSegmenAktif]} numberOfLines={1}>
              {p.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pilihan filter dengan susunan mendatar atau kelompok yang bisa membungkus. */
export function DeretChip<T extends string>({
  pilihan,
  nilai,
  onUbah,
  terkelompok,
}: {
  pilihan: { nilai: T; label: string }[];
  nilai: T;
  onUbah: (nilai: T) => void;
  terkelompok?: boolean;
}) {
  const butir = pilihan.map((p) => {
    const aktif = p.nilai === nilai;
    return (
      <Pressable
        key={p.nilai}
        onPress={() => onUbah(p.nilai)}
        accessibilityRole="button"
        accessibilityState={{ selected: aktif }}
        {...(terkelompok && Platform.OS === 'web' ? { 'aria-pressed': aktif } : {})}
        style={({ pressed }) => [
          gaya.chip,
          terkelompok && gaya.chipTerkelompok,
          aktif && (terkelompok ? gaya.chipGelapAktif : gaya.chipAktif),
          pressed && { opacity: 0.75 },
        ]}
      >
        <Text style={[gaya.teksChip, aktif && (terkelompok ? gaya.teksChipGelapAktif : gaya.teksChipAktif)]}>{p.label}</Text>
      </Pressable>
    );
  });

  return terkelompok ? (
    <View style={gaya.kelompokChip}>{butir}</View>
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
      {butir}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ tampilan data

export function Lencana({ teks, nadaWarna = 'netral', ikon }: { teks: string; nadaWarna?: Nada; ikon?: NamaIkon }) {
  const skema = nada[nadaWarna];
  return (
    <View style={[gaya.lencana, { backgroundColor: skema.latar }]}>
      {ikon && <Ionicons name={ikon} size={12} color={skema.teks} />}
      <Text style={[gaya.teksLencana, { color: skema.teks }]}>{teks}</Text>
    </View>
  );
}

export function BarisNilai({
  label,
  nilai,
  tebal,
  warnaNilai,
  keterangan,
}: {
  label: string;
  nilai: string;
  tebal?: boolean;
  warnaNilai?: string;
  keterangan?: string;
}) {
  return (
    <View style={gaya.barisNilai}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={[gaya.labelNilai, tebal && gaya.tebal]}>{label}</Text>
        {keterangan ? <Text style={gaya.petunjuk}>{keterangan}</Text> : null}
      </View>
      <Text style={[gaya.nilai, tebal && gaya.tebal, warnaNilai ? { color: warnaNilai } : null]}>{nilai}</Text>
    </View>
  );
}

export function Statistik({
  label,
  nilai,
  ikon,
  nadaWarna = 'biru',
  catatan,
  style,
}: {
  label: string;
  nilai: string;
  ikon: NamaIkon;
  nadaWarna?: Nada;
  catatan?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const skema = nada[nadaWarna];
  return (
    <View style={[gaya.kartu, gaya.statistik, style]}>
      <View style={[gaya.ikonStatistik, { backgroundColor: skema.latar }]}>
        <Ionicons name={ikon} size={18} color={skema.teks} />
      </View>
      <Text style={gaya.labelStatistik} numberOfLines={1}>
        {label}
      </Text>
      <Text style={gaya.nilaiStatistik} numberOfLines={1} adjustsFontSizeToFit>
        {nilai}
      </Text>
      {catatan ? <Text style={gaya.petunjuk}>{catatan}</Text> : null}
    </View>
  );
}

export function KotakPesan({
  nadaWarna = 'biru',
  ikon,
  judul,
  children,
}: {
  nadaWarna?: Nada;
  ikon?: NamaIkon;
  judul?: string;
  children?: ReactNode;
}) {
  const skema = nada[nadaWarna];
  return (
    <View accessibilityRole={nadaWarna === 'merah' ? 'alert' : undefined} style={[gaya.kotakPesan, { backgroundColor: skema.latar }]}>
      {ikon && <Ionicons name={ikon} size={18} color={skema.teks} style={{ marginTop: 1 }} />}
      <View style={{ flex: 1 }}>
        {judul ? <Text style={[gaya.judulKotak, { color: skema.teks }]}>{judul}</Text> : null}
        {typeof children === 'string' ? (
          <Text style={[gaya.teksKotak, { color: skema.teks }]}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

export function ItemMenu({
  ikon,
  judul,
  subjudul,
  onPress,
  nadaIkon = 'biru',
  kanan,
}: {
  ikon: NamaIkon;
  judul: string;
  subjudul?: string;
  onPress: () => void;
  nadaIkon?: Nada;
  kanan?: ReactNode;
}) {
  const skema = nada[nadaIkon];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [gaya.itemMenu, pressed && { backgroundColor: warna.latarLembut }]}
    >
      <View style={[gaya.ikonMenu, { backgroundColor: skema.latar }]}>
        <Ionicons name={ikon} size={18} color={skema.teks} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={gaya.judulMenu}>{judul}</Text>
        {subjudul ? <Text style={gaya.petunjuk}>{subjudul}</Text> : null}
      </View>
      {kanan}
      <Ionicons name="chevron-forward" size={18} color={warna.teksSamar} />
    </Pressable>
  );
}

// ------------------------------------------------------------------ status muat

export function Memuat({ teks = 'Memuat data…' }: { teks?: string }) {
  return (
    <View style={gaya.tengah} accessibilityRole="progressbar" accessibilityLabel={teks}>
      <ActivityIndicator color={warna.utama} size="large" />
      <Text style={[gaya.petunjuk, { marginTop: 12 }]}>{teks}</Text>
    </View>
  );
}

export function Galat({ galat, onUlang }: { galat: ApiError | Error | null; onUlang?: () => void }) {
  const putus = galat instanceof ApiError && galat.status === 0;
  return (
    <View style={gaya.tengah}>
      <View style={[gaya.ikonBesar, { backgroundColor: warna.merahMuda }]}>
        <Ionicons name={putus ? 'cloud-offline-outline' : 'alert-circle-outline'} size={30} color={warna.merah} />
      </View>
      <Text style={gaya.judulKosong}>{putus ? 'Tidak terhubung' : 'Gagal memuat data'}</Text>
      <Text style={gaya.teksKosong}>{galat?.message ?? 'Terjadi kesalahan.'}</Text>
      {onUlang && <Tombol judul="Coba lagi" ikon="refresh" varian="kedua" onPress={onUlang} style={{ marginTop: 16 }} />}
    </View>
  );
}

export function Kosong({ ikon = 'file-tray-outline', judul, teks, aksi }: { ikon?: NamaIkon; judul: string; teks?: string; aksi?: ReactNode }) {
  return (
    <View style={[gaya.kartu, gaya.tengah, { paddingVertical: 36 }]}>
      <View style={[gaya.ikonBesar, { backgroundColor: warna.utamaMuda }]}>
        <Ionicons name={ikon} size={28} color={warna.utamaTua} />
      </View>
      <Text style={gaya.judulKosong}>{judul}</Text>
      {teks ? <Text style={gaya.teksKosong}>{teks}</Text> : null}
      {aksi ? <View style={{ marginTop: 16 }}>{aksi}</View> : null}
    </View>
  );
}

// ------------------------------------------------------------------ gaya

export const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isiLayar: { width: '100%', maxWidth: 1280, alignSelf: 'center', padding: 16, paddingBottom: 32, gap: 16 },
  isiLebar: { paddingHorizontal: 32, paddingTop: 28, paddingBottom: 40, gap: 20 },
  isiForm: { maxWidth: 760, paddingBottom: 48 },
  kepalaLayar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 2 },
  judulLayar: { flexShrink: 1, color: warna.teks, fontSize: 27, fontWeight: '800', letterSpacing: -0.8 },
  judulLayarLebar: { fontSize: 36, letterSpacing: -1.35 },
  kartu: {
    backgroundColor: warna.putih,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: warna.garis,
    padding: 16,
    ...bayangan,
  },
  tertekan: { backgroundColor: warna.latarLembut },
  judulBagian: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  teksJudulBagian: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: warna.teks,
  },
  pemisah: { height: 1, backgroundColor: warna.garis, marginVertical: 10 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tombol: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tombolKecil: { minHeight: 44, paddingHorizontal: 12, borderRadius: radius.sm },
  teksTombol: { flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    height: 52,
    paddingHorizontal: 20,
    borderRadius: radius.penuh,
    backgroundColor: warna.utama,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  teksFab: { color: warna.putih, fontWeight: '700', fontSize: 15 },
  grupIsian: { marginBottom: 16 },
  labelIsian: { fontSize: 14, fontWeight: '600', color: warna.teksSekunder, marginBottom: 7 },
  bingkaiIsian: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: warna.garisInput,
    borderRadius: radius.md,
    backgroundColor: warna.latarLembut,
  },
  isian: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: warna.teks,
  },
  isianMultiline: { minHeight: 80, textAlignVertical: 'top' },
  ikonIsian: { marginLeft: 13 },
  isianFokus: { borderColor: warna.utama, backgroundColor: warna.putih, boxShadow: `0 0 0 2px ${warna.utamaMuda}` },
  pencarian: { backgroundColor: warna.putih, minHeight: 54 },
  pencarianRingkas: { borderColor: warna.garis, backgroundColor: warna.latarLembut, minHeight: 46 },
  isianCari: { paddingLeft: 10 },
  isianCariRingkas: { paddingVertical: 10, fontSize: 15 },
  hapusCari: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  isianGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  teksGalatIsian: { color: warna.merahTua, fontSize: 12, marginTop: 4 },
  petunjuk: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  segmen: {
    flexDirection: 'row',
    backgroundColor: warna.latar,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  butirSegmen: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9, paddingHorizontal: 6 },
  butirSegmenAktif: { backgroundColor: warna.putih, ...bayangan },
  teksSegmen: { fontSize: 13, fontWeight: '600', color: warna.teksRedup },
  teksSegmenAktif: { color: warna.navy },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.penuh,
    borderWidth: 1,
    borderColor: warna.garisInput,
    backgroundColor: warna.putih,
    justifyContent: 'center',
  },
  chipAktif: { backgroundColor: warna.utamaMuda, borderColor: warna.utama },
  kelompokChip: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, padding: 3, borderRadius: 13, backgroundColor: warna.latar },
  chipTerkelompok: { flexGrow: 1, minWidth: 44, paddingHorizontal: 3, alignItems: 'center', borderRadius: 10, borderWidth: 0, backgroundColor: 'transparent' },
  chipGelapAktif: { backgroundColor: warna.navyGelap },
  teksChip: { fontSize: 13, fontWeight: '600', color: warna.teksSekunder },
  teksChipAktif: { color: warna.utamaTua },
  teksChipGelapAktif: { color: warna.putih },
  lencana: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.penuh,
  },
  teksLencana: { fontSize: 11, fontWeight: '700' },
  barisNilai: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6 },
  labelNilai: { fontSize: 14, color: warna.teksSekunder },
  nilai: { fontSize: 14, color: warna.teks, fontVariant: ['tabular-nums'] },
  tebal: { fontWeight: '700', color: warna.teks },
  statistik: { flex: 1, minWidth: 150, gap: 4 },
  ikonStatistik: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  labelStatistik: { fontSize: 12, color: warna.teksRedup, fontWeight: '600' },
  nilaiStatistik: { fontSize: 19, fontWeight: '800', color: warna.teks, fontVariant: ['tabular-nums'] },
  kotakPesan: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.md },
  judulKotak: { fontWeight: '700', fontSize: 14, marginBottom: 2 },
  teksKotak: { fontSize: 13, lineHeight: 19 },
  itemMenu: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 4, minHeight: 56 },
  ikonMenu: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  judulMenu: { fontSize: 15, fontWeight: '600', color: warna.teks },
  tengah: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, minHeight: 280 },
  ikonBesar: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  judulKosong: { fontSize: 16, fontWeight: '700', color: warna.teks, textAlign: 'center' },
  teksKosong: { fontSize: 13, color: warna.teksRedup, textAlign: 'center', marginTop: 6, maxWidth: 320, lineHeight: 19 },
});
