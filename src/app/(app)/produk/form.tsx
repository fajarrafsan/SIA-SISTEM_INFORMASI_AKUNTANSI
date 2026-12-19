import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableStateCallbackType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PengaturJumlah } from '@/components/FormUang';
import { HanyaManajer } from '@/components/HanyaManajer';
import { Kerangka } from '@/components/Kerangka';
import { Galat, Isian, type NamaIkon } from '@/components/ui';
import { api, ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, rapikanNominal, rupiah, rupiahRingkas, uraiNominal } from '@/lib/format';
import { gayaJenis } from '@/lib/gayaProduk';
import { kembali } from '@/lib/navigasi';
import { nada, radius, warna } from '@/lib/theme';
import { type JenisProduk, KATEGORI_UMUM, type Produk } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
const SATUAN_UMUM = ['pcs', 'buah', 'lembar', 'unit', 'pak'];
const TAMBAHAN_UNTUNG = [1_000, 2_000, 3_000, 5_000];

const JENIS: { nilai: JenisProduk; judul: string; sub: string; ikon: NamaIkon; penjelasan: string }[] = [
  {
    nilai: 'ELEKTRIK',
    judul: 'Elektrik',
    sub: 'Tanpa stok',
    ikon: 'flash-outline',
    penjelasan: 'Pulsa, paket data, token listrik, saldo e-wallet. Setiap penjualan memotong saldo deposit sebesar harga modal.',
  },
  {
    nilai: 'FISIK',
    judul: 'Barang',
    sub: 'Pakai stok',
    ikon: 'cube-outline',
    penjelasan: 'Kartu perdana, voucher fisik, aksesoris. Stok dihitung per unit dan berkurang saat terjual.',
  },
  {
    nilai: 'JASA',
    judul: 'Jasa',
    sub: 'Tanpa modal',
    ikon: 'construct-outline',
    penjelasan: 'Biaya admin, isi lagu, servis ringan. Tanpa stok dan tanpa harga modal.',
  },
];

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function keTeks(n: number): string {
  return n ? rapikanNominal(String(n).replace('.', ',')) : '';
}

/** Usulan kode dari nama, misalnya "Telkomsel 10rb" menjadi "TELK10RB". */
function kodeDari(nama: string): string {
  const kata = nama.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').filter(Boolean);
  return kata.map((k, i) => (/^\d/.test(k) ? k : k.slice(0, i === 0 ? 4 : 3))).join('').slice(0, 20);
}

function kataDari(teks: string): string[] {
  return teks.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
}

export default function FormProduk() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const ubah = !!id;
  const { data: produk, galat: galatMuat, memuat, segarkan } = useApi<Produk>(ubah ? `/penjualan/produk/${id}` : null);
  const semuaProduk = useApi<Produk[]>('/penjualan/produk');
  const { pengguna } = useAuth();

  const [jenis, setJenis] = useState<JenisProduk>('ELEKTRIK');
  const [nama, setNama] = useState('');
  const [kode, setKode] = useState('');
  const [kodeManual, setKodeManual] = useState(ubah);
  const [kategori, setKategori] = useState('');
  const [hargaJual, setHargaJual] = useState('');
  const [hargaPokok, setHargaPokok] = useState('');
  const [stok, setStok] = useState('0');
  const [satuan, setSatuan] = useState('pcs');
  const [aktif, setAktif] = useState(true);
  const [terisi, setTerisi] = useState(!ubah);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});

  // Isi form sekali saat data tiba, agar ketikan tidak tertimpa saat layar disegarkan.
  useEffect(() => {
    if (produk && !terisi) {
      setJenis(produk.jenis);
      setNama(produk.nama);
      setKode(produk.kode);
      setKategori(produk.kategori ?? '');
      setHargaJual(keTeks(produk.hargaJual));
      setHargaPokok(keTeks(produk.hargaPokok));
      setSatuan(produk.satuan ?? 'pcs');
      setAktif(produk.aktif);
      setTerisi(true);
    }
  }, [produk, terisi]);

  // Kategori yang sudah dipakai toko didahulukan, lalu daftar umum.
  const daftarKategori = useMemo(() => {
    const dipakai = (semuaProduk.data ?? []).map((p) => p.kategori).filter((k): k is string => !!k);
    const hasil: string[] = [];
    for (const k of [...dipakai.sort(), ...KATEGORI_UMUM]) {
      if (!hasil.some((h) => h.toLowerCase() === k.toLowerCase())) hasil.push(k);
    }
    return hasil;
  }, [semuaProduk.data]);
  const kataNama = kataDari(nama);
  const saranKategori = kategori.trim() ? null : daftarKategori.find((k) => kataNama.includes(k.toLowerCase())) ?? null;
  // Kategori yang sedang dipilih (atau disarankan) ditaruh paling depan agar langsung terlihat.
  const depan = daftarKategori.find((k) => k.toLowerCase() === kategori.trim().toLowerCase()) ?? saranKategori;
  const pilihanKategori = depan ? [depan, ...daftarKategori.filter((k) => k !== depan)] : daftarKategori;

  if (!pengguna?.manajer) return <HanyaManajer teks="Produk dan harganya hanya bisa diubah manajer." />;
  if (ubah && galatMuat && !produk) return <Galat galat={galatMuat} onUlang={segarkan} />;

  const memuatProduk = ubah && (memuat || !terisi);
  const modalTerkunci = ubah && !!produk && produk.berstok && produk.stok > 0;
  const jual = uraiNominal(hargaJual);
  const modal = jenis === 'JASA' ? 0 : uraiNominal(hargaPokok);
  const untung = jual - modal;
  const margin = jual > 0 ? Math.round((untung / jual) * 100) : 0;
  const per = jenis === 'FISIK' ? satuan.trim() || 'pcs' : 'transaksi';
  const infoJenis = JENIS.find((j) => j.nilai === jenis)!;

  const ubahNama = (teks: string) => {
    setNama(teks);
    if (!kodeManual) setKode(kodeDari(teks));
  };

  const simpan = async () => {
    setGalat(null);
    setKolom({});
    setMenyimpan(true);
    const badan = {
      kode: kode.trim(),
      nama: nama.trim(),
      kategori: kategori.trim() || null,
      jenis,
      satuan: jenis === 'FISIK' ? satuan.trim() || 'pcs' : jenis === 'JASA' ? 'kali' : 'trx',
      hargaJual: hargaJual ? uraiNominal(hargaJual) : null,
      hargaPokok: jenis === 'JASA' ? 0 : hargaPokok ? uraiNominal(hargaPokok) : null,
      stok: jenis === 'FISIK' && !ubah ? Number(stok || 0) : 0,
      aktif,
    };
    try {
      if (ubah) await api.put<Produk>(`/penjualan/produk/${id}`, badan);
      else await api.post<Produk>('/penjualan/produk', badan);
      kembali('/produk');
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={gaya.layar}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Stack.Screen options={{ title: ubah ? 'Ubah produk' : 'Produk baru' }} />
      <ScrollView
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingBottom: 110 + insets.bottom + (galat ? 56 : 0) }]}
        keyboardShouldPersistTaps="handled"
      >
        {memuatProduk ? (
          <>
            <Kerangka style={gaya.kerangkaHero} />
            <Kerangka style={gaya.kerangkaKartu} />
            <Kerangka style={gaya.kerangkaKartu} />
          </>
        ) : (
          <>
            <Pratinjau
              nama={nama}
              kategori={kategori.trim() || null}
              jenis={jenis}
              jual={jual}
              untung={untung}
              stok={jenis === 'FISIK' ? (ubah ? produk?.stok ?? 0 : Number(stok || 0)) : null}
              satuan={satuan.trim() || 'pcs'}
              aktif={aktif}
            />

            {/* ------------------------------------------------ jenis */}
            <Bagian judul="Jenis produk">
              <View style={gaya.deretJenis} accessibilityRole="radiogroup" accessibilityLabel="Jenis produk">
                {JENIS.map((j) => {
                  const pilih = j.nilai === jenis;
                  return (
                    <Pressable
                      key={j.nilai}
                      onPress={() => setJenis(j.nilai)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: pilih }}
                      accessibilityLabel={`${j.judul}, ${j.sub}`}
                      style={(s) => [gaya.jenis, pilih && gaya.jenisAktif, tekan(s)]}
                    >
                      <View style={[gaya.ikonJenis, pilih && gaya.ikonJenisAktif]}>
                        <Ionicons name={j.ikon} size={20} color={pilih ? MINT : warna.teksSekunder} accessible={false} />
                      </View>
                      <Text style={[gaya.judulJenis, pilih && { color: warna.putih }]}>{j.judul}</Text>
                      <Text style={[gaya.subJenis, pilih && { color: warna.teksTerang }]} numberOfLines={1}>{j.sub}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={gaya.penjelasan}>
                <Ionicons name="information-circle-outline" size={16} color={warna.teksRedup} accessible={false} />
                <Text style={gaya.teksPenjelasan}>{infoJenis.penjelasan}</Text>
              </View>
            </Bagian>

            {/* ------------------------------------------------ info */}
            <Bagian judul="Info produk">
              <View style={[gaya.kartu, gaya.isiKartu]}>
                <Isian label="Nama produk" value={nama} onChangeText={ubahNama} placeholder="Contoh: Telkomsel 10rb" maxLength={100} galat={kolom.nama} />
                <Isian
                  label="Kode"
                  value={kode}
                  onChangeText={(t) => {
                    setKode(t);
                    setKodeManual(true);
                  }}
                  placeholder="Contoh: TSEL10"
                  autoCapitalize="characters"
                  maxLength={20}
                  galat={kolom.kode}
                  petunjuk={!kodeManual && kode ? 'Dibuat otomatis dari nama. Boleh diganti.' : 'Singkat dan unik, dipakai untuk mencari.'}
                />
                <Isian
                  label="Kategori / operator"
                  value={kategori}
                  onChangeText={setKategori}
                  placeholder="Contoh: Telkomsel"
                  maxLength={40}
                  galat={kolom.kategori}
                  style={gaya.isianRapat}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={gaya.gulirChip} contentContainerStyle={gaya.deretChip}>
                  {pilihanKategori.map((k) => {
                    const pilih = k.toLowerCase() === kategori.trim().toLowerCase();
                    const saran = k === saranKategori;
                    return (
                      <Pressable
                        key={k}
                        onPress={() => setKategori(pilih ? '' : k)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: pilih }}
                        accessibilityLabel={k + (saran ? ', disarankan' : '')}
                        style={(s) => [gaya.chip, pilih && gaya.chipAktif, saran && gaya.chipSaran, tekan(s)]}
                      >
                        {saran && <Ionicons name="sparkles" size={12} color={warna.hijauTua} accessible={false} />}
                        <Text style={[gaya.teksChip, pilih && gaya.teksChipAktif, saran && { color: warna.hijauTua }]}>{k}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </Bagian>

            {/* ------------------------------------------------ harga */}
            <Bagian judul="Harga">
              <View style={[gaya.kartu, gaya.isiKartu]}>
                <View style={gaya.barisHarga}>
                  <IsianRupiah label="Harga jual" nilai={hargaJual} onUbah={setHargaJual} galat={kolom.hargaJual} />
                  {jenis !== 'JASA' && (
                    <IsianRupiah label="Harga modal" nilai={hargaPokok} onUbah={setHargaPokok} galat={kolom.hargaPokok} terkunci={modalTerkunci} />
                  )}
                </View>

                {modalTerkunci && (
                  <View style={[gaya.penjelasan, gaya.penjelasanKartu]}>
                    <Ionicons name="lock-closed-outline" size={15} color={warna.teksRedup} accessible={false} />
                    <Text style={gaya.teksPenjelasan}>Harga modal barang yang masih punya stok berubah lewat Tambah stok (dirata-rata otomatis).</Text>
                  </View>
                )}

                {jenis !== 'JASA' && modal > 0 && (
                  <>
                    <Text style={gaya.labelCepat}>Harga jual cepat</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={gaya.deretChip}>
                      {TAMBAHAN_UNTUNG.map((n) => {
                        const pilih = jual === modal + n;
                        return (
                          <Pressable
                            key={n}
                            onPress={() => setHargaJual(keTeks(modal + n))}
                            accessibilityRole="button"
                            accessibilityState={{ selected: pilih }}
                            accessibilityLabel={`Harga jual ${rupiah(modal + n)}, untung ${rupiah(n)}`}
                            style={(s) => [gaya.chip, pilih && gaya.chipAktif, tekan(s)]}
                          >
                            <Text style={[gaya.teksChip, pilih && gaya.teksChipAktif]}>Modal + {rupiahRingkas(n).replace('Rp', '')}</Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </>
                )}

                {jual > 0 && (
                  <View style={[gaya.untung, untung < 0 && gaya.rugi]}>
                    <View style={[gaya.ikonUntung, untung < 0 && { backgroundColor: warna.putih }]}>
                      <Ionicons name={untung < 0 ? 'trending-down' : 'trending-up'} size={18} color={untung < 0 ? warna.merahTua : warna.hijauTua} accessible={false} />
                    </View>
                    <View style={gaya.tengah}>
                      <Text style={[gaya.labelUntung, untung < 0 && { color: warna.merahTua }]}>
                        {untung < 0 ? 'Rugi' : 'Untung'} per {per}
                      </Text>
                      <Text style={[gaya.nilaiUntung, untung < 0 && { color: warna.merahTua }]}>{rupiah(Math.abs(untung))}</Text>
                    </View>
                    {jenis !== 'JASA' && modal > 0 && (
                      <View style={[gaya.pilMargin, untung < 0 && { backgroundColor: warna.putih }]}>
                        <Text style={[gaya.teksMargin, untung < 0 && { color: warna.merahTua }]}>Margin {margin}%</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            </Bagian>

            {/* ------------------------------------------------ stok */}
            {jenis === 'FISIK' && (
              <Bagian judul="Stok">
                <View style={[gaya.kartu, gaya.isiKartu]}>
                  {ubah ? (
                    <View style={gaya.stokSekarang}>
                      <View style={gaya.barisStok}>
                        <Text style={[gaya.labelIsian, gaya.labelStok]}>Stok sekarang</Text>
                        <Text style={[gaya.nilaiStok, (produk?.stok ?? 0) <= 0 && { color: warna.merahTua }]}>
                          {angka(produk?.stok ?? 0)} <Text style={gaya.satuanStok}>{produk?.satuan ?? 'pcs'}</Text>
                        </Text>
                      </View>
                      {produk?.berstok && (
                        <View style={gaya.barisStok}>
                          <TombolStok ikon="add-circle-outline" judul="Tambah stok" onPress={() => router.push({ pathname: '/produk/stok', params: { id: String(produk.id) } })} />
                          <TombolStok
                            ikon="create-outline"
                            judul="Koreksi"
                            petunjuk="Untuk barang rusak, hilang, atau salah catat"
                            onPress={() => router.push({ pathname: '/produk/koreksi', params: { id: String(produk.id) } })}
                          />
                        </View>
                      )}
                    </View>
                  ) : (
                    <>
                      <Text style={gaya.labelIsian}>Stok awal</Text>
                      <PengaturJumlah label="Stok awal" nilai={stok} onUbah={setStok} galat={kolom.stok} />
                      <Text style={gaya.petunjuk}>{kolom.stok ? '' : 'Dicatat sebagai modal pemilik.'}</Text>
                    </>
                  )}

                  <Isian label="Satuan" value={satuan} onChangeText={setSatuan} maxLength={20} galat={kolom.satuan} style={[gaya.isianRapat, { marginTop: 14 }]} />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={gaya.gulirChip} contentContainerStyle={gaya.deretChip}>
                    {SATUAN_UMUM.map((s) => {
                      const pilih = s === satuan.trim().toLowerCase();
                      return (
                        <Pressable
                          key={s}
                          onPress={() => setSatuan(s)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: pilih }}
                          style={(st) => [gaya.chip, pilih && gaya.chipAktif, tekan(st)]}
                        >
                          <Text style={[gaya.teksChip, pilih && gaya.teksChipAktif]}>{s}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              </Bagian>
            )}

            {/* ------------------------------------------------ status */}
            {ubah && (
              <Bagian judul="Status">
                <View style={[gaya.kartu, gaya.status]}>
                  <View style={[gaya.ikonStatus, { backgroundColor: aktif ? warna.hijauMuda : warna.latar }]}>
                    <Ionicons name={aktif ? 'storefront-outline' : 'eye-off-outline'} size={19} color={aktif ? warna.hijauTua : warna.teksRedup} accessible={false} />
                  </View>
                  <View style={gaya.tengah}>
                    <Text style={gaya.judulStatus}>{aktif ? 'Dijual' : 'Nonaktif'}</Text>
                    <Text style={gaya.subStatus}>
                      {aktif ? 'Muncul di halaman Jual.' : 'Tidak muncul saat menjual. Riwayat penjualannya tetap ada.'}
                    </Text>
                  </View>
                  <Switch
                    value={aktif}
                    onValueChange={setAktif}
                    accessibilityLabel="Produk dijual"
                    trackColor={{ false: warna.garisInput, true: warna.hijau }}
                    thumbColor={warna.putih}
                    {...(Platform.OS === 'web' ? { activeThumbColor: warna.putih } : {})}
                  />
                </View>
              </Bagian>
            )}
          </>
        )}
      </ScrollView>

      <View style={[gaya.bilah, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.dalamBilah}>
          {galat && (
            <View style={gaya.galatBilah} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={18} color={warna.merahTua} accessible={false} />
              <Text style={gaya.teksGalatBilah}>{galat}</Text>
            </View>
          )}
          <Pressable
            onPress={simpan}
            disabled={menyimpan || memuatProduk}
            accessibilityRole="button"
            accessibilityState={{ disabled: menyimpan || memuatProduk, busy: menyimpan }}
            style={(s) => [gaya.tombolSimpan, (menyimpan || memuatProduk) && { opacity: 0.7 }, tekan(s)]}
          >
            {menyimpan ? (
              <ActivityIndicator color={warna.putih} />
            ) : (
              <>
                <Ionicons name="checkmark" size={20} color={warna.putih} accessible={false} />
                <Text style={gaya.teksSimpan}>{ubah ? 'Simpan perubahan' : 'Simpan produk'}</Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ------------------------------------------------------------------ komponen

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <View style={gaya.bagian}>
      <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>{judul}</Text>
      {children}
    </View>
  );
}

function Pratinjau({ nama, kategori, jenis, jual, untung, stok, satuan, aktif }: {
  nama: string;
  kategori: string | null;
  jenis: JenisProduk;
  jual: number;
  untung: number;
  stok: number | null;
  satuan: string;
  aktif: boolean;
}) {
  const { ikon, skema } = gayaJenis(nama, kategori, jenis);
  const judulJenis = JENIS.find((j) => j.nilai === jenis)!.judul;
  return (
    <View style={gaya.hero} accessible accessibilityLabel={`Pratinjau: ${nama || 'produk tanpa nama'}, ${rupiah(jual)}`}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <Text style={gaya.labelHero}>Pratinjau di halaman Jual</Text>
      <View style={gaya.barisHero}>
        <View style={[gaya.ikonHero, { backgroundColor: nada[skema].latar }]}>
          <Ionicons name={ikon} size={24} color={nada[skema].teks} accessible={false} />
        </View>
        <View style={gaya.tengah}>
          <Text style={[gaya.namaHero, !nama.trim() && { color: warna.teksTerang }]} numberOfLines={2}>{nama.trim() || 'Nama produk'}</Text>
          <Text style={gaya.subHero} numberOfLines={1}>{[kategori, judulJenis].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <Text style={gaya.hargaHero} numberOfLines={1}>{rupiah(jual)}</Text>
      <View style={gaya.barisPil}>
        {jual > 0 && (
          <View style={[gaya.pil, untung < 0 && gaya.pilRugi]}>
            <Ionicons name={untung < 0 ? 'trending-down' : 'trending-up'} size={13} color={untung < 0 ? '#fecaca' : MINT} accessible={false} />
            <Text style={[gaya.teksPil, { color: untung < 0 ? '#fecaca' : MINT }]}>
              {untung < 0 ? 'Rugi' : 'Untung'} {rupiah(Math.abs(untung))}
            </Text>
          </View>
        )}
        {stok !== null && (
          <View style={gaya.pil}>
            <Ionicons name="cube-outline" size={13} color={warna.putih} accessible={false} />
            <Text style={gaya.teksPil}>Stok {angka(stok)} {satuan}</Text>
          </View>
        )}
        {!aktif && (
          <View style={[gaya.pil, gaya.pilNonaktif]}>
            <Ionicons name="eye-off-outline" size={13} color="#fde68a" accessible={false} />
            <Text style={[gaya.teksPil, { color: '#fde68a' }]}>Nonaktif</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function IsianRupiah({ label, nilai, onUbah, galat, terkunci }: {
  label: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  galat?: string;
  terkunci?: boolean;
}) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={gaya.tengah}>
      <Text style={gaya.labelIsian}>{label}</Text>
      <View style={[gaya.bingkaiRp, fokus && gaya.bingkaiFokus, galat && gaya.bingkaiGalat, terkunci && gaya.bingkaiTerkunci]}>
        <Text style={gaya.rp}>Rp</Text>
        <TextInput
          value={nilai}
          onChangeText={(t) => onUbah(rapikanNominal(t))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={warna.garisInput}
          editable={!terkunci}
          accessibilityLabel={`${label} dalam rupiah${terkunci ? ', terkunci' : ''}`}
          accessibilityHint={galat}
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          style={[gaya.isianRp, terkunci && { color: warna.teksRedup }, tanpaGarisFokus]}
        />
        {terkunci && <Ionicons name="lock-closed" size={15} color={warna.teksSamar} accessible={false} />}
      </View>
      {galat ? <Text style={gaya.teksGalat}>{galat}</Text> : null}
    </View>
  );
}

function TombolStok({ ikon, judul, petunjuk, onPress }: { ikon: NamaIkon; judul: string; petunjuk?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint={petunjuk} style={(s) => [gaya.tombolStok, tekan(s)]}>
      <Ionicons name={ikon} size={18} color={warna.utamaTua} accessible={false} />
      <Text style={gaya.teksTombolStok}>{judul}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, gap: 20 },
  ditekan: { transform: [{ scale: 0.97 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },
  isiKartu: { padding: 16 },
  tengah: { flex: 1, minWidth: 0 },
  bagian: { gap: 10 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  labelIsian: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  petunjuk: { color: warna.teksRedup, fontSize: 12, marginTop: 4 },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: 4 },
  isianRapat: { marginBottom: 8 },

  // pratinjau
  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18, gap: 10 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -120, right: -60, backgroundColor: 'rgba(54, 75, 220, 0.45)' },
  labelHero: { color: warna.teksTerang, fontSize: 12, fontWeight: '700' },
  barisHero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ikonHero: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  namaHero: { color: warna.putih, fontSize: 18, fontWeight: '800', lineHeight: 23 },
  subHero: { color: warna.teksTerang, fontSize: 12, marginTop: 2 },
  hargaHero: { color: warna.putih, fontSize: 32, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  barisPil: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pil: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  pilRugi: { backgroundColor: 'rgba(254, 202, 202, 0.14)' },
  pilNonaktif: { backgroundColor: 'rgba(253, 230, 138, 0.14)' },
  teksPil: { color: warna.putih, fontSize: 12, fontWeight: '700' },

  // jenis
  deretJenis: { flexDirection: 'row', gap: 10 },
  jenis: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 2,
    padding: 12,
    borderRadius: 18,
    backgroundColor: warna.putih,
    borderWidth: 1,
    borderColor: warna.garis,
    ...bayanganKartu,
  },
  jenisAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  ikonJenis: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar, marginBottom: 6 },
  ikonJenisAktif: { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  judulJenis: { color: warna.teks, fontSize: 15, fontWeight: '800' },
  subJenis: { color: warna.teksRedup, fontSize: 11 },
  penjelasan: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, paddingHorizontal: 4 },
  penjelasanKartu: { marginTop: 10, paddingHorizontal: 0 },
  teksPenjelasan: { flex: 1, minWidth: 0, color: warna.teksRedup, fontSize: 12, lineHeight: 17 },

  // chip
  gulirChip: { marginHorizontal: -16 },
  deretChip: { gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.penuh,
    backgroundColor: warna.putih,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  chipAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  chipSaran: { borderColor: warna.hijau, borderStyle: 'dashed', backgroundColor: warna.hijauMuda },
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },

  // harga
  barisHarga: { flexDirection: 'row', gap: 10 },
  bingkaiRp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 58,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  bingkaiFokus: { borderColor: warna.utama, backgroundColor: warna.putih, boxShadow: `0 0 0 2px ${warna.utamaMuda}` },
  bingkaiGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  bingkaiTerkunci: { backgroundColor: warna.latar, borderStyle: 'dashed' },
  rp: { color: warna.teksRedup, fontSize: 16, fontWeight: '700' },
  isianRp: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 20, fontWeight: '800', paddingVertical: 12, fontVariant: ['tabular-nums'] },
  labelCepat: { color: warna.teksRedup, fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 7 },
  untung: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 12, borderRadius: 16, backgroundColor: warna.hijauMuda },
  rugi: { backgroundColor: warna.merahMuda },
  ikonUntung: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.putih },
  labelUntung: { color: warna.hijauTua, fontSize: 12, fontWeight: '600' },
  nilaiUntung: { color: warna.hijauTua, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  pilMargin: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: warna.putih },
  teksMargin: { color: warna.hijauTua, fontSize: 12, fontWeight: '800' },

  // stok
  stokSekarang: { gap: 12 },
  barisStok: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  labelStok: { flex: 1, marginBottom: 0 },
  nilaiStok: { color: warna.teks, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  satuanStok: { color: warna.teksRedup, fontSize: 15, fontWeight: '600' },
  tombolStok: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, paddingHorizontal: 10, borderRadius: radius.penuh, backgroundColor: warna.utamaMuda },
  teksTombolStok: { color: warna.utamaTua, fontSize: 14, fontWeight: '800' },

  // status
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  ikonStatus: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  judulStatus: { color: warna.teks, fontSize: 15, fontWeight: '800' },
  subStatus: { color: warna.teksRedup, fontSize: 12, marginTop: 2, lineHeight: 17 },

  // bilah simpan
  bilah: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: warna.putih,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    boxShadow: '0 -6px 24px rgba(16, 24, 49, 0.10)',
  },
  dalamBilah: { width: '100%', maxWidth: 608, alignSelf: 'center', gap: 10 },
  galatBilah: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: warna.merahMuda },
  teksGalatBilah: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  tombolSimpan: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 18,
    backgroundColor: warna.hijauTua,
    boxShadow: '0 6px 14px rgba(4, 120, 87, 0.25)',
  },
  teksSimpan: { color: warna.putih, fontSize: 16, fontWeight: '800' },

  // kerangka
  kerangkaHero: { height: 170, borderRadius: 24 },
  kerangkaKartu: { height: 160, borderRadius: 22 },
});
