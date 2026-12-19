import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gayaLayar, KartuKosong, KerangkaDaftar, PitaInfo } from '@/components/Daftar';
import { ChipCepat, IsianNominal, PengaturJumlah, PilihSumberDana, PilihTanggal, PitaGalat, TombolUtama } from '@/components/FormUang';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { TombolKedua } from '@/components/Kolom';
import { KepalaProduk, Perubahan } from '@/components/Stok';
import { Galat, Isian } from '@/components/ui';
import { ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, hariIniIso, rapikanNominal, rupiah, tanggalSah, uraiNominal } from '@/lib/format';
import { kembali } from '@/lib/navigasi';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { warna } from '@/lib/theme';
import type { Produk, SumberDana } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const JUMLAH_CEPAT = [5, 10, 20, 50, 100].map((n) => ({ nilai: n, label: angka(n) }));

/** Modal rata-rata setelah stok bertambah; aturannya sama dengan server, dibulatkan ke rupiah penuh. */
function modalRataRata(produk: Produk, jumlah: number, harga: number): number {
  if (produk.stok <= 0) return harga;
  return Math.round((produk.stok * produk.hargaPokok + jumlah * harga) / (produk.stok + jumlah));
}

export default function TambahStok() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const manajer = !!useAuth().pengguna?.manajer;
  const { data: produk, galat: galatMuat, segarkan } = useApi<Produk>(`/penjualan/produk/${id}`);

  const [jumlah, setJumlah] = useState('');
  const [hargaModal, setHargaModal] = useState('');
  const [sumber, setSumber] = useState<SumberDana>('KAS');
  const [tanggal, setTanggal] = useState(hariIniIso());
  const [catatan, setCatatan] = useState('');
  const [terisi, setTerisi] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const { kirim } = useSekaliKirim();
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});
  const [hasil, setHasil] = useState<{ produk: Produk; jumlah: number; bayar: number } | null>(null);

  // Isi formulir sekali saja, agar ketikan tidak tertimpa saat layar disegarkan.
  useEffect(() => {
    if (!produk || terisi) return;
    setHargaModal(produk.hargaPokok ? rapikanNominal(String(produk.hargaPokok).replace('.', ',')) : '');
    setTerisi(true);
  }, [produk, terisi]);

  if (hasil) return <HasilStok {...hasil} />;
  if (galatMuat && !produk) return <Galat galat={galatMuat} onUlang={segarkan} />;
  if (!produk || !terisi) return <View style={gaya.isi}><KerangkaDaftar baris={4} /></View>;
  if (!produk.berstok) {
    const elektrik = produk.jenis === 'ELEKTRIK';
    return (
      <View style={gaya.isi}>
        <KartuKosong
          ikon={elektrik ? 'flash-outline' : 'construct-outline'}
          judul={`${produk.nama} tidak punya stok`}
          teks={elektrik ? 'Penjualannya memotong saldo deposit, jadi yang perlu diisi adalah saldo depositnya.' : 'Jasa tidak memakai stok barang.'}
        />
        {elektrik && <TombolUtama judul="Buka saldo deposit" ikon="phone-portrait-outline" onPress={() => router.replace('/deposit')} memuat={false} />}
      </View>
    );
  }

  const satuan = produk.satuan ?? 'pcs';
  const qty = Number(jumlah || 0);
  const harga = uraiNominal(hargaModal);
  const bayar = qty * harga;
  const modalBaru = modalRataRata(produk, qty, harga);
  const untung = produk.hargaJual - modalBaru;

  /** Galat tidak berlaku lagi begitu isiannya diperbaiki. */
  const hapusGalat = (nama: string) => {
    setGalat(null);
    setKolom(({ [nama]: _, ...sisa }) => sisa);
  };

  const simpan = async () => {
    const kurang: Record<string, string> = {};
    if (qty <= 0) kurang.kuantitas = 'Isi dulu jumlah yang ditambah.';
    if (!hargaModal) kurang.hargaModal = 'Isi dulu harga modalnya. Barang gratis diisi 0.';
    if (!tanggalSah(tanggal)) kurang.tanggal = 'Tanggal tidak valid.';
    setKolom(kurang);
    const pesan = Object.values(kurang)[0] ?? null;
    setGalat(pesan);
    if (pesan) return;

    setMenyimpan(true);
    try {
      const terbaru = await kirim<Produk>(`/penjualan/produk/${produk.id}/stok`, {
        tanggal,
        kuantitas: qty,
        hargaModal: harga,
        sumberDana: sumber,
        catatan: catatan.trim() || null,
      });
      setHasil({ produk: terbaru, jumlah: qty, bayar });
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(false);
    }
  };

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
        <KepalaProduk produk={produk} />

        <View style={[gaya.kartu, gaya.isiKartu]}>
          <View>
            <Text style={gaya.label}>Tambah berapa {satuan}?</Text>
            <PengaturJumlah label="Jumlah ditambah" nilai={jumlah} onUbah={(t) => { setJumlah(t); hapusGalat('kuantitas'); }} galat={kolom.kuantitas} />
            <ChipCepat pilihan={JUMLAH_CEPAT} aktif={qty} onPilih={(n) => { setJumlah(String(n)); hapusGalat('kuantitas'); }} />
          </View>
          <IsianNominal label={`Harga modal per ${satuan}`} nilai={hargaModal} onUbah={(t) => { setHargaModal(t); hapusGalat('hargaModal'); }} cepat={[]} galat={kolom.hargaModal} />
        </View>

        {qty > 0 && !!hargaModal && (
          <View style={[gaya.kartu, gaya.perubahan]}>
            <Perubahan label="Stok" lama={angka(produk.stok)} baru={`${angka(produk.stok + qty)} ${satuan}`} />
            <Perubahan label={produk.stok > 0 ? 'Modal rata-rata' : 'Harga modal'} lama={rupiah(produk.hargaPokok)} baru={rupiah(modalBaru)} />
            <Perubahan label={`${untung >= 0 ? 'Untung' : 'Rugi'} per ${satuan}`} baru={rupiah(Math.abs(untung))} warnaBaru={untung >= 0 ? warna.hijauTua : warna.merahTua} />
          </View>
        )}
        {qty > 0 && !!hargaModal && untung <= 0 && (
          <PitaInfo ikon="warning" skema="merah">{`Harga jualnya ${rupiah(produk.hargaJual)}, tidak lebih tinggi dari modalnya. Naikkan harga jual di data produk supaya tidak rugi.`}</PitaInfo>
        )}

        <View style={[gaya.kartu, gaya.isiKartu]}>
          <PilihSumberDana nilai={sumber} onUbah={setSumber} />
          <PilihTanggal nilai={tanggal} onUbah={(iso) => { setTanggal(iso); hapusGalat('tanggal'); }} galat={kolom.tanggal} />
          <Isian
            label="Catatan (opsional)"
            value={catatan}
            onChangeText={(t) => { setCatatan(t); hapusGalat('catatan'); }}
            maxLength={100}
            placeholder="Contoh: kulakan di grosir"
            galat={kolom.catatan}
            style={gaya.isianAkhir}
          />
        </View>

        {manajer && (
          <TombolKedua
            judul="Stok tidak cocok? Koreksi stok"
            ikon="create-outline"
            onPress={() => router.replace({ pathname: '/produk/koreksi', params: { id: String(produk.id) } })}
          />
        )}
      </ScrollView>

      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.isiKaki}>
          {galat && <PitaGalat>{galat}</PitaGalat>}
          <TombolUtama judul={bayar > 0 ? `Simpan ${rupiah(bayar)}` : 'Simpan tambah stok'} onPress={simpan} memuat={menyimpan} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function HasilStok({ produk, jumlah, bayar }: { produk: Produk; jumlah: number; bayar: number }) {
  const insets = useSafeAreaInsets();
  const satuan = produk.satuan ?? 'pcs';
  return (
    <View style={gayaLayar.layar}>
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi}>
        <KartuHero ikon="checkmark-circle" label="Stok bertambah" nilai={`+${angka(jumlah)} ${satuan}`} hiasan="hijau">
          <DeretPil>
            <PilHero ikon="cube-outline" teks={`Sekarang ${angka(produk.stok)} ${satuan}`} />
            <PilHero ikon="pricetag-outline" teks={`Modal ${rupiah(produk.hargaPokok)}`} />
          </DeretPil>
          <CatatanHero>{bayar > 0 ? `${produk.nama}. Pembelian ${rupiah(bayar)} sudah dicatat di jurnal.` : `${produk.nama}. Tidak ada uang keluar.`}</CatatanHero>
        </KartuHero>
      </ScrollView>
      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.isiKaki}>
          <TombolUtama judul="Selesai" onPress={() => kembali('/produk')} memuat={false} />
        </View>
      </View>
    </View>
  );
}

const gaya = StyleSheet.create({
  isi: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 14 },
  isiKaki: { width: '100%', maxWidth: 608, alignSelf: 'center' },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  isiKartu: { padding: 16, gap: 18 },
  label: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  isianAkhir: { marginBottom: 0 },
  perubahan: { paddingHorizontal: 16, paddingVertical: 7 },
});
