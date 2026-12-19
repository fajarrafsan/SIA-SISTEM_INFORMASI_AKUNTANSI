import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, BarisInfo, gayaLayar, JudulSeksi, KartuDaftar, KartuInfo, KerangkaDaftar, PitaInfo, tekan } from '@/components/Daftar';
import { ChipTeks, PitaGalat, PitaSukses, TombolUtama } from '@/components/FormUang';
import { DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { LembarKonfirmasi } from '@/components/LembarKonfirmasi';
import { tampilanStatus } from '@/components/StatusTransaksi';
import { Galat, Isian } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, hariIniIso, rupiah, tanggalPanjang, waktu } from '@/lib/format';
import { gayaJenis } from '@/lib/gayaProduk';
import { kenaliNomor } from '@/lib/operator';
import { bacaNamaToko, buatStruk, NAMA_TOKO_BAWAAN, nomorWhatsApp, tautanWhatsApp } from '@/lib/struk';
import { nada, warna } from '@/lib/theme';
import type { Faktur } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const ALASAN_UMUM = ['Pulsa gagal masuk', 'Salah nomor', 'Salah produk', 'Pembeli batal'];

/** Yang kembali seperti semula saat transaksi dibatalkan, misalnya "Stok barang dan saldo deposit". */
function yangDikembalikan(f: Faktur): string | null {
  const bagian = [
    f.items.some((i) => i.jenis === 'FISIK') ? 'stok barang' : null,
    f.items.some((i) => i.jenis === 'ELEKTRIK') ? 'saldo deposit' : null,
  ].filter(Boolean).join(' dan ');
  return bagian ? bagian[0].toUpperCase() + bagian.slice(1) : null;
}

export default function RincianTransaksi() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { id, baru } = useLocalSearchParams<{ id: string; baru?: string }>();
  const { pengguna } = useAuth();
  const { data: f, galat, menyegarkan, segarkan } = useApi<Faktur>(`/penjualan/faktur/${id}`);
  const gulir = useRef<ComponentRef<typeof ScrollView>>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [namaToko, setNamaToko] = useState(NAMA_TOKO_BAWAAN);
  const [kabar, setKabar] = useState<string | null>(null);
  const [galatStruk, setGalatStruk] = useState<string | null>(null);

  useEffect(() => {
    bacaNamaToko().then(setNamaToko);
  }, []);

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  if (galat && !f) return <Galat galat={galat} onUlang={segarkan} />;
  if (!f) {
    return (
      <View style={[gayaLayar.isi, { paddingHorizontal: sisi }]}>
        <KartuHero ikon="receipt-outline" label="Total transaksi" nilai={null} />
        <KerangkaDaftar baris={3} />
      </View>
    );
  }

  const bolehBatal =
    !f.dibatalkan && (!!pengguna?.manajer || (f.dibuatOleh === pengguna?.username && f.tanggal === hariIniIso()));
  const baruDisimpan = baru === '1' && !f.dibatalkan;
  const kasbon = f.caraBayar === 'KREDIT';
  const kembalian = yangDikembalikan(f);
  const nomorWa = nomorWhatsApp(f.nomorTujuan) ?? nomorWhatsApp(f.pelanggan.telepon);
  const tujuanWa = nomorWhatsApp(f.nomorTujuan) ? f.nomorTujuan : f.pelanggan.telepon;
  const bayar = tampilanStatus[f.caraBayar];
  const { jurnal, jurnalBatalId } = f;

  const kirimWhatsApp = () => {
    setGalatStruk(null);
    Linking.openURL(tautanWhatsApp(buatStruk(f, namaToko), nomorWa)).catch(() =>
      setGalatStruk('WhatsApp tidak terbuka. Pastikan WhatsApp terpasang, atau pakai tombol Bagikan.'),
    );
  };

  const bagikan = async () => {
    setGalatStruk(null);
    try {
      await Share.share({ message: buatStruk(f, namaToko) });
    } catch (e) {
      // Di web, menutup menu bagikan juga dilaporkan sebagai galat.
      if (e instanceof Error && e.name === 'AbortError') return;
      setGalatStruk('Perangkat ini tidak mendukung fitur bagikan. Pakai tombol Kirim struk.');
    }
  };

  const batalkan = async () => {
    await api.post<Faktur>(`/penjualan/faktur/${f.id}/batal`, { alasan: alasan.trim() || null });
    setKonfirmasi(false);
    setAlasan('');
    setGalatStruk(null);
    // Tombolnya ada di bawah halaman, sedangkan kabar dan statusnya di atas.
    gulir.current?.scrollTo({ y: 0, animated: true });
    setKabar(kembalian ? `Transaksi dibatalkan. ${kembalian} sudah dikembalikan.` : 'Transaksi dibatalkan.');
    segarkan();
  };

  return (
    <View style={gayaLayar.layar}>
      <Stack.Screen options={{ title: f.nomor }} />
      <ScrollView
        ref={gulir}
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: baruDisimpan ? 24 : 32 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <KartuHero
          ikon={baruDisimpan ? 'checkmark-circle' : f.dibatalkan ? 'close-circle-outline' : 'receipt-outline'}
          label={baruDisimpan ? 'Transaksi tersimpan' : f.dibatalkan ? 'Transaksi dibatalkan' : 'Total transaksi'}
          nilai={rupiah(f.total)}
          hiasan={f.dibatalkan ? 'merah' : baruDisimpan ? 'hijau' : 'biru'}
        >
          <DeretPil>
            <PilHero ikon={bayar.ikon} teks={bayar.label} />
            {!f.pelangganUmum && <PilHero ikon="person-outline" teks={f.pelanggan.nama} />}
            <PilHero ikon="calendar-outline" teks={tanggalPanjang(f.tanggal)} />
          </DeretPil>
        </KartuHero>

        {kabar && <PitaSukses>{kabar}</PitaSukses>}

        {f.nomorTujuan ? <NomorTujuan nomor={f.nomorTujuan} /> : null}

        <View style={gaya.bagianStruk}>
          <View style={gaya.deretStruk}>
            <Pressable onPress={kirimWhatsApp} accessibilityRole="button" accessibilityLabel="Kirim struk lewat WhatsApp" style={(s) => [gaya.tombolStruk, gaya.whatsApp, tekan(s)]}>
              <Ionicons name="logo-whatsapp" size={20} color={warna.hijauTua} accessible={false} />
              <Text style={[gaya.teksStruk, { color: warna.hijauTua }]} numberOfLines={1}>Kirim struk</Text>
            </Pressable>
            <Pressable onPress={bagikan} accessibilityRole="button" accessibilityLabel="Bagikan struk" style={(s) => [gaya.tombolStruk, tekan(s)]}>
              <Ionicons name="share-social-outline" size={19} color={warna.teksSekunder} accessible={false} />
              <Text style={gaya.teksStruk} numberOfLines={1}>Bagikan</Text>
            </Pressable>
          </View>
          {galatStruk ? (
            <PitaGalat>{galatStruk}</PitaGalat>
          ) : (
            <Text style={gaya.catatan}>{nomorWa ? `Struk akan dikirim ke ${tujuanWa}.` : 'Pilih penerimanya nanti di WhatsApp.'}</Text>
          )}
        </View>

        <View style={gayaLayar.bagian}>
          <JudulSeksi kanan={rupiah(f.total)}>Barang</JudulSeksi>
          <KartuDaftar>
            {f.items.map((it, i) => {
              const { ikon, skema } = gayaJenis(it.namaProduk, null, it.jenis);
              const rincian = `${angka(it.kuantitas)} × ${rupiah(it.hargaJual)}`;
              return (
                <BarisDaftar
                  key={it.id}
                  garis={i > 0}
                  ikon={ikon}
                  skema={skema}
                  judul={it.namaProduk}
                  sub={rincian}
                  nilai={rupiah(it.subtotal)}
                  label={`${it.namaProduk}, ${rincian}, ${rupiah(it.subtotal)}`}
                />
              );
            })}
          </KartuDaftar>
        </View>

        <View style={gayaLayar.bagian}>
          <JudulSeksi>Rincian</JudulSeksi>
          <KartuInfo>
            {f.dibatalkan && (
              <>
                {f.alasanBatal ? <BarisInfo label="Alasan batal" nilai={f.alasanBatal} /> : null}
                <BarisInfo label="Dibatalkan" nilai={[waktu(f.dibatalkanPada), f.dibatalkanOleh].filter((x) => x && x !== '-').join(' · ') || '-'} warnaNilai={warna.merahTua} />
              </>
            )}
            <BarisInfo label="Pelanggan" nilai={f.pelanggan.nama} />
            {f.catatan ? <BarisInfo label="Catatan" nilai={f.catatan} /> : null}
            {!f.dibatalkan && (
              <>
                <BarisInfo label="Modal" nilai={rupiah(f.totalPokok)} />
                <BarisInfo label={f.labaKotor >= 0 ? 'Untung' : 'Rugi'} nilai={rupiah(Math.abs(f.labaKotor))} warnaNilai={f.labaKotor >= 0 ? warna.hijauTua : warna.merahTua} />
              </>
            )}
            <BarisInfo label="Dicatat" nilai={[waktu(f.dibuatPada), f.dibuatOleh].filter((x) => x && x !== '-').join(' · ') || '-'} />
          </KartuInfo>
        </View>

        {(jurnal?.id != null || jurnalBatalId !== null || (kasbon && !f.dibatalkan)) && (
          <View style={gayaLayar.bagian}>
            <JudulSeksi>Terkait</JudulSeksi>
            <KartuDaftar>
              {kasbon && !f.dibatalkan && (
                <BarisDaftar
                  ikon="wallet-outline"
                  skema="kuning"
                  judul={`Kasbon ${f.pelanggan.nama}`}
                  sub="Lihat sisa dan catat pembayaran"
                  panah
                  label={`Lihat kasbon ${f.pelanggan.nama}`}
                  onPress={() => router.push(`/kasbon/${f.pelanggan.id}`)}
                />
              )}
              {jurnal?.id != null && (
                <BarisDaftar
                  garis={kasbon && !f.dibatalkan}
                  ikon="document-text-outline"
                  skema="biru"
                  judul="Jurnal penjualan"
                  sub={jurnal.noBukti}
                  panah
                  label={`Lihat jurnal penjualan ${jurnal.noBukti ?? ''}`}
                  onPress={() => router.push(`/jurnal/${jurnal.id}`)}
                />
              )}
              {jurnalBatalId !== null && (
                <BarisDaftar
                  garis={jurnal?.id != null}
                  ikon="swap-horizontal-outline"
                  skema="merah"
                  judul="Jurnal pembatalan"
                  sub={f.jurnalBatalNoBukti}
                  panah
                  label={`Lihat jurnal pembatalan ${f.jurnalBatalNoBukti ?? ''}`}
                  onPress={() => router.push(`/jurnal/${jurnalBatalId}`)}
                />
              )}
            </KartuDaftar>
          </View>
        )}

        {bolehBatal && (
          <Pressable onPress={() => setKonfirmasi(true)} accessibilityRole="button" accessibilityLabel="Batalkan transaksi" style={(s) => [gaya.tombolBatal, tekan(s)]}>
            <Ionicons name="close-circle-outline" size={20} color={warna.merahTua} accessible={false} />
            <Text style={gaya.teksBatal}>Batalkan transaksi</Text>
          </Pressable>
        )}
      </ScrollView>

      {baruDisimpan && (
        <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
          <View style={gayaLayar.isiKaki}>
            <TombolUtama judul="Jual lagi" ikon="cart" onPress={() => router.replace('/faktur/baru')} memuat={false} />
          </View>
        </View>
      )}

      {konfirmasi && (
        <LembarKonfirmasi
          judul="Batalkan transaksi?"
          sub={`${f.nomor} · ${rupiah(f.total)}`}
          ikon="close-circle-outline"
          skema="merah"
          penjelasan={[
            'Transaksi ditandai batal dan jurnalnya dibalik.',
            kembalian && `${kembalian} dikembalikan.`,
            'Transaksi yang sudah batal tidak bisa diaktifkan lagi.',
          ].filter(Boolean).join(' ')}
          tombol="Ya, batalkan"
          bahaya
          onYa={batalkan}
          onTutup={() => setKonfirmasi(false)}
        >
          <View style={gaya.isiBatal}>
            <PitaInfo ikon={kasbon ? 'wallet' : 'cash'} skema="kuning">
              {kasbon
                ? `Kasbon ${f.pelanggan.nama} berkurang ${rupiah(f.total)}.`
                : `Kembalikan uang ${rupiah(f.total)} ke pembeli, karena catatan kas ikut berkurang.`}
            </PitaInfo>
            <View>
              <Isian label="Alasan (opsional)" value={alasan} onChangeText={setAlasan} maxLength={150} placeholder="Contoh: pulsa gagal masuk" style={gaya.isianAlasan} />
              <ChipTeks pilihan={ALASAN_UMUM} aktif={alasan} onPilih={setAlasan} />
            </View>
          </View>
        </LembarKonfirmasi>
      )}
    </View>
  );
}

function NomorTujuan({ nomor }: { nomor: string }) {
  const dikenali = kenaliNomor(nomor);
  const skema = dikenali?.pln ? nada.kuning : nada.biru;
  return (
    <View style={gaya.nomor}>
      <View style={[gaya.ikonNomor, { backgroundColor: skema.latar }]}>
        <Ionicons name={dikenali?.pln ? 'flash-outline' : 'phone-portrait-outline'} size={21} color={skema.teks} accessible={false} />
      </View>
      <View style={gaya.isiNomor}>
        <Text style={gaya.labelNomor}>{dikenali ? `Nomor tujuan · ${dikenali.nama}` : 'Nomor tujuan'}</Text>
        <Text style={gaya.teksNomor} selectable>{nomor}</Text>
      </View>
    </View>
  );
}

const gaya = StyleSheet.create({
  nomor: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  ikonNomor: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  isiNomor: { flex: 1, minWidth: 0 },
  labelNomor: { color: warna.teksRedup, fontSize: 12, fontWeight: '600' },
  teksNomor: { color: warna.teks, fontSize: 21, fontWeight: '800', letterSpacing: 0.3, marginTop: 2, fontVariant: ['tabular-nums'] },

  bagianStruk: { gap: 9 },
  deretStruk: { flexDirection: 'row', gap: 10 },
  tombolStruk: { flex: 1, minWidth: 0, height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8, borderRadius: 18, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garisInput },
  whatsApp: { flex: 1.35, backgroundColor: warna.hijauMuda, borderColor: '#a7f3d0' },
  teksStruk: { flexShrink: 1, color: warna.teksSekunder, fontSize: 15, fontWeight: '800' },
  catatan: { color: warna.teksRedup, fontSize: 12, lineHeight: 17, textAlign: 'center' },

  tombolBatal: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 18, backgroundColor: warna.merahMuda },
  teksBatal: { color: warna.merahTua, fontSize: 15, fontWeight: '800' },
  isiBatal: { gap: 16, marginTop: 16 },
  isianAlasan: { marginBottom: 0 },
});
