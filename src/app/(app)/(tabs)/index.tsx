import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { KalenderTanggal } from '@/components/KalenderTanggal';
import { Kerangka } from '@/components/Kerangka';
import { MisiPertama } from '@/components/MisiPertama';
import { Galat, type NamaIkon } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { tampilkanBilahSamping } from '@/lib/navigasi';
import { usePanduan } from '@/lib/panduan';
import { angka, geserHari, hariIniIso, hariSingkat, labelHari, rupiah, rupiahRingkas, tanggal as tanggalSingkat, tanggalPanjang } from '@/lib/format';
import { nada, radius, warna, type Nada } from '@/lib/theme';
import type { HariRekap, RekapHarian } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const DEPOSIT_MENIPIS = 100_000;
/** Aksen hijau mint, serasi dengan warna kasir di bilah bawah. */
const MINT = '#a7f3d0';
const TINGGI_BATANG = 104;

const MENU_CEPAT: { judul: string; ikon: NamaIkon; skema: Nada; rute: Href }[] = [
  { judul: 'Isi deposit', ikon: 'phone-portrait-outline', skema: 'biru', rute: '/deposit' },
  { judul: 'Pengeluaran', ikon: 'remove-circle-outline', skema: 'merah', rute: '/pengeluaran/baru' },
  { judul: 'Stok barang', ikon: 'cube-outline', skema: 'kuning', rute: '/produk' },
  { judul: 'Pelanggan', ikon: 'people-outline', skema: 'ungu', rute: '/pelanggan' },
];

/** Efek tekan bergaya aplikasi: sedikit mengecil, bukan sekadar berubah warna. */
const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

export default function HariIni() {
  const { width } = useWindowDimensions();
  const lebar = width >= 900;
  const samping = tampilkanBilahSamping(width);
  const sisi = lebar ? 24 : 16;
  const [tanggal, setTanggal] = useState(hariIniIso);
  const { data, galat, memuat, menyegarkan, segarkan } = useApi<RekapHarian>('/penjualan/rekap', { tanggal });
  const rekap = data?.tanggal === tanggal ? data : null;
  const memuatHarian = memuat || (data !== null && rekap === null);
  const { daftarkanGulir } = usePanduan();
  const gulir = useRef<ScrollViewInstance>(null);
  const posisiGulir = useRef(0);

  // Tur panduan menggulir layar ini agar bagian yang dijelaskan tampak utuh.
  useEffect(
    () => daftarkanGulir({
      measureInWindow: (cb) => gulir.current?.measureInWindow(cb),
      geser: (selisih) => gulir.current?.scrollTo({ y: Math.max(0, posisiGulir.current + selisih), animated: false }),
    }),
    [daftarkanGulir],
  );

  return (
    <ScrollView
      ref={gulir}
      onScroll={(e) => {
        posisiGulir.current = e.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={32}
      style={gaya.layar}
      contentContainerStyle={[gaya.isiGulir, { maxWidth: lebar ? 1040 : 640, paddingHorizontal: sisi }]}
      refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
    >
      <Kepala
        tanggal={tanggal}
        onUbahTanggal={setTanggal}
        rekap={rekap}
        segarkan={segarkan}
        menyegarkan={menyegarkan || memuatHarian}
        tombolJual={samping}
      />
      <RingkasanUang rekap={rekap} />

      {!rekap && !memuatHarian && galat ? (
        <Galat galat={galat} onUlang={segarkan} />
      ) : (
        <View style={gaya.bagianBagian}>
          <MisiPertama />

          <View style={[gaya.tumpuk, lebar && gaya.berdampingan]}>
            <MenuCepat style={lebar && gaya.kolomSetara} />
            <SaldoToko rekap={rekap} style={lebar && gaya.kolomSetara} />
          </View>

          {rekap && rekap.stokMenipis.length > 0 && <StokMenipis data={rekap.stokMenipis} sisi={sisi} />}

          <View style={[gaya.tumpuk, lebar && gaya.berdampingan]}>
            <TrenMingguan rekap={rekap} onPilihHari={setTanggal} style={lebar && gaya.kolomLebar} />
            <ProdukTerlaris rekap={rekap} style={lebar && gaya.kolomSempit} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

// ------------------------------------------------------------------ kartu omzet

function salam(jam = new Date().getHours()): string {
  if (jam < 4) return 'Selamat malam';
  if (jam < 11) return 'Selamat pagi';
  if (jam < 15) return 'Selamat siang';
  if (jam < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** Persen kenaikan omzet terhadap hari sebelumnya; null bila tidak bisa dibandingkan. */
function perubahanOmzet(rekap: RekapHarian): number | null {
  const sebelumnya = rekap.tren.find((h) => h.tanggal === geserHari(rekap.tanggal, -1));
  if (!sebelumnya || sebelumnya.omzet <= 0) return null;
  return Math.round(((rekap.omzet - sebelumnya.omzet) / sebelumnya.omzet) * 100);
}

function Kepala({ tanggal, onUbahTanggal, rekap, segarkan, menyegarkan, tombolJual }: {
  tanggal: string;
  onUbahTanggal: (iso: string) => void;
  rekap: RekapHarian | null;
  segarkan: () => void;
  menyegarkan: boolean;
  /** Layar lebar tidak punya bilah bawah, jadi tombol Jual ditaruh di sini. */
  tombolJual: boolean;
}) {
  const { pengguna } = useAuth();
  const { daftarkan } = usePanduan();
  const hariIni = hariIniIso();
  const kemarin = geserHari(hariIni, -1);
  const judulOmzet = tanggal === hariIni ? 'Omzet hari ini' : tanggal === kemarin ? 'Omzet kemarin' : 'Omzet penjualan';
  const persen = rekap && (rekap.omzet > 0 || !rekap.hariIni) ? perubahanOmzet(rekap) : null;
  const pembanding = tanggal === hariIni ? 'dari kemarin' : 'dari hari sebelumnya';

  return (
    <View style={gaya.kepala}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={[gaya.lingkaran, gaya.lingkaranBesar]} />
        <View style={[gaya.lingkaran, gaya.lingkaranKecil]} />
      </View>

      <View style={gaya.barisAtas}>
        <Text style={gaya.teksSalam} numberOfLines={1}>
          {salam()}
          {pengguna ? ', ' : ''}
          {pengguna && <Text style={gaya.namaPengguna}>{pengguna.username}</Text>}
        </Text>
        <TombolBulat ikon="refresh" label="Muat ulang ringkasan" onPress={segarkan} memuat={menyegarkan} />
        {tombolJual && (
          <Pressable ref={daftarkan('jual')} onPress={() => router.push('/faktur/baru')} accessibilityRole="button" accessibilityLabel="Jual" style={(s) => [gaya.tombolJual, tekan(s)]}>
            <Ionicons name="add" size={19} color={warna.navyGelap} accessible={false} />
            <Text style={gaya.teksJual}>Jual</Text>
          </Pressable>
        )}
      </View>

      <PilihTanggal nilai={tanggal} onUbah={onUbahTanggal} />

      <Text style={gaya.labelOmzet}>{judulOmzet}</Text>
      {rekap ? (
        <Text style={gaya.nilaiOmzet} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rupiah(rekap.omzet)}</Text>
      ) : (
        <Kerangka terang style={gaya.kerangkaOmzet} />
      )}

      <View style={gaya.barisPil}>
        {rekap ? (
          <>
            <Pil ikon="receipt-outline" teks={angka(rekap.jumlahTransaksi) + ' transaksi'} />
            {persen !== null && (
              <Pil
                ikon={persen >= 0 ? 'trending-up' : 'trending-down'}
                teks={(persen >= 0 ? '+' : '') + angka(persen) + '% ' + pembanding}
                jenis={persen >= 0 ? 'naik' : 'turun'}
              />
            )}
            {rekap.jumlahDibatalkan > 0 && <Pil ikon="close-circle-outline" teks={angka(rekap.jumlahDibatalkan) + ' dibatalkan'} />}
          </>
        ) : (
          <Kerangka terang style={gaya.kerangkaPil} />
        )}
      </View>
    </View>
  );
}

function TombolBulat({ ikon, label, onPress, memuat }: { ikon: NamaIkon; label: string; onPress: () => void; memuat?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={memuat}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: memuat, busy: memuat }}
      style={(s) => [gaya.tombolBulat, tekan(s)]}
    >
      {memuat ? <ActivityIndicator size="small" color={MINT} /> : <Ionicons name={ikon} size={19} color={warna.putih} accessible={false} />}
    </Pressable>
  );
}

function PilihTanggal({ nilai, onUbah }: { nilai: string; onUbah: (iso: string) => void }) {
  const { daftarkan } = usePanduan();
  const [terbuka, setTerbuka] = useState(false);
  const hariIni = hariIniIso();
  const bisaMaju = nilai < hariIni;
  // Tahun berjalan tidak perlu ditulis, agar tanggal muat di samping tombol "Hari ini".
  const tanpaTahun = tanggalSingkat(nilai).replace(' ' + hariIni.slice(0, 4), '');
  const relatif = nilai === hariIni || nilai === geserHari(hariIni, -1);
  const label = relatif ? labelHari(nilai) + ' · ' + tanpaTahun : hariSingkat(nilai) + ', ' + tanpaTahun;

  return (
    <View style={gaya.barisTanggal}>
      <View ref={daftarkan('tanggal')} collapsable={false} style={gaya.pilTanggal}>
        <Pressable
          onPress={() => onUbah(geserHari(nilai, -1))}
          accessibilityRole="button"
          accessibilityLabel="Hari sebelumnya"
          style={({ pressed }) => [gaya.panah, pressed && gaya.panahDitekan]}
        >
          <Ionicons name="chevron-back" size={18} color={warna.putih} accessible={false} />
        </Pressable>
        <Pressable
          onPress={() => setTerbuka(true)}
          accessibilityRole="button"
          accessibilityLabel={'Pilih tanggal, ' + tanggalPanjang(nilai)}
          aria-expanded={terbuka}
          style={({ pressed }) => [gaya.tengahTanggal, pressed && gaya.panahDitekan]}
        >
          <Ionicons name="calendar-outline" size={16} color={MINT} accessible={false} />
          <Text style={gaya.teksTanggal} numberOfLines={1}>{label}</Text>
          <Ionicons name="chevron-down" size={13} color={warna.teksTerang} accessible={false} />
        </Pressable>
        <Pressable
          onPress={() => bisaMaju && onUbah(geserHari(nilai, 1))}
          disabled={!bisaMaju}
          accessibilityRole="button"
          accessibilityLabel="Hari berikutnya"
          accessibilityState={{ disabled: !bisaMaju }}
          style={({ pressed }) => [gaya.panah, pressed && gaya.panahDitekan, !bisaMaju && { opacity: 0.3 }]}
        >
          <Ionicons name="chevron-forward" size={18} color={warna.putih} accessible={false} />
        </Pressable>
      </View>
      {nilai !== hariIni && (
        <Pressable onPress={() => onUbah(hariIni)} accessibilityRole="button" accessibilityLabel="Kembali ke hari ini" style={(s) => [gaya.keHariIni, tekan(s)]}>
          <Text style={gaya.teksKeHariIni}>Hari ini</Text>
        </Pressable>
      )}
      {terbuka && (
        <KalenderTanggal
          nilai={nilai}
          onTutup={() => setTerbuka(false)}
          onPilih={(iso) => {
            setTerbuka(false);
            onUbah(iso);
          }}
        />
      )}
    </View>
  );
}

function Pil({ ikon, teks, jenis }: { ikon: NamaIkon; teks: string; jenis?: 'naik' | 'turun' }) {
  const warnaTeks = jenis === 'naik' ? MINT : jenis === 'turun' ? '#fecaca' : warna.putih;
  return (
    <View style={[gaya.pil, jenis === 'naik' && gaya.pilNaik, jenis === 'turun' && gaya.pilTurun]}>
      <Ionicons name={ikon} size={14} color={warnaTeks} accessible={false} />
      <Text style={[gaya.teksPil, { color: warnaTeks }]}>{teks}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ ringkasan uang

/** Nominal penuh agar tepat, diringkas hanya bila terlalu panjang untuk kolom sempit. */
function nominal(nilai: number): string {
  return Math.abs(nilai) >= 10_000_000 ? rupiahRingkas(nilai) : rupiah(nilai);
}

function RingkasanUang({ rekap }: { rekap: RekapHarian | null }) {
  const rugi = rekap !== null && rekap.labaBersih < 0;
  const kerugianStok = rekap?.kerugianStok ?? 0;
  return (
    <View style={gaya.kartuMengambang}>
      <View style={gaya.barisMetrik}>
        <Metrik label="Uang masuk" nilai={rekap && nominal(rekap.kasMasuk)} ikon="arrow-down" skema="hijau" />
        <View style={gaya.garisTegak} />
        <Metrik
          label="Laba bersih"
          nilai={rekap && nominal(rekap.labaBersih)}
          ikon="wallet-outline"
          skema={rugi ? 'merah' : 'biru'}
          warnaNilai={rugi ? warna.merahTua : warna.hijauTua}
        />
        <View style={gaya.garisTegak} />
        <Metrik
          label="Pengeluaran"
          nilai={rekap && nominal(rekap.pengeluaran)}
          ikon="arrow-up"
          skema="merah"
          onPress={() => router.push('/pengeluaran')}
        />
      </View>
      {rekap && (rekap.kasbonDiterima > 0 || rekap.laba !== rekap.labaBersih) && (
        <View style={gaya.kakiMetrik}>
          <Ionicons name="information-circle-outline" size={14} color={warna.teksRedup} accessible={false} />
          <Text style={gaya.teksKaki}>
            {[
              'Laba penjualan ' + rupiah(rekap.laba),
              kerugianStok > 0 ? 'kerugian stok ' + rupiahRingkas(kerugianStok) : null,
              rekap.kasbonDiterima > 0 ? 'termasuk bayar kasbon ' + rupiahRingkas(rekap.kasbonDiterima) : null,
            ].filter(Boolean).join(' · ')}
          </Text>
        </View>
      )}
    </View>
  );
}

function Metrik({ label, nilai, ikon, skema, warnaNilai, onPress }: {
  label: string;
  nilai: string | null;
  ikon: NamaIkon;
  skema: Nada;
  warnaNilai?: string;
  onPress?: () => void;
}) {
  const isi = (
    <>
      <View style={[gaya.ikonMetrik, { backgroundColor: nada[skema].latar }]}>
        <Ionicons name={ikon} size={15} color={nada[skema].teks} accessible={false} />
      </View>
      <Text style={gaya.labelMetrik} numberOfLines={1}>{label}</Text>
      {nilai === null ? (
        <Kerangka style={gaya.kerangkaMetrik} />
      ) : (
        <Text style={[gaya.nilaiMetrik, warnaNilai ? { color: warnaNilai } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {nilai}
        </Text>
      )}
    </>
  );
  const labelAkses = label + ', ' + (nilai ?? 'memuat');
  if (!onPress) {
    return <View style={gaya.metrik} accessible accessibilityLabel={labelAkses}>{isi}</View>;
  }
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={labelAkses} accessibilityHint="Lihat daftar pengeluaran" style={(s) => [gaya.metrik, tekan(s)]}>
      {isi}
    </Pressable>
  );
}

// ------------------------------------------------------------------ menu & saldo

function MenuCepat({ style }: { style?: StyleProp<ViewStyle> }) {
  const { pengguna } = useAuth();
  const { daftarkan } = usePanduan();
  const menu = MENU_CEPAT.map((m) => (m.rute === '/deposit' && !pengguna?.manajer ? { ...m, judul: 'Deposit' } : m));
  return (
    <View ref={daftarkan('menu-cepat')} collapsable={false} style={[gaya.kartu, gaya.kartuMenu, style]} role="navigation" accessibilityLabel="Menu cepat">
      {menu.map((m) => (
        <Pressable key={m.judul} onPress={() => router.push(m.rute)} accessibilityRole="button" accessibilityLabel={m.judul} style={(s) => [gaya.itemMenu, tekan(s)]}>
          <View style={[gaya.ikonMenu, { backgroundColor: nada[m.skema].latar }]}>
            <Ionicons name={m.ikon} size={24} color={nada[m.skema].teks} accessible={false} />
          </View>
          <Text style={gaya.labelMenu} numberOfLines={2}>{m.judul}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function SaldoToko({ rekap, style }: { rekap: RekapHarian | null; style?: StyleProp<ViewStyle> }) {
  const manajer = !!useAuth().pengguna?.manajer;
  const menipis = rekap !== null && rekap.saldoDeposit < DEPOSIT_MENIPIS;
  return (
    <View style={[gaya.duaUbin, style]}>
      <UbinSaldo
        latar={warna.utama}
        ikon="phone-portrait-outline"
        label="Saldo deposit"
        nilai={rekap && rupiah(rekap.saldoDeposit)}
        catatan={manajer ? (menipis ? 'Menipis, segera isi' : 'Isi saldo') : menipis ? 'Menipis, kabari manajer' : 'Lihat riwayat'}
        peringatan={menipis}
        onPress={() => router.push('/deposit')}
      />
      <UbinSaldo
        latar={warna.ungu}
        ikon="wallet-outline"
        label="Kasbon pelanggan"
        nilai={rekap && rupiah(rekap.totalKasbon)}
        catatan={rekap && rekap.kasbonBaru > 0 ? '+' + rupiahRingkas(rekap.kasbonBaru) + (rekap.hariIni ? ' hari ini' : ' hari itu') : 'Lihat daftar'}
        onPress={() => router.navigate('/kasbon')}
      />
    </View>
  );
}

function UbinSaldo({ latar, ikon, label, nilai, catatan, peringatan, onPress }: {
  latar: string;
  ikon: NamaIkon;
  label: string;
  nilai: string | null;
  catatan: string;
  peringatan?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[label, nilai ?? 'memuat', catatan].join(', ')}
      style={(s) => [gaya.ubin, { backgroundColor: latar }, tekan(s)]}
    >
      <View style={gaya.hiasanUbin} pointerEvents="none" />
      <View style={gaya.ikonUbin}>
        <Ionicons name={ikon} size={18} color={warna.putih} accessible={false} />
      </View>
      <Text style={gaya.labelUbin} numberOfLines={1}>{label}</Text>
      {nilai === null ? (
        <Kerangka terang style={gaya.kerangkaUbin} />
      ) : (
        <Text style={gaya.nilaiUbin} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{nilai}</Text>
      )}
      {peringatan ? (
        <View style={gaya.lencanaPeringatan}>
          <Ionicons name="alert-circle" size={13} color={warna.kuningTua} accessible={false} />
          <Text style={gaya.teksPeringatan} numberOfLines={1}>{catatan}</Text>
        </View>
      ) : (
        <View style={gaya.kakiUbin}>
          <Text style={gaya.teksKakiUbin} numberOfLines={1}>{catatan}</Text>
          <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.86)" accessible={false} />
        </View>
      )}
    </Pressable>
  );
}

// ------------------------------------------------------------------ stok

function StokMenipis({ data, sisi }: { data: RekapHarian['stokMenipis']; sisi: number }) {
  return (
    <Bagian judul="Stok menipis" catatan={angka(data.length) + ' produk'} aksi={{ teks: 'Semua produk', onPress: () => router.navigate('/produk') }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -sisi }}
        contentContainerStyle={[gaya.deretStok, { paddingHorizontal: sisi }]}
      >
        {data.map((p) => {
          const habis = p.stok <= 0;
          return (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/produk/stok', params: { id: String(p.id) } })}
              accessibilityRole="button"
              accessibilityLabel={'Tambah stok ' + p.nama + ', ' + (habis ? 'habis' : 'sisa ' + angka(p.stok))}
              style={(s) => [gaya.kartu, gaya.kartuStok, tekan(s)]}
            >
              <View style={[gaya.lencanaStok, { backgroundColor: habis ? warna.merahMuda : warna.kuningMuda }]}>
                <Text style={[gaya.teksLencanaStok, { color: habis ? warna.merahTua : warna.kuningTua }]}>
                  {habis ? 'Habis' : 'Sisa ' + angka(p.stok) + ' ' + (p.satuan ?? 'pcs')}
                </Text>
              </View>
              <Text style={gaya.namaStok} numberOfLines={2}>{p.nama}</Text>
              <View style={gaya.tombolStok}>
                <Ionicons name="add" size={15} color={warna.utamaTua} accessible={false} />
                <Text style={gaya.teksTombolStok}>Tambah stok</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Bagian>
  );
}

// ------------------------------------------------------------------ tren

function TrenMingguan({ rekap, onPilihHari, style }: { rekap: RekapHarian | null; onPilihHari: (iso: string) => void; style?: StyleProp<ViewStyle> }) {
  const tren = rekap?.tren.slice(-7) ?? [];
  const [sorot, setSorot] = useState<string | null>(null);
  useEffect(() => setSorot(null), [rekap?.tanggal]);

  const hariSorot = tren.find((h) => h.tanggal === sorot) ?? tren.find((h) => h.tanggal === rekap?.tanggal) ?? tren[tren.length - 1];
  const tertinggi = Math.max(1, ...tren.map((h) => h.omzet));
  const total = tren.reduce((jumlah, h) => jumlah + h.omzet, 0);

  return (
    <Bagian judul="Tren 7 hari" catatan={rekap ? 'Total ' + rupiahRingkas(total) : undefined} style={style}>
      <View style={[gaya.kartu, gaya.kartuTren]}>
        {!rekap || !hariSorot ? (
          <Kerangka style={gaya.kerangkaGrafik} />
        ) : (
          <>
            <View style={gaya.kepalaTren}>
              <View style={gaya.sorotan}>
                <Text style={gaya.labelSorot}>{labelHari(hariSorot.tanggal)}</Text>
                <Text style={gaya.nilaiSorot}>{rupiah(hariSorot.omzet)}</Text>
                <Text style={gaya.labaSorot}>Laba {rupiah(hariSorot.laba)} · {angka(hariSorot.jumlahTransaksi)} transaksi</Text>
              </View>
              <View style={gaya.legenda}>
                <Legenda warnaTitik={warna.utama} teks="Omzet" />
                <Legenda warnaTitik={warna.hijau} teks="Laba" />
              </View>
            </View>

            <View style={gaya.areaBatang}>
              {tren.map((h) => (
                <Batang
                  key={h.tanggal}
                  hari={h}
                  tertinggi={tertinggi}
                  aktif={h.tanggal === hariSorot.tanggal}
                  onPress={() => setSorot(h.tanggal)}
                />
              ))}
            </View>

            {hariSorot.tanggal !== rekap.tanggal ? (
              <Pressable onPress={() => onPilihHari(hariSorot.tanggal)} accessibilityRole="button" style={(s) => [gaya.tautanTren, tekan(s)]}>
                <Text style={gaya.teksTautan}>Buka ringkasan {hariSorot.tanggal === geserHari(hariIniIso(), -1) ? 'kemarin' : labelHari(hariSorot.tanggal)}</Text>
                <Ionicons name="arrow-forward" size={14} color={warna.utamaTua} accessible={false} />
              </Pressable>
            ) : (
              <Text style={gaya.petunjukTren}>Ketuk batang untuk melihat hari lain.</Text>
            )}
          </>
        )}
      </View>
    </Bagian>
  );
}

function Batang({ hari, tertinggi, aktif, onPress }: { hari: HariRekap; tertinggi: number; aktif: boolean; onPress: () => void }) {
  const tinggi = hari.omzet > 0 ? Math.max(8, (hari.omzet / tertinggi) * TINGGI_BATANG) : 4;
  const tinggiLaba = hari.omzet > 0 ? Math.min(tinggi, Math.max(0, (hari.laba / tertinggi) * TINGGI_BATANG)) : 0;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: aktif }}
      accessibilityLabel={labelHari(hari.tanggal) + ', omzet ' + rupiah(hari.omzet) + ', laba ' + rupiah(hari.laba)}
      style={gaya.kolomBatang}
    >
      <View style={gaya.relBatang}>
        <View style={[gaya.batang, { height: tinggi, backgroundColor: aktif ? warna.utama : '#d9defa' }]}>
          {tinggiLaba > 0 && <View style={[gaya.batangLaba, { height: tinggiLaba, backgroundColor: aktif ? warna.hijau : '#bfe9d8' }]} />}
        </View>
      </View>
      <Text style={[gaya.hariBatang, aktif && gaya.hariBatangAktif]}>{hariSingkat(hari.tanggal)}</Text>
    </Pressable>
  );
}

function Legenda({ warnaTitik, teks }: { warnaTitik: string; teks: string }) {
  return (
    <View style={gaya.itemLegenda}>
      <View style={[gaya.titik, { backgroundColor: warnaTitik }]} />
      <Text style={gaya.teksLegenda}>{teks}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ produk terlaris

function ProdukTerlaris({ rekap, style }: { rekap: RekapHarian | null; style?: StyleProp<ViewStyle> }) {
  const daftar = rekap?.perProduk.slice(0, 5) ?? [];
  const tertinggi = Math.max(1, ...daftar.map((p) => p.omzet));

  return (
    <Bagian judul="Produk terlaris" catatan={rekap ? labelHari(rekap.tanggal) : undefined} style={style}>
      <View style={[gaya.kartu, gaya.kartuDaftar]}>
        {!rekap ? (
          <Kerangka style={gaya.kerangkaGrafik} />
        ) : daftar.length === 0 ? (
          <View style={gaya.kosong}>
            <View style={gaya.ikonKosong}>
              <Ionicons name="bag-handle-outline" size={26} color={warna.utamaTua} accessible={false} />
            </View>
            <Text style={gaya.judulKosong}>Belum ada penjualan</Text>
            <Text style={gaya.teksKosong}>Produk yang terjual {rekap.hariIni ? 'hari ini' : 'pada hari itu'} akan muncul di sini.</Text>
            {rekap.hariIni && (
              <Pressable onPress={() => router.navigate('/faktur/baru')} accessibilityRole="button" style={(s) => [gaya.tombolKosong, tekan(s)]}>
                <Ionicons name="add" size={18} color={warna.putih} accessible={false} />
                <Text style={gaya.teksTombolKosong}>Mulai jual</Text>
              </Pressable>
            )}
          </View>
        ) : (
          daftar.map((p, i) => (
            <View key={p.produkId} style={[gaya.barisProduk, i > 0 && gaya.garisAtas]}>
              <View style={[gaya.peringkat, i === 0 && gaya.peringkatPertama]}>
                <Text style={[gaya.teksPeringkat, i === 0 && gaya.teksPeringkatPertama]}>{i + 1}</Text>
              </View>
              <View style={gaya.isiProduk}>
                <View style={gaya.barisNamaProduk}>
                  <Text style={gaya.namaProduk} numberOfLines={1}>{p.nama}</Text>
                  <Text style={gaya.omzetProduk}>{rupiah(p.omzet)}</Text>
                </View>
                <View style={gaya.relProgres}>
                  <View style={[gaya.progres, { width: `${Math.max(4, (p.omzet / tertinggi) * 100)}%` }, i === 0 && gaya.progresPertama]} />
                </View>
                <Text style={gaya.rincianProduk}>{angka(p.kuantitas)} terjual · laba {rupiah(p.laba)}</Text>
              </View>
            </View>
          ))
        )}
      </View>
    </Bagian>
  );
}

// ------------------------------------------------------------------ bagian umum

function Bagian({ judul, catatan, aksi, style, children }: {
  judul: string;
  catatan?: string;
  aksi?: { teks: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[gaya.bagian, style]}>
      <View style={gaya.kepalaBagian}>
        <View style={gaya.judulBagianTeks}>
          <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>{judul}</Text>
          {catatan && <Text style={gaya.catatanBagian} numberOfLines={1}>{catatan}</Text>}
        </View>
        {aksi && (
          <Pressable onPress={aksi.onPress} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [gaya.aksiBagian, pressed && { opacity: 0.6 }]}>
            <Text style={gaya.teksTautan}>{aksi.teks}</Text>
            <Ionicons name="chevron-forward" size={14} color={warna.utamaTua} accessible={false} />
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isiGulir: { width: '100%', alignSelf: 'center', paddingTop: 16, paddingBottom: 32 },
  ditekan: { transform: [{ scale: 0.97 }], opacity: 0.9 },

  // kartu omzet
  kepala: { backgroundColor: warna.navyGelap, borderRadius: 28, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 76 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 28 },
  lingkaran: { position: 'absolute', borderRadius: 999 },
  lingkaranBesar: { width: 260, height: 260, top: -110, right: -80, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  lingkaranKecil: { width: 180, height: 180, bottom: -90, left: -60, backgroundColor: 'rgba(167, 243, 208, 0.08)' },
  barisAtas: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  teksSalam: { flex: 1, minWidth: 0, color: warna.teksTerang, fontSize: 14, fontWeight: '500' },
  namaPengguna: { color: warna.putih, fontWeight: '800' },
  tombolBulat: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  tombolJual: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingLeft: 14, paddingRight: 18, borderRadius: radius.penuh, backgroundColor: MINT },
  teksJual: { color: warna.navyGelap, fontSize: 14, fontWeight: '800' },
  barisTanggal: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 22 },
  pilTanggal: {
    flexShrink: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: radius.penuh,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  panah: { width: 40, height: 42, borderRadius: radius.penuh, alignItems: 'center', justifyContent: 'center' },
  panahDitekan: { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  tengahTanggal: { flexShrink: 1, minWidth: 0, height: 42, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 6, borderRadius: radius.penuh },
  teksTanggal: { flexShrink: 1, color: warna.putih, fontSize: 14, fontWeight: '700' },
  keHariIni: { height: 36, paddingHorizontal: 14, borderRadius: radius.penuh, backgroundColor: MINT, justifyContent: 'center' },
  teksKeHariIni: { color: warna.navyGelap, fontSize: 13, fontWeight: '800' },
  labelOmzet: { color: warna.teksTerang, fontSize: 14, fontWeight: '600' },
  nilaiOmzet: { color: warna.putih, fontSize: 40, fontWeight: '800', letterSpacing: -1.3, marginTop: 2, fontVariant: ['tabular-nums'] },
  barisPil: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  pilNaik: { backgroundColor: 'rgba(167, 243, 208, 0.14)' },
  pilTurun: { backgroundColor: 'rgba(254, 202, 202, 0.14)' },
  teksPil: { fontSize: 12, fontWeight: '700' },

  // ringkasan uang
  kartuMengambang: {
    marginTop: -54,
    marginHorizontal: 10,
    backgroundColor: warna.putih,
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 6,
    boxShadow: '0 12px 32px rgba(16, 24, 49, 0.14)',
  },
  barisMetrik: { flexDirection: 'row', alignItems: 'stretch' },
  metrik: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5, paddingHorizontal: 4, paddingVertical: 2, borderRadius: radius.md },
  garisTegak: { width: 1, backgroundColor: warna.garis, marginVertical: 6 },
  ikonMetrik: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  labelMetrik: { color: warna.teksRedup, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  nilaiMetrik: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center', fontVariant: ['tabular-nums'] },
  kakiMetrik: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 12, paddingTop: 10, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: warna.garis },
  teksKaki: { flexShrink: 1, color: warna.teksRedup, fontSize: 12, textAlign: 'center' },

  // isi
  bagianBagian: { gap: 24, marginTop: 22 },
  tumpuk: { gap: 24 },
  berdampingan: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  kolomSetara: { flex: 1, minWidth: 0 },
  kolomLebar: { flex: 1.25, minWidth: 0 },
  kolomSempit: { flex: 1, minWidth: 0 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },

  kartuMenu: { flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 6 },
  itemMenu: { flex: 1, minWidth: 0, alignItems: 'center', gap: 8, paddingVertical: 4, borderRadius: radius.md },
  ikonMenu: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  labelMenu: { color: warna.teksSekunder, fontSize: 12, fontWeight: '700', textAlign: 'center' },

  duaUbin: { flexDirection: 'row', gap: 12 },
  ubin: { flex: 1, minWidth: 0, minHeight: 138, borderRadius: 22, padding: 14, gap: 3, overflow: 'hidden', ...bayanganKartu },
  hiasanUbin: { position: 'absolute', width: 130, height: 130, borderRadius: 65, top: -50, right: -40, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  ikonUbin: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.18)', marginBottom: 8 },
  labelUbin: { color: 'rgba(255, 255, 255, 0.86)', fontSize: 13, fontWeight: '600' },
  nilaiUbin: { color: warna.putih, fontSize: 20, fontWeight: '800', letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  kakiUbin: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 'auto', paddingTop: 6 },
  teksKakiUbin: { flexShrink: 1, color: 'rgba(255, 255, 255, 0.86)', fontSize: 12, fontWeight: '700' },
  lencanaPeringatan: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 'auto', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.penuh, backgroundColor: '#fef3c7' },
  teksPeringatan: { flexShrink: 1, color: warna.kuningTua, fontSize: 11, fontWeight: '800' },

  bagian: { gap: 12 },
  kepalaBagian: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  judulBagianTeks: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  catatanBagian: { color: warna.teksRedup, fontSize: 13 },
  aksiBagian: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 },
  teksTautan: { color: warna.utamaTua, fontSize: 13, fontWeight: '700' },

  deretStok: { gap: 12, paddingBottom: 4 },
  kartuStok: { width: 158, padding: 14, gap: 8 },
  lencanaStok: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.penuh },
  teksLencanaStok: { fontSize: 11, fontWeight: '800' },
  namaStok: { minHeight: 38, color: warna.teks, fontSize: 14, fontWeight: '700', lineHeight: 19 },
  tombolStok: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 36, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksTombolStok: { color: warna.utamaTua, fontSize: 12, fontWeight: '800' },

  kartuTren: { padding: 16 },
  kepalaTren: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  sorotan: { flex: 1, minWidth: 0, gap: 1 },
  labelSorot: { color: warna.teksRedup, fontSize: 13, fontWeight: '600' },
  nilaiSorot: { color: warna.teks, fontSize: 22, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  labaSorot: { color: warna.hijauTua, fontSize: 12, fontWeight: '600' },
  legenda: { gap: 4, paddingTop: 2 },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titik: { width: 8, height: 8, borderRadius: 4 },
  teksLegenda: { color: warna.teksRedup, fontSize: 11, fontWeight: '600' },
  areaBatang: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 16 },
  kolomBatang: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  relBatang: { width: '100%', maxWidth: 30, height: TINGGI_BATANG, justifyContent: 'flex-end' },
  batang: { width: '100%', borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  batangLaba: { width: '100%' },
  hariBatang: { color: warna.teksRedup, fontSize: 11, fontWeight: '600' },
  hariBatangAktif: { color: warna.utamaTua, fontWeight: '800' },
  tautanTren: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 40, marginTop: 10, borderRadius: radius.md, backgroundColor: warna.utamaMuda },
  petunjukTren: { color: warna.teksSamar, fontSize: 12, textAlign: 'center', marginTop: 12 },

  kartuDaftar: { paddingHorizontal: 14, paddingVertical: 6 },
  barisProduk: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  garisAtas: { borderTopWidth: 1, borderTopColor: warna.garis },
  peringkat: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  peringkatPertama: { backgroundColor: '#fef3c7' },
  teksPeringkat: { color: warna.teksSekunder, fontSize: 13, fontWeight: '800' },
  teksPeringkatPertama: { color: warna.kuningTua },
  isiProduk: { flex: 1, minWidth: 0, gap: 6 },
  barisNamaProduk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  namaProduk: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 14, fontWeight: '700' },
  omzetProduk: { color: warna.teks, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  relProgres: { height: 6, borderRadius: 3, backgroundColor: warna.latar, overflow: 'hidden' },
  progres: { height: '100%', borderRadius: 3, backgroundColor: warna.utamaLembut },
  progresPertama: { backgroundColor: warna.utama },
  rincianProduk: { color: warna.teksRedup, fontSize: 12 },

  kosong: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 8 },
  ikonKosong: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 10 },
  judulKosong: { color: warna.teks, fontSize: 15, fontWeight: '800' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 280 },
  tombolKosong: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 20, marginTop: 14, borderRadius: radius.penuh, backgroundColor: warna.utama },
  teksTombolKosong: { color: warna.putih, fontSize: 14, fontWeight: '800' },

  kerangkaOmzet: { width: 210, height: 44, marginTop: 6 },
  kerangkaPil: { width: 120, height: 28, borderRadius: radius.penuh },
  kerangkaMetrik: { width: '70%', height: 20 },
  kerangkaUbin: { width: '80%', height: 24, marginTop: 2 },
  kerangkaGrafik: { height: 150, margin: 2 },
});
