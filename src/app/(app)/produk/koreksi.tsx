import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, PitaInfo } from '@/components/Daftar';
import { ChipTeks, PengaturJumlah, PilihSumberDana, PitaGalat, TombolUtama } from '@/components/FormUang';
import { HanyaManajer } from '@/components/HanyaManajer';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { TombolKedua } from '@/components/Kolom';
import { KepalaProduk, Perubahan } from '@/components/Stok';
import { Galat, Isian } from '@/components/ui';
import { ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, rupiah, tanggal } from '@/lib/format';
import { kembali } from '@/lib/navigasi';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { warna } from '@/lib/theme';
import type { AlasanKoreksi, KoreksiStok, Produk, SumberDana } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const LABEL_ALASAN: Record<AlasanKoreksi, string> = {
  RUSAK: 'Rusak',
  HILANG: 'Hilang',
  SALAH_HITUNG: 'Hitung ulang',
  SALAH_CATAT: 'Salah catat',
};
const ALASAN = Object.keys(LABEL_ALASAN) as AlasanKoreksi[];
const PENJELASAN: Record<AlasanKoreksi, string> = {
  RUSAK: 'Harga modalnya dicatat sebagai kerugian stok.',
  HILANG: 'Harga modalnya dicatat sebagai kerugian stok.',
  SALAH_HITUNG: 'Jumlah barang tidak cocok dan sebabnya tidak diketahui. Selisihnya dicatat sebagai kerugian stok.',
  SALAH_CATAT: 'Jumlah yang diisi di Tambah stok kelebihan. Uangnya dikembalikan, jadi bukan kerugian.',
};
const UANG_KEMBALI: Record<SumberDana, string> = {
  KAS: 'Kembali ke kas toko',
  UTANG: 'Utang berkurang',
  MODAL: 'Kembali ke uang pribadi',
};

/** "-3 pcs" atau "+2 pcs". */
const beda = (n: number, satuan?: string) => (n > 0 ? '+' : '-') + angka(Math.abs(n)) + (satuan ? ` ${satuan}` : '');

/** Menyamakan stok dengan barang yang sebenarnya ada: rusak, hilang, hitung ulang, atau salah catat. */
export default function LayarKoreksiStok() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const manajer = !!useAuth().pengguna?.manajer;
  const { data: produk, galat: galatMuat, segarkan } = useApi<Produk>(manajer ? `/penjualan/produk/${id}` : null);
  const riwayat = useApi<KoreksiStok[]>(manajer ? `/penjualan/produk/${id}/koreksi-stok` : null);

  /** Stok yang tampil saat barangnya mulai dihitung; selisihnya dihitung dari sini. */
  const [tercatat, setTercatat] = useState<number | null>(null);
  const [sebenarnya, setSebenarnya] = useState('');
  const [alasan, setAlasan] = useState<AlasanKoreksi | null>(null);
  const [sumber, setSumber] = useState<SumberDana>('KAS');
  const [catatan, setCatatan] = useState('');
  const [stokBerubah, setStokBerubah] = useState<string | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});
  const [hasil, setHasil] = useState<{ produk: Produk; selisih: number; keterangan: string } | null>(null);
  const { kirim, mulaiBaru } = useSekaliKirim();

  // Bila stoknya berubah selagi dihitung (misalnya terjual di HP lain), hitungan tadi tidak berlaku lagi.
  useEffect(() => {
    if (!produk || produk.stok === tercatat) return;
    if (tercatat !== null) {
      setStokBerubah(`Stok tercatat baru saja berubah dari ${angka(tercatat)} menjadi ${angka(produk.stok)}. Hitung lagi barangnya.`);
      mulaiBaru();
    }
    setTercatat(produk.stok);
    setSebenarnya(String(produk.stok));
  }, [produk, tercatat, mulaiBaru]);

  if (!manajer) return <HanyaManajer teks="Hanya manajer yang bisa mengoreksi stok. Laporkan barang yang rusak atau hilang ke manajer." />;
  if (hasil) return <HasilKoreksi {...hasil} />;
  if (galatMuat && !produk) return <Galat galat={galatMuat} onUlang={segarkan} />;
  if (!produk || tercatat === null) return <View style={gaya.isi}><KerangkaDaftar baris={4} /></View>;
  if (!produk.berstok) {
    return (
      <View style={gaya.isi}>
        <KartuKosong ikon="cube-outline" judul={`${produk.nama} tidak punya stok`} teks="Hanya barang fisik yang stoknya bisa dikoreksi." />
      </View>
    );
  }

  const satuan = produk.satuan ?? 'pcs';
  const selisih = sebenarnya === '' ? 0 : Number(sebenarnya) - tercatat;
  const nilai = Math.abs(selisih) * produk.hargaPokok;
  // Stok yang ternyata lebih banyak hanya punya satu kemungkinan di sini: salah hitung sebelumnya.
  const dipakai: AlasanKoreksi | null = selisih > 0 ? 'SALAH_HITUNG' : alasan;
  const uang = selisih > 0 ? 'Kerugian berkurang' : dipakai === 'SALAH_CATAT' ? UANG_KEMBALI[sumber] : 'Kerugian';

  const hapusGalat = (nama: string) => {
    setGalat(null);
    setStokBerubah(null);
    setKolom(({ [nama]: _, ...sisa }) => sisa);
  };

  const simpan = async () => {
    const kurang: Record<string, string> = {};
    if (sebenarnya === '') kurang.stokSebenarnya = 'Isi dulu jumlah barang yang ada.';
    else if (selisih === 0) kurang.stokSebenarnya = 'Jumlahnya masih sama dengan stok tercatat.';
    else if (dipakai === null) kurang.alasan = 'Pilih dulu alasannya.';
    setKolom(kurang);
    const pesan = Object.values(kurang)[0] ?? null;
    setGalat(pesan);
    if (pesan || dipakai === null) return;

    setMenyimpan(true);
    try {
      const terbaru = await kirim<Produk>(`/penjualan/produk/${produk.id}/koreksi-stok`, {
        stokTercatat: tercatat,
        stokSebenarnya: Number(sebenarnya),
        alasan: dipakai,
        sumberDana: dipakai === 'SALAH_CATAT' ? sumber : null,
        catatan: catatan.trim() || null,
      });
      setHasil({ produk: terbaru, selisih, keterangan: nilai > 0 ? `${uang} ${rupiah(nilai)}, sudah dicatat di jurnal.` : 'Harga modalnya nol, jadi tidak ada yang dicatat di jurnal.' });
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(false);
      segarkan();
      riwayat.segarkan();
    }
  };

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
        <KepalaProduk produk={produk} />
        {stokBerubah && !galat && <PitaInfo ikon="refresh" skema="kuning">{stokBerubah}</PitaInfo>}

        <View style={[gaya.kartu, gaya.isiKartu]}>
          <View>
            <Text style={gaya.label}>Berapa {satuan} yang ada sekarang?</Text>
            <PengaturJumlah label="Jumlah yang ada" nilai={sebenarnya} onUbah={(t) => { setSebenarnya(t); hapusGalat('stokSebenarnya'); }} galat={kolom.stokSebenarnya} />
          </View>
          {selisih > 0 && (
            <Text style={gaya.petunjuk}>Kalau bertambah karena baru beli barang, pakai Tambah stok supaya uang pembeliannya ikut tercatat.</Text>
          )}
          {selisih < 0 && (
            <View>
              <Text style={gaya.label}>Kenapa berkurang?</Text>
              <ChipTeks
                semuaTampil
                pilihan={ALASAN.map((a) => LABEL_ALASAN[a])}
                aktif={alasan ? LABEL_ALASAN[alasan] : ''}
                onPilih={(label) => { setAlasan(ALASAN.find((a) => LABEL_ALASAN[a] === label) ?? null); hapusGalat('alasan'); }}
              />
              {kolom.alasan ? <Text style={gaya.teksGalat}>{kolom.alasan}</Text> : alasan && <Text style={[gaya.petunjuk, gaya.jarak]}>{PENJELASAN[alasan]}</Text>}
            </View>
          )}
          {selisih < 0 && alasan === 'SALAH_CATAT' && <PilihSumberDana label="Waktu itu dibayar dari" nilai={sumber} onUbah={setSumber} />}
          <Isian
            label="Catatan (opsional)"
            value={catatan}
            onChangeText={(t) => { setCatatan(t); hapusGalat('catatan'); }}
            maxLength={100}
            placeholder="Contoh: kena air hujan"
            galat={kolom.catatan}
            style={gaya.isianAkhir}
          />
        </View>

        {selisih !== 0 && dipakai && (
          <View style={[gaya.kartu, gaya.perubahan]}>
            <Perubahan label="Stok" lama={angka(tercatat)} baru={`${angka(Number(sebenarnya))} ${satuan}`} />
            <Perubahan label={uang} baru={rupiah(nilai)} warnaBaru={selisih < 0 && dipakai !== 'SALAH_CATAT' ? warna.merahTua : warna.hijauTua} />
          </View>
        )}

        {!!riwayat.data?.length && (
          <View style={gaya.riwayat}>
            <JudulSeksi>Koreksi sebelumnya</JudulSeksi>
            <KartuDaftar>
              {riwayat.data.map((k, i) => (
                <BarisDaftar
                  key={k.id}
                  garis={i > 0}
                  ikon={k.selisih < 0 ? 'remove-circle-outline' : 'add-circle-outline'}
                  skema={k.selisih < 0 ? 'merah' : 'hijau'}
                  judul={k.alasanLabel}
                  sub={[tanggal(k.tanggal), k.dibuatOleh, k.catatan].filter(Boolean).join(' · ')}
                  nilai={beda(k.selisih)}
                  bawahNilai={<Text style={gaya.nilaiRiwayat}>{rupiah(k.nilai)}</Text>}
                  label={[k.alasanLabel, beda(k.selisih, satuan), rupiah(k.nilai), tanggal(k.tanggal), k.dibuatOleh, k.catatan].filter(Boolean).join(', ')}
                />
              ))}
            </KartuDaftar>
          </View>
        )}
      </ScrollView>

      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.isiKaki}>
          {galat && <PitaGalat>{galat}</PitaGalat>}
          <TombolUtama judul="Simpan koreksi" onPress={simpan} memuat={menyimpan} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function HasilKoreksi({ produk, selisih, keterangan }: { produk: Produk; selisih: number; keterangan: string }) {
  const insets = useSafeAreaInsets();
  const satuan = produk.satuan ?? 'pcs';
  return (
    <View style={gayaLayar.layar}>
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi}>
        <KartuHero ikon="checkmark-circle" label="Stok dikoreksi" nilai={beda(selisih, satuan)} hiasan="hijau">
          <DeretPil>
            <PilHero ikon="cube-outline" teks={`Sekarang ${angka(produk.stok)} ${satuan}`} />
          </DeretPil>
          <CatatanHero>{`${produk.nama}. ${keterangan}`}</CatatanHero>
        </KartuHero>
        {selisih < 0 && (
          <TombolKedua judul="Tambah stok" ikon="add-circle-outline" onPress={() => router.replace({ pathname: '/produk/stok', params: { id: String(produk.id) } })} />
        )}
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
  petunjuk: { color: warna.teksRedup, fontSize: 13, lineHeight: 19 },
  jarak: { marginTop: 10 },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: 8 },
  isianAkhir: { marginBottom: 0 },
  perubahan: { paddingHorizontal: 16, paddingVertical: 7 },
  riwayat: { gap: 10, marginTop: 4 },
  nilaiRiwayat: { color: warna.teksRedup, fontSize: 12, fontVariant: ['tabular-nums'] },
});
