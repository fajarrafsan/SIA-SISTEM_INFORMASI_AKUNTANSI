import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableStateCallbackType,
} from 'react-native';

import { IsianNominal, PilihSumberDana, PilihTanggal, PitaGalat, PitaSukses, TombolUtama } from '@/components/FormUang';
import { Kerangka } from '@/components/Kerangka';
import { Lembar } from '@/components/Lembar';
import { Galat, Isian, type NamaIkon } from '@/components/ui';
import { ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka, hariIniIso, jumlahkan, labelHari, rupiah, tanggalSah, uraiNominal } from '@/lib/format';
import { kelompokTanggal } from '@/lib/kelompok';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { radius, warna } from '@/lib/theme';
import type { Deposit, MutasiDeposit, SumberDana } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Aksen hijau mint, serasi dengan halaman lain. */
const MINT = '#a7f3d0';
const NOMINAL_CEPAT = [100_000, 200_000, 500_000, 1_000_000];
const DEPOSIT_MENIPIS = 100_000;
/** Server hanya mengirim mutasi terakhir sebanyak ini. */
const BATAS_RIWAYAT = 50;

type Filter = 'SEMUA' | 'MASUK' | 'KELUAR';
const FILTER: { nilai: Filter; label: string }[] = [
  { nilai: 'SEMUA', label: 'Semua' },
  { nilai: 'MASUK', label: 'Masuk' },
  { nilai: 'KELUAR', label: 'Terpakai' },
];

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;

function cocokFilter(m: MutasiDeposit, filter: Filter): boolean {
  return filter === 'SEMUA' || (filter === 'MASUK' ? m.masuk > 0 : m.masuk <= 0);
}

/**
 * Keterangan jurnal panjang dan mirip satu sama lain, jadi yang ditonjolkan
 * adalah tujuan, pelanggan, atau jenis kejadiannya. Keterangan yang tidak
 * dikenali ditampilkan apa adanya.
 */
function uraiKeterangan(m: MutasiDeposit): { judul: string; sub: string } {
  const teks = m.keterangan ?? '';
  const jual = /^Penjualan (\S+) kepada (.+?) \((tunai|kredit)\)(?: ke (.+))?$/.exec(teks);
  if (jual) {
    const [, nomor, pelanggan, cara, tujuan] = jual;
    const umum = pelanggan === 'Pelanggan Umum';
    return {
      judul: umum ? (tujuan ?? 'Penjualan') : pelanggan,
      sub: [cara === 'kredit' ? 'Kasbon' : 'Tunai', umum ? null : tujuan, nomor].filter(Boolean).join(' · '),
    };
  }
  const batal = /^Pembalik \S+ — batal (FJ-[\d-]+)(?:: (.+))?$/.exec(teks);
  if (batal) return { judul: 'Transaksi dibatalkan', sub: [batal[2], batal[1]].filter(Boolean).join(' · ') };
  const isi = /^Isi saldo deposit(?: — (.+))?$/.exec(teks);
  if (isi) return { judul: 'Isi saldo', sub: isi[1] ?? m.noBukti };
  return { judul: teks || m.noBukti, sub: m.noBukti };
}

/**
 * Saldo deposit di server pulsa. Isi saldo menambah akun Saldo Deposit;
 * setiap penjualan produk elektrik menguranginya sebesar harga modal.
 */
export default function LayarDeposit() {
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { data, galat, memuat, menyegarkan, segarkan } = useApi<Deposit>('/penjualan/deposit');
  const [filter, setFilter] = useState<Filter>('SEMUA');
  const [formTerbuka, setFormTerbuka] = useState(false);
  const [terisi, setTerisi] = useState<number | null>(null);

  useEffect(() => {
    if (terisi === null) return;
    const timer = setTimeout(() => setTerisi(null), 5000);
    return () => clearTimeout(timer);
  }, [terisi]);

  if (galat && !data) return <Galat galat={galat} onUlang={segarkan} />;

  const riwayat = data?.riwayat ?? [];
  const kelompok = kelompokTanggal(riwayat.filter((m) => cocokFilter(m, filter)));

  return (
    <>
      <ScrollView
        style={gaya.layar}
        contentContainerStyle={[gaya.isi, { paddingHorizontal: sisi }]}
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        <KartuSaldo data={data} onIsi={() => setFormTerbuka(true)} />

        {terisi !== null && <PitaSukses>{`Saldo deposit bertambah ${rupiah(terisi)}.`}</PitaSukses>}

        <View style={gaya.bagian}>
          <Text accessibilityRole="header" aria-level={2} style={gaya.judulBagian}>Riwayat</Text>
          {riwayat.length > 0 && (
            <View style={gaya.deretFilter}>
              {FILTER.map((f) => {
                const aktif = f.nilai === filter;
                const jumlah = riwayat.filter((m) => cocokFilter(m, f.nilai)).length;
                return (
                  <Pressable
                    key={f.nilai}
                    onPress={() => setFilter(f.nilai)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: aktif }}
                    accessibilityLabel={`${f.label}, ${jumlah} catatan`}
                    style={(s) => [gaya.chip, aktif && gaya.chipAktif, tekan(s)]}
                  >
                    <Text style={[gaya.teksChip, aktif && gaya.teksChipAktif]}>{f.label}</Text>
                    <View style={[gaya.hitungChip, aktif && gaya.hitungChipAktif]}>
                      <Text style={[gaya.teksHitung, aktif && gaya.teksHitungAktif]}>{angka(jumlah)}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {memuat || !data ? (
            <KerangkaRiwayat />
          ) : kelompok.length === 0 ? (
            <View style={[gaya.kartu, gaya.kosong]}>
              <View style={gaya.ikonKosong}>
                <Ionicons name="phone-portrait-outline" size={27} color={warna.utamaTua} accessible={false} />
              </View>
              <Text style={gaya.judulKosong}>
                {riwayat.length === 0 ? 'Belum ada riwayat' : filter === 'MASUK' ? 'Belum ada saldo masuk' : 'Belum ada saldo terpakai'}
              </Text>
              <Text style={gaya.teksKosong}>
                {riwayat.length === 0
                  ? 'Isi saldo dulu. Pemakaiannya tercatat sendiri setiap menjual pulsa atau token.'
                  : 'Tidak ada catatan seperti ini di riwayat terakhir.'}
              </Text>
            </View>
          ) : (
            kelompok.map((k) => (
              <View key={k.tanggal} style={gaya.kelompok}>
                <Text style={gaya.tanggal}>{labelHari(k.tanggal)}</Text>
                <View style={[gaya.kartu, gaya.daftar]}>
                  {k.isi.map((m, i) => <BarisMutasi key={`${m.jurnalId}-${i}`} m={m} garis={i > 0} />)}
                </View>
              </View>
            ))
          )}
          {riwayat.length >= BATAS_RIWAYAT && <Text style={gaya.catatan}>Yang tampil {BATAS_RIWAYAT} catatan terakhir.</Text>}
        </View>
      </ScrollView>

      {formTerbuka && (
        <LembarIsiSaldo
          saldo={data?.saldo ?? null}
          onTutup={() => setFormTerbuka(false)}
          onTersimpan={(jumlah) => {
            setFormTerbuka(false);
            setTerisi(jumlah);
            segarkan();
          }}
        />
      )}
    </>
  );
}

// ------------------------------------------------------------------ kartu saldo

function KartuSaldo({ data, onIsi }: { data: Deposit | null; onIsi: () => void }) {
  const manajer = !!useAuth().pengguna?.manajer;
  const menipis = data !== null && data.saldo < DEPOSIT_MENIPIS;
  const hariIni = hariIniIso();
  const mutasiHariIni = data?.riwayat.filter((m) => m.tanggal === hariIni) ?? [];
  // Bila seluruh riwayat yang dikirim server bertanggal hari ini, jumlahnya bisa belum lengkap.
  const lengkap = mutasiHariIni.length < BATAS_RIWAYAT;

  return (
    <View style={gaya.hero}>
      <View style={[StyleSheet.absoluteFill, gaya.wadahHiasan]} pointerEvents="none">
        <View style={gaya.hiasanBesar} />
      </View>
      <View style={gaya.barisLabel}>
        <View style={gaya.ikonHero}>
          <Ionicons name="phone-portrait-outline" size={18} color={MINT} accessible={false} />
        </View>
        <Text style={gaya.labelHero}>Saldo deposit</Text>
        {menipis && (
          <View style={gaya.pilMenipis}>
            <Ionicons name="warning" size={12} color={warna.kuningTua} accessible={false} />
            <Text style={gaya.teksMenipis}>{data.saldo <= 0 ? 'Habis' : 'Menipis'}</Text>
          </View>
        )}
      </View>
      {data ? (
        <Text style={[gaya.nilaiHero, data.saldo < 0 && { color: '#fca5a5' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {rupiah(data.saldo)}
        </Text>
      ) : (
        <Kerangka terang style={gaya.kerangkaNilai} />
      )}

      {data && lengkap && (
        <View style={gaya.arus}>
          <Arus label="Masuk hari ini" ikon="arrow-down" nilai={jumlahkan(mutasiHariIni.map((m) => m.masuk))} />
          <View style={gaya.garisTegak} />
          <Arus label="Terpakai hari ini" ikon="arrow-up" nilai={jumlahkan(mutasiHariIni.map((m) => m.keluar))} />
        </View>
      )}

      {manajer && (
        <Pressable onPress={onIsi} accessibilityRole="button" accessibilityLabel="Isi saldo deposit" style={(s) => [gaya.tombolIsi, tekan(s)]}>
          <Ionicons name="add-circle" size={21} color={warna.navyGelap} accessible={false} />
          <Text style={gaya.teksIsi}>Isi saldo</Text>
        </Pressable>
      )}
      <Text style={gaya.subHero}>
        Berkurang otomatis setiap menjual pulsa atau token, sebesar harga modalnya.{manajer ? '' : ' Saldo hanya bisa diisi manajer.'}
      </Text>
    </View>
  );
}

function Arus({ label, ikon, nilai }: { label: string; ikon: NamaIkon; nilai: number }) {
  return (
    <View style={gaya.tengah}>
      <View style={gaya.labelArus}>
        <Ionicons name={ikon} size={12} color={warna.teksTerang} accessible={false} />
        <Text style={gaya.teksArus} numberOfLines={1}>{label}</Text>
      </View>
      <Text style={gaya.nilaiArus} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{rupiah(nilai)}</Text>
    </View>
  );
}

// ------------------------------------------------------------------ riwayat

function BarisMutasi({ m, garis }: { m: MutasiDeposit; garis: boolean }) {
  const masuk = m.masuk > 0;
  const { judul, sub } = uraiKeterangan(m);
  const jumlah = masuk ? `+${rupiah(m.masuk)}` : `−${rupiah(m.keluar)}`;
  return (
    <Pressable
      disabled={m.jurnalId == null}
      onPress={() => m.jurnalId != null && router.push(`/jurnal/${m.jurnalId}`)}
      accessibilityRole={m.jurnalId == null ? undefined : 'button'}
      accessibilityLabel={[judul, sub, jumlah, `sisa ${rupiah(m.saldo)}`].join(', ')}
      accessibilityHint="Lihat jurnalnya"
      style={({ pressed }) => [gaya.baris, pressed && gaya.barisDitekan]}
    >
      {garis && <View style={gaya.garisBaris} />}
      <View style={[gaya.ikonBaris, { backgroundColor: masuk ? warna.hijauMuda : warna.biruMuda }]}>
        <Ionicons name={masuk ? 'arrow-down' : 'phone-portrait-outline'} size={19} color={masuk ? warna.hijauTua : warna.biruTua} accessible={false} />
      </View>
      <View style={gaya.tengah}>
        <Text style={gaya.judulBaris} numberOfLines={masuk ? 2 : 1}>{judul}</Text>
        <Text style={gaya.subBaris} numberOfLines={1}>{sub}</Text>
      </View>
      <View style={gaya.kanan}>
        <Text style={[gaya.jumlah, { color: masuk ? warna.hijauTua : warna.teks }]}>{jumlah}</Text>
        <Text style={gaya.sisa}>sisa {rupiah(m.saldo)}</Text>
      </View>
    </Pressable>
  );
}

function KerangkaRiwayat() {
  return (
    <View style={[gaya.kartu, gaya.daftar]}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={gaya.baris}>
          {i > 0 && <View style={gaya.garisBaris} />}
          <Kerangka style={gaya.kerangkaIkon} />
          <View style={gaya.tengah}>
            <Kerangka style={gaya.kerangkaJudul} />
            <Kerangka style={gaya.kerangkaSub} />
          </View>
          <Kerangka style={gaya.kerangkaJumlah} />
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ isi saldo

function LembarIsiSaldo({ saldo, onTutup, onTersimpan }: {
  saldo: number | null;
  onTutup: () => void;
  onTersimpan: (jumlah: number) => void;
}) {
  const [jumlah, setJumlah] = useState('');
  const [sumber, setSumber] = useState<SumberDana>('KAS');
  const [tgl, setTgl] = useState(hariIniIso());
  const [catatan, setCatatan] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const { kirim } = useSekaliKirim();
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});
  const nominal = uraiNominal(jumlah);

  /** Galat tidak berlaku lagi begitu isiannya diperbaiki. */
  const hapusGalat = (nama: string) => {
    setGalat(null);
    setKolom(({ [nama]: _, ...sisa }) => sisa);
  };

  const simpan = async () => {
    setGalat(null);
    setKolom({});
    if (nominal <= 0) {
      setKolom({ jumlah: 'Isi dulu jumlah saldonya.' });
      return;
    }
    if (!tanggalSah(tgl)) {
      setKolom({ tanggal: 'Tanggal tidak valid.' });
      return;
    }
    setMenyimpan(true);
    try {
      await kirim<Deposit>('/penjualan/deposit', {
        tanggal: tgl,
        jumlah: nominal,
        sumberDana: sumber,
        catatan: catatan.trim() || null,
      });
      onTersimpan(nominal);
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(false);
    }
  };

  return (
    <Lembar
      judul="Isi saldo deposit"
      sub={saldo === null ? undefined : nominal > 0 ? `Saldo menjadi ${rupiah(jumlahkan([saldo, nominal]))}` : `Saldo sekarang ${rupiah(saldo)}`}
      ikon="phone-portrait-outline"
      onTutup={onTutup}
      terkunci={menyimpan}
      abaikanLatar={jumlah !== '' || catatan !== ''}
      kaki={
        <>
          {galat && !Object.keys(kolom).length ? <PitaGalat>{galat}</PitaGalat> : null}
          <TombolUtama judul={nominal > 0 ? `Isi saldo ${rupiah(nominal)}` : 'Isi saldo'} onPress={simpan} memuat={menyimpan} />
        </>
      }
    >
      <View style={gaya.form}>
        <IsianNominal label="Jumlah" nilai={jumlah} onUbah={(t) => { setJumlah(t); hapusGalat('jumlah'); }} cepat={NOMINAL_CEPAT} galat={kolom.jumlah} autoFocus />
        <PilihSumberDana nilai={sumber} onUbah={setSumber} />
        <PilihTanggal nilai={tgl} onUbah={(iso) => { setTgl(iso); hapusGalat('tanggal'); }} galat={kolom.tanggal} />
        <Isian
          label="Catatan (opsional)"
          value={catatan}
          onChangeText={setCatatan}
          maxLength={100}
          placeholder="Contoh: transfer ke server pulsa"
          galat={kolom.catatan}
          style={gaya.isianAkhir}
        />
      </View>
    </Lembar>
  );
}

// ------------------------------------------------------------------ gaya

const bayanganKartu = { boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' } as const;

const gaya = StyleSheet.create({
  layar: { flex: 1, backgroundColor: warna.latar },
  isi: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingTop: 16, paddingBottom: 40, gap: 18 },
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, ...bayanganKartu },
  tengah: { flex: 1, minWidth: 0 },

  hero: { backgroundColor: warna.navyGelap, borderRadius: 24, padding: 18 },
  wadahHiasan: { overflow: 'hidden', borderRadius: 24 },
  hiasanBesar: { position: 'absolute', width: 230, height: 230, borderRadius: 115, top: -120, right: -70, backgroundColor: 'rgba(54, 75, 220, 0.5)' },
  barisLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ikonHero: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.1)' },
  labelHero: { flex: 1, color: warna.teksTerang, fontSize: 13, fontWeight: '600' },
  pilMenipis: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.penuh, backgroundColor: '#fde68a' },
  teksMenipis: { color: warna.kuningTua, fontSize: 12, fontWeight: '800' },
  nilaiHero: { color: warna.putih, fontSize: 36, fontWeight: '800', letterSpacing: -1.1, marginTop: 6, fontVariant: ['tabular-nums'] },
  arus: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.09)' },
  garisTegak: { width: 1, alignSelf: 'stretch', backgroundColor: 'rgba(255, 255, 255, 0.14)' },
  labelArus: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  teksArus: { flexShrink: 1, color: warna.teksTerang, fontSize: 12, fontWeight: '600' },
  nilaiArus: { color: warna.putih, fontSize: 15, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] },
  tombolIsi: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, borderRadius: 17, backgroundColor: MINT },
  teksIsi: { color: warna.navyGelap, fontSize: 16, fontWeight: '800' },
  subHero: { color: warna.teksTerang, fontSize: 12, lineHeight: 17, marginTop: 12 },

  bagian: { gap: 12 },
  judulBagian: { color: warna.teks, fontSize: 18, fontWeight: '800', letterSpacing: -0.3, paddingHorizontal: 2 },
  deretFilter: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 15, paddingRight: 8, borderRadius: radius.penuh, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garis },
  chipAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },
  hitungChip: { minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },
  hitungChipAktif: { backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  teksHitung: { color: warna.teksRedup, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
  teksHitungAktif: { color: MINT },

  kelompok: { gap: 8 },
  tanggal: { color: warna.teksRedup, fontSize: 13, fontWeight: '700', paddingHorizontal: 6 },
  daftar: { paddingVertical: 4, overflow: 'hidden' },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 70, paddingHorizontal: 14, paddingVertical: 11 },
  barisDitekan: { backgroundColor: warna.latarLembut },
  garisBaris: { position: 'absolute', top: 0, left: 68, right: 14, height: 1, backgroundColor: warna.garis },
  ikonBaris: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  judulBaris: { color: warna.teks, fontSize: 14, fontWeight: '700' },
  subBaris: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  kanan: { alignItems: 'flex-end', gap: 2 },
  jumlah: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sisa: { color: warna.teksSamar, fontSize: 11, fontVariant: ['tabular-nums'] },
  catatan: { color: warna.teksSamar, fontSize: 12, textAlign: 'center' },

  kosong: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  ikonKosong: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda, marginBottom: 12 },
  judulKosong: { color: warna.teks, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  teksKosong: { color: warna.teksRedup, fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19, maxWidth: 290 },

  form: { gap: 18 },
  isianAkhir: { marginBottom: 0 },

  kerangkaNilai: { width: 200, height: 42, marginTop: 8 },
  kerangkaIkon: { width: 42, height: 42, borderRadius: 14 },
  kerangkaJudul: { width: '60%', height: 14 },
  kerangkaSub: { width: '80%', height: 11, marginTop: 7 },
  kerangkaJumlah: { width: 74, height: 16 },
});
