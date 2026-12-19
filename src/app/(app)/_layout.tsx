import { Stack } from 'expo-router';

import { opsiKepala } from '@/lib/navigasi';
import { PanduanProvider } from '@/lib/panduan';

export default function AppLayout() {
  return (
    <PanduanProvider>
      <Stack screenOptions={opsiKepala}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

        {/* Penjualan */}
        <Stack.Screen name="faktur/baru" options={{ title: 'Jual' }} />
        <Stack.Screen name="faktur/[id]" options={{ title: 'Transaksi' }} />
        <Stack.Screen name="produk/form" options={{ title: 'Produk' }} />
        <Stack.Screen name="produk/stok" options={{ title: 'Tambah stok' }} />
        <Stack.Screen name="produk/koreksi" options={{ title: 'Koreksi stok' }} />
        <Stack.Screen name="deposit" options={{ title: 'Saldo deposit' }} />
        <Stack.Screen name="kasbon/[pelangganId]" options={{ title: 'Kasbon' }} />
        <Stack.Screen name="pelanggan" options={{ title: 'Pelanggan' }} />
        <Stack.Screen name="pengeluaran/index" options={{ title: 'Pengeluaran' }} />
        <Stack.Screen name="pengeluaran/baru" options={{ title: 'Catat pengeluaran' }} />
        <Stack.Screen name="toko" options={{ title: 'Nama toko' }} />
        <Stack.Screen name="staf" options={{ title: 'Staf' }} />
        <Stack.Screen name="ganti-password" options={{ title: 'Ganti password' }} />

        {/* Pembukuan */}
        <Stack.Screen name="pembukuan" options={{ title: 'Ringkasan pembukuan' }} />
        <Stack.Screen name="laporan" options={{ title: 'Laporan keuangan' }} />
        <Stack.Screen name="jurnal/index" options={{ title: 'Jurnal umum' }} />
        <Stack.Screen name="jurnal/[id]" options={{ title: 'Rincian jurnal' }} />
        <Stack.Screen name="jurnal/baru" options={{ title: 'Catat jurnal' }} />
        <Stack.Screen name="akun/index" options={{ title: 'Data akun' }} />
        <Stack.Screen name="akun/form" options={{ title: 'Akun' }} />
        <Stack.Screen name="buku-besar/index" options={{ title: 'Buku besar' }} />
        <Stack.Screen name="buku-besar/[akunId]" options={{ title: 'Buku besar akun' }} />
        <Stack.Screen name="neraca-saldo" options={{ title: 'Neraca saldo' }} />
        <Stack.Screen name="periode/index" options={{ title: 'Tutup buku' }} />
        <Stack.Screen name="periode/[tahun]/[bulan]" options={{ title: 'Tutup buku' }} />
      </Stack>
    </PanduanProvider>
  );
}
