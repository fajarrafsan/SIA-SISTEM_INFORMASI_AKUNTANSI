import { Ionicons } from '@expo/vector-icons';
import { router, Tabs, useFocusEffect } from 'expo-router';
import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import { PlatformPressable, useLinkBuilder } from 'expo-router/react-navigation';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LambangSIA, Merek } from '@/components/Merek';
import type { NamaIkon } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { usePanduan } from '@/lib/panduan';
import { tampilkanBilahSamping } from '@/lib/navigasi';
import { bacaNamaToko, NAMA_TOKO_BAWAAN } from '@/lib/struk';
import { radius, warna } from '@/lib/theme';

const MENU = [
  { layar: 'index', judul: 'Hari ini', ikon: 'home-outline', aktif: 'home' },
  { layar: 'transaksi', judul: 'Transaksi', ikon: 'receipt-outline', aktif: 'receipt' },
  { layar: 'produk', judul: 'Produk', ikon: 'cube-outline', aktif: 'cube' },
  { layar: 'kasbon', judul: 'Kasbon', ikon: 'wallet-outline', aktif: 'wallet' },
  { layar: 'lainnya', judul: 'Lainnya', ikon: 'grid-outline', aktif: 'grid' },
] as const satisfies readonly { layar: string; judul: string; ikon: NamaIkon; aktif: NamaIkon }[];

const MENU_BAWAH = MENU.filter(({ layar }) => layar !== 'lainnya');

export default function TabsLayout() {
  const { width } = useWindowDimensions();
  const samping = tampilkanBilahSamping(width);
  const { daftarkan } = usePanduan();
  const [namaToko, aturNamaToko] = useState(NAMA_TOKO_BAWAAN);

  useFocusEffect(useCallback(() => {
    if (samping) return;
    let aktif = true;
    bacaNamaToko().then((nama) => {
      if (aktif) aturNamaToko(nama);
    });
    return () => { aktif = false; };
  }, [samping]));

  return (
    <Tabs
      tabBar={(props) => (samping ? <BilahSamping {...props} /> : <BilahKasir {...props} />)}
      screenOptions={({ route }) => ({
        headerShown: !samping,
        header: () => <KepalaTab namaToko={namaToko} lainnyaAktif={route.name === 'lainnya'} />,
        tabBarPosition: samping ? 'left' : 'bottom',
        tabBarLabelPosition: 'beside-icon',
        tabBarActiveTintColor: warna.putih,
        tabBarInactiveTintColor: warna.teksTerang,
        tabBarActiveBackgroundColor: warna.navyMuda,
        tabBarLabelStyle: gaya.labelSamping,
        tabBarItemStyle: gaya.itemSamping,
        tabBarStyle: gaya.bilahSamping,
        sceneStyle: { backgroundColor: warna.latar },
      })}
    >
      {MENU.map(({ layar, judul, ikon, aktif }) => (
        <Tabs.Screen
          key={layar}
          name={layar}
          options={{
            title: judul,
            tabBarAccessibilityLabel: judul,
            // Di menu samping, tombol menu ditandai agar bisa disorot oleh tur panduan.
            ...(samping && {
              tabBarButton: (tombol) => (
                <PlatformPressable {...tombol} ref={daftarkan(layar === 'lainnya' ? 'lainnya' : 'tab-' + layar)} />
              ),
            }),
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? aktif : ikon}
                color={typeof color === 'string' ? color : undefined}
                size={size}
                accessible={false}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

function KepalaTab({ namaToko, lainnyaAktif }: { namaToko: string; lainnyaAktif: boolean }) {
  const { top, left, right } = useSafeAreaInsets();
  const { daftarkan } = usePanduan();

  return (
    <View role="banner" style={[gaya.kepala, { paddingTop: top + 9, paddingLeft: left + 16, paddingRight: right + 16 }]}>
      <View style={gaya.isiKepala}>
        <View style={gaya.sisiKepala}>
          <LambangSIA ukuran={38} />
        </View>
        <View style={gaya.identitas}>
          <Text style={gaya.labelMerek}>Buku Konter</Text>
          <Text style={gaya.namaToko} numberOfLines={1}>{namaToko}</Text>
        </View>
        <PlatformPressable
          ref={daftarkan('lainnya')}
          href="/lainnya"
          onPress={() => router.navigate('/lainnya')}
          accessibilityLabel="Lainnya"
          accessibilityHint="Akun, pembukuan, dan pengaturan"
          {...(Platform.OS === 'web'
            ? { 'aria-current': lainnyaAktif ? 'page' : undefined }
            : { accessibilityState: { selected: lainnyaAktif } })}
          pressOpacity={0.75}
          pressColor={warna.utamaMuda}
          style={[gaya.sisiKepala, gaya.aksiMenu, lainnyaAktif && gaya.aksiMenuAktif]}
        >
          <Ionicons name={lainnyaAktif ? 'grid' : 'grid-outline'} size={18} color={lainnyaAktif ? warna.utamaTua : warna.teksSekunder} accessible={false} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[gaya.labelMenu, lainnyaAktif && gaya.labelAktif]}>Lainnya</Text>
        </PlatformPressable>
      </View>
    </View>
  );
}

function BilahKasir({ state, insets, emitter, navigateToTab }: BottomTabBarProps) {
  const { buildHref } = useLinkBuilder();
  const { daftarkan } = usePanduan();
  const { width } = useWindowDimensions();
  const ringkas = width < 360;
  const jarakSisi = Math.max(insets.left, insets.right) + (ringkas ? 8 : 12);

  return (
    <View style={[gaya.tempatBilah, { paddingBottom: Math.max(insets.bottom, 10), paddingHorizontal: jarakSisi }]}>
      <View style={gaya.navKasir}>
        <View role="navigation" accessibilityLabel="Menu utama" style={gaya.bilahKasir}>
          {MENU_BAWAH.map((menu) => {
            const rute = state.routes.find(({ name }) => name === menu.layar);
            if (!rute) return null;
            const aktif = rute.key === state.routes[state.index]?.key;

            return (
              <PlatformPressable
                key={rute.key}
                ref={daftarkan('tab-' + menu.layar)}
                href={buildHref(rute.name, rute.params)}
                accessibilityLabel={menu.judul}
                {...(Platform.OS === 'web'
                  ? { 'aria-current': aktif ? 'page' : undefined }
                  : { accessibilityState: { selected: aktif } })}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: rute.key, canPreventDefault: true });
                  if (!aktif && !event.defaultPrevented) navigateToTab(rute.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: rute.key })}
                pressOpacity={0.7}
                pressColor={warna.utamaMuda}
                style={[gaya.itemKasir, aktif && gaya.itemAktif]}
              >
                <Ionicons name={aktif ? menu.aktif : menu.ikon} size={21} color={aktif ? warna.utamaTua : warna.teksRedup} accessible={false} />
                <Text
                  style={[gaya.labelBawah, ringkas && gaya.labelBawahRingkas, aktif && gaya.labelAktif]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.65}
                >
                  {menu.judul}
                </Text>
              </PlatformPressable>
            );
          })}
        </View>
        <Pressable
          ref={daftarkan('jual')}
          accessibilityRole="button"
          accessibilityLabel="Jual"
          accessibilityHint="Buka formulir penjualan baru"
          onPress={() => router.navigate('/faktur/baru')}
          style={({ pressed }) => [gaya.tombolJual, pressed && gaya.tombolJualDitekan]}
        >
          <Ionicons name="add" size={25} color={warna.putih} accessible={false} />
          <Text style={gaya.labelJual}>Jual</Text>
        </Pressable>
      </View>
    </View>
  );
}

function BilahSamping(props: BottomTabBarProps) {
  const { pengguna } = useAuth();
  return (
    <View style={gaya.samping}>
      <View style={gaya.merekSamping}><Merek terang kecil subjudul="Kasir & pembukuan" /></View>
      <BottomTabBar {...props} />
      {pengguna && (
        <View style={gaya.profil}>
          <View style={gaya.avatar}>
            <Text style={gaya.inisial}>{pengguna.username.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={gaya.teksProfil}>
            <Text style={gaya.nama} numberOfLines={1}>{pengguna.username}</Text>
            <Text style={gaya.peran} numberOfLines={2}>{pengguna.roleLabel}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const gaya = StyleSheet.create({
  kepala: { backgroundColor: warna.latar },
  isiKepala: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 7,
    backgroundColor: warna.putih,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  sisiKepala: { width: 60, alignItems: 'center', justifyContent: 'center' },
  identitas: { flex: 1, minWidth: 0, alignItems: 'center', gap: 1 },
  labelMerek: { color: warna.teksRedup, fontSize: 11, fontWeight: '700', letterSpacing: 0.55 },
  namaToko: { maxWidth: '100%', color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.45 },
  aksiMenu: { minHeight: 46, gap: 2, paddingHorizontal: 3, paddingVertical: 4, borderRadius: radius.md, backgroundColor: warna.latarLembut },
  aksiMenuAktif: { backgroundColor: warna.utamaMuda },
  labelMenu: { width: '100%', color: warna.teksSekunder, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  tempatBilah: { alignItems: 'center', paddingTop: 7, backgroundColor: warna.latar },
  navKasir: { width: '100%', maxWidth: 540, flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  bilahKasir: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: 5,
    backgroundColor: warna.putih,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: warna.garis,
    boxShadow: '0 4px 14px rgba(20, 30, 59, 0.10)',
  },
  itemKasir: { flex: 1, minWidth: 0, minHeight: 50, justifyContent: 'center', alignItems: 'center', gap: 4, borderRadius: 15, paddingHorizontal: 3, paddingVertical: 4 },
  itemAktif: { backgroundColor: warna.utamaMuda },
  labelBawah: { width: '100%', color: warna.teksRedup, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  labelBawahRingkas: { fontSize: 10.5 },
  labelAktif: { color: warna.utamaTua, fontWeight: '800' },
  tombolJual: { minWidth: 66, minHeight: 62, justifyContent: 'center', alignItems: 'center', gap: 1, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 21, backgroundColor: warna.utama, boxShadow: '0 4px 14px rgba(54, 75, 220, 0.24)' },
  tombolJualDitekan: { backgroundColor: warna.utamaTua },
  labelJual: { color: warna.putih, fontSize: 12, fontWeight: '800' },
  samping: { width: 226, backgroundColor: warna.navyGelap, paddingHorizontal: 16, paddingVertical: 20 },
  merekSamping: { paddingHorizontal: 8, paddingTop: 6, paddingBottom: 24, marginBottom: 14, borderBottomWidth: 1, borderBottomColor: warna.garisTerang },
  bilahSamping: { flex: 1, width: '100%', minWidth: 0, backgroundColor: 'transparent', borderEndWidth: 0, paddingHorizontal: 0, paddingVertical: 0 },
  labelSamping: { fontSize: 14, fontWeight: '600', marginStart: 9 },
  itemSamping: { minHeight: 48, borderRadius: radius.md, marginBottom: 5 },
  profil: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: warna.garisTerang, paddingTop: 16, paddingHorizontal: 6 },
  avatar: { width: 36, height: 36, borderRadius: 12, backgroundColor: warna.navyMuda, alignItems: 'center', justifyContent: 'center' },
  inisial: { color: warna.utamaLembut, fontSize: 16, fontWeight: '700' },
  teksProfil: { flex: 1, gap: 3 },
  nama: { color: warna.putih, fontSize: 14, fontWeight: '700' },
  peran: { color: warna.teksTerang, fontSize: 12 },
});
