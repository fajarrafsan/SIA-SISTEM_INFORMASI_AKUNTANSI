import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gayaLayar, JudulSeksi, KerangkaDaftar, tekan } from '@/components/Daftar';
import { PilihTanggal, PitaGalat, TombolUtama } from '@/components/FormUang';
import { PilihModal } from '@/components/PilihModal';
import { Galat, Isian, type NamaIkon } from '@/components/ui';
import { ApiError, pesanGalat } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { hariIniIso, jumlahkan, rapikanNominal, rupiah, tanggalSah, uraiNominal } from '@/lib/format';
import { gayaAkun } from '@/lib/gayaAkun';
import { titipKabar } from '@/lib/kabar';
import { useSekaliKirim } from '@/lib/sekaliKirim';
import { nada, warna } from '@/lib/theme';
import type { Akun, JenisSaldo, Jurnal, TipeJurnal } from '@/lib/types';
import { useApi } from '@/lib/useApi';

interface BarisForm {
  kunci: number;
  accountId: number | null;
  jenisSaldo: JenisSaldo;
  nominal: string;
}

const JENIS: { nilai: TipeJurnal; label: string; keterangan: string; ikon: NamaIkon }[] = [
  { nilai: 'UMUM', label: 'Umum', keterangan: 'Catatan sehari-hari', ikon: 'document-text-outline' },
  { nilai: 'PENYESUAIAN', label: 'Penyesuaian', keterangan: 'Koreksi akhir bulan', ikon: 'options-outline' },
];

const SISI: { nilai: JenisSaldo; label: string; petunjuk: string }[] = [
  { nilai: 'DEBIT', label: 'Debit', petunjuk: 'Harta atau beban yang bertambah, juga utang yang berkurang.' },
  { nilai: 'KREDIT', label: 'Kredit', petunjuk: 'Harta yang berkurang, atau utang, modal, dan pendapatan yang bertambah.' },
];

const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

let nomorBaris = 0;
const barisKosong = (jenisSaldo: JenisSaldo): BarisForm => ({ kunci: ++nomorBaris, accountId: null, jenisSaldo, nominal: '' });
const terisi = (b: BarisForm) => b.accountId !== null || uraiNominal(b.nominal) > 0;

export default function CatatJurnal() {
  const insets = useSafeAreaInsets();
  const { pengguna } = useAuth();
  const { data: daftarAkun, galat: galatAkun, segarkan } = useApi<Akun[]>('/akun', { aktif: true });

  const [tipe, setTipe] = useState<TipeJurnal>('UMUM');
  const [tgl, setTgl] = useState(hariIniIso());
  const [keterangan, setKeterangan] = useState('');
  const [baris, setBaris] = useState<BarisForm[]>(() => [barisKosong('DEBIT'), barisKosong('KREDIT')]);
  const [pilihUntuk, setPilihUntuk] = useState<number | null>(null);
  const [menyimpan, setMenyimpan] = useState<'draf' | 'posting' | null>(null);
  const { kirim } = useSekaliKirim();
  const [galat, setGalat] = useState<string | null>(null);
  const [kolom, setKolom] = useState<Record<string, string>>({});

  const petaAkun = useMemo(() => new Map((daftarAkun ?? []).map((a) => [a.id, a])), [daftarAkun]);
  const butirAkun = useMemo(
    () =>
      (daftarAkun ?? []).map((a) => ({
        id: a.id,
        judul: a.namaReff,
        subjudul: `Akun ${a.noReff} · ${a.tipeAkunLabel}${a.kontra ? ' · kontra' : ''}`,
        ...gayaAkun(a.noReff),
      })),
    [daftarAkun],
  );

  if (galatAkun && !daftarAkun) return <Galat galat={galatAkun} onUlang={segarkan} />;

  const totalSisi = (sisi: JenisSaldo) => jumlahkan(baris.filter((b) => b.jenisSaldo === sisi).map((b) => uraiNominal(b.nominal)));
  const total: Record<JenisSaldo, number> = { DEBIT: totalSisi('DEBIT'), KREDIT: totalSisi('KREDIT') };
  const selisih = jumlahkan([total.DEBIT, -total.KREDIT]);
  const seimbang = total.DEBIT > 0 && selisih === 0;
  const manajer = !!pengguna?.manajer;

  /** Galat tidak berlaku lagi begitu isiannya diperbaiki. */
  const hapusGalat = (nama: string) => {
    setGalat(null);
    setKolom(({ [nama]: _, ...sisa }) => sisa);
  };

  const ubahBaris = (kunci: number, ubahan: Partial<BarisForm>) =>
    setBaris((lama) => lama.map((b) => (b.kunci === kunci ? { ...b, ...ubahan } : b)));

  const periksa = (): { kurang: Record<string, string>; pesan: string | null } => {
    const kurang: Record<string, string> = {};
    if (!tanggalSah(tgl)) kurang.tanggal = 'Tanggal tidak valid.';
    if (!keterangan.trim()) kurang.keterangan = 'Tulis dulu keterangannya.';
    for (const { nilai } of SISI) {
      const diSisi = baris.filter((b) => b.jenisSaldo === nilai);
      // Baris yang benar-benar kosong dilewati, asalkan sisi itu masih punya baris lain yang terisi.
      const diperiksa = diSisi.some(terisi) ? diSisi.filter(terisi) : diSisi.slice(0, 1);
      for (const b of diperiksa) {
        if (b.accountId === null) kurang[`akun-${b.kunci}`] = 'Pilih dulu akunnya.';
        if (uraiNominal(b.nominal) <= 0) kurang[`nominal-${b.kunci}`] = 'Isi dulu nominalnya.';
      }
    }
    const pertama = Object.values(kurang)[0];
    if (pertama) return { kurang, pesan: pertama };
    return { kurang, pesan: seimbang ? null : `Debit dan kredit belum sama, selisihnya ${rupiah(Math.abs(selisih))}.` };
  };

  const simpan = async (posting: boolean) => {
    if (menyimpan) return;
    const { kurang, pesan } = periksa();
    setKolom(kurang);
    setGalat(pesan);
    if (pesan) return;

    setMenyimpan(posting ? 'posting' : 'draf');
    try {
      const hasil = await kirim<Jurnal>('/jurnal', {
        tanggal: tgl,
        keterangan: keterangan.trim(),
        tipe,
        posting,
        baris: baris.filter(terisi).map((b) => ({ accountId: b.accountId, jenisSaldo: b.jenisSaldo, nominal: uraiNominal(b.nominal) })),
      });
      titipKabar(
        hasil.status === 'POSTED'
          ? `${hasil.noBukti} tersimpan dan sudah masuk ke laporan.`
          : `${hasil.noBukti} tersimpan sebagai draf.${manajer ? '' : ' Tinggal menunggu diposting manajer.'}`,
      );
      router.replace(`/jurnal/${hasil.id}`);
    } catch (e) {
      if (e instanceof ApiError) setKolom(e.kolom);
      setGalat(pesanGalat(e));
      setMenyimpan(null);
    }
  };

  const sisiPilihan = baris.find((b) => b.kunci === pilihUntuk)?.jenisSaldo;

  return (
    <KeyboardAvoidingView style={gayaLayar.layar} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
      <ScrollView style={gayaLayar.layar} contentContainerStyle={gaya.isi} keyboardShouldPersistTaps="handled">
        <View style={[gaya.kartu, gaya.rincian]}>
          <Isian
            label="Untuk apa?"
            value={keterangan}
            onChangeText={(t) => { setKeterangan(t); hapusGalat('keterangan'); }}
            placeholder="Contoh: beli etalase baru"
            maxLength={200}
            galat={kolom.keterangan}
            style={gaya.isianAkhir}
          />
          <View>
            <Text style={gaya.label}>Jenis jurnal</Text>
            <View style={gaya.deretJenis}>
              {JENIS.map((s) => {
                const aktif = s.nilai === tipe;
                return (
                  <Pressable
                    key={s.nilai}
                    onPress={() => setTipe(s.nilai)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: aktif }}
                    accessibilityLabel={`${s.label}, ${s.keterangan}`}
                    style={(st) => [gaya.jenis, aktif && gaya.jenisAktif, tekan(st)]}
                  >
                    <Ionicons name={s.ikon} size={20} color={aktif ? warna.utamaTua : warna.teksRedup} accessible={false} />
                    <Text style={[gaya.judulJenis, aktif && { color: warna.utamaTua }]} numberOfLines={1}>{s.label}</Text>
                    <Text style={gaya.ketJenis} numberOfLines={1}>{s.keterangan}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <PilihTanggal nilai={tgl} onUbah={(iso) => { setTgl(iso); hapusGalat('tanggal'); }} galat={kolom.tanggal} bolehMendatang />
        </View>

        {!daftarAkun ? (
          <KerangkaDaftar baris={2} />
        ) : (
          SISI.map((s) => {
            const diSisi = baris.filter((b) => b.jenisSaldo === s.nilai);
            const kurangSisi = s.nilai === 'DEBIT' ? -selisih : selisih;
            return (
              <View key={s.nilai} style={gaya.bagianSisi}>
                <View>
                  <JudulSeksi kanan={rupiah(total[s.nilai])}>{s.label}</JudulSeksi>
                  <Text style={gaya.petunjuk}>{s.petunjuk}</Text>
                </View>
                <View style={[gaya.kartu, gaya.kartuBaris]}>
                  {diSisi.map((b, i) => (
                    <BarisIsian
                      key={b.kunci}
                      b={b}
                      garis={i > 0}
                      label={`${s.label} ${i + 1}`}
                      akun={b.accountId === null ? null : petaAkun.get(b.accountId) ?? null}
                      saran={kurangSisi > 0 && !b.nominal ? kurangSisi : null}
                      galatAkun={kolom[`akun-${b.kunci}`]}
                      galatNominal={kolom[`nominal-${b.kunci}`]}
                      onPilihAkun={() => setPilihUntuk(b.kunci)}
                      onNominal={(nominal) => { ubahBaris(b.kunci, { nominal }); hapusGalat(`nominal-${b.kunci}`); }}
                      onHapus={diSisi.length > 1 ? () => { setBaris((lama) => lama.filter((x) => x.kunci !== b.kunci)); setGalat(null); } : undefined}
                    />
                  ))}
                  <Pressable
                    onPress={() => setBaris((lama) => [...lama, barisKosong(s.nilai)])}
                    accessibilityRole="button"
                    style={({ pressed }) => [gaya.tambah, pressed && { backgroundColor: warna.latarLembut }]}
                  >
                    <Ionicons name="add-circle-outline" size={19} color={warna.utamaTua} accessible={false} />
                    <Text style={gaya.teksTambah}>Tambah akun {s.label.toLowerCase()}</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={[gayaLayar.kaki, { paddingBottom: 12 + insets.bottom }]}>
        <View style={gaya.isiKaki}>
          {galat && <PitaGalat>{galat}</PitaGalat>}
          {(total.DEBIT > 0 || total.KREDIT > 0) && !galat && (
            <View style={[gaya.neraca, { backgroundColor: seimbang ? warna.hijauMuda : nada.kuning.latar }]} accessibilityLiveRegion="polite">
              <Ionicons name={seimbang ? 'checkmark-circle' : 'scale-outline'} size={18} color={seimbang ? warna.hijauTua : nada.kuning.teks} accessible={false} />
              <Text style={[gaya.teksNeraca, { color: seimbang ? warna.hijauTua : nada.kuning.teks }]}>
                {seimbang
                  ? `Seimbang, ${rupiah(total.DEBIT)}`
                  : `${selisih > 0 ? 'Kredit' : 'Debit'} kurang ${rupiah(Math.abs(selisih))}`}
              </Text>
            </View>
          )}
          {manajer ? (
            <View style={gaya.deretAksi}>
              <Pressable
                onPress={() => simpan(false)}
                disabled={!!menyimpan}
                accessibilityRole="button"
                accessibilityLabel="Simpan sebagai draf"
                accessibilityState={{ disabled: !!menyimpan, busy: menyimpan === 'draf' }}
                style={(s) => [gaya.tombolDraf, tekan(s)]}
              >
                {menyimpan === 'draf' ? <ActivityIndicator color={warna.teksSekunder} /> : <Text style={gaya.teksDraf}>Draf</Text>}
              </Pressable>
              <View style={gaya.penuh}>
                <TombolUtama judul="Simpan & posting" onPress={() => simpan(true)} memuat={menyimpan === 'posting'} />
              </View>
            </View>
          ) : (
            <>
              <TombolUtama judul="Simpan draf" onPress={() => simpan(false)} memuat={menyimpan === 'draf'} />
              <Text style={gaya.catatan}>Draf masuk ke laporan setelah diposting manajer.</Text>
            </>
          )}
        </View>
      </View>

      <PilihModal
        terlihat={pilihUntuk !== null}
        judul={sisiPilihan === 'KREDIT' ? 'Akun kredit' : 'Akun debit'}
        butir={butirAkun}
        teksKosong={daftarAkun?.length ? 'Akun tidak ditemukan.' : 'Belum ada akun aktif. Tambahkan di menu Data akun.'}
        onTutup={() => setPilihUntuk(null)}
        onPilih={(accountId) => {
          if (pilihUntuk !== null) {
            ubahBaris(pilihUntuk, { accountId });
            hapusGalat(`akun-${pilihUntuk}`);
          }
          setPilihUntuk(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

function BarisIsian({ b, garis, label, akun, saran, galatAkun, galatNominal, onPilihAkun, onNominal, onHapus }: {
  b: BarisForm;
  garis: boolean;
  label: string;
  akun: Akun | null;
  /** Nominal yang membuat debit dan kredit sama. */
  saran: number | null;
  galatAkun?: string;
  galatNominal?: string;
  onPilihAkun: () => void;
  onNominal: (nominal: string) => void;
  onHapus?: () => void;
}) {
  const [fokus, setFokus] = useState(false);
  const { ikon, skema } = akun ? gayaAkun(akun.noReff) : { ikon: 'add' as NamaIkon, skema: 'netral' as const };
  return (
    <View style={[gaya.baris, garis && gaya.garisAtas]}>
      <View style={gaya.kepalaBaris}>
        <Pressable
          onPress={onPilihAkun}
          accessibilityRole="button"
          accessibilityLabel={akun ? `${label}, akun ${akun.namaReff}` : `${label}, pilih akun`}
          accessibilityHint={galatAkun}
          style={(s) => [gaya.pilihAkun, tekan(s)]}
        >
          <View style={[gaya.ikonAkun, { backgroundColor: nada[skema].latar }, galatAkun && gaya.ikonGalat]}>
            <Ionicons name={ikon} size={20} color={galatAkun ? warna.merahTua : nada[skema].teks} accessible={false} />
          </View>
          <View style={gaya.penuh}>
            <Text style={[gaya.namaAkun, !akun && { color: galatAkun ? warna.merahTua : warna.teksRedup }]} numberOfLines={1}>
              {akun ? akun.namaReff : 'Pilih akun'}
            </Text>
            <Text style={[gaya.subAkun, galatAkun && { color: warna.merahTua }]} numberOfLines={1}>
              {galatAkun ?? (akun ? `Akun ${akun.noReff} · ${akun.tipeAkunLabel}` : 'Ketuk untuk memilih')}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={16} color={warna.teksRedup} accessible={false} />
        </Pressable>
        {onHapus && (
          <Pressable onPress={onHapus} accessibilityRole="button" accessibilityLabel={`Hapus baris ${label}`} hitSlop={6} style={(s) => [gaya.hapus, tekan(s)]}>
            <Ionicons name="close" size={18} color={warna.teksRedup} accessible={false} />
          </Pressable>
        )}
      </View>
      <View style={[gaya.bingkaiNominal, fokus && gaya.bingkaiFokus, !!galatNominal && gaya.bingkaiGalat]}>
        <Text style={gaya.rp}>Rp</Text>
        <TextInput
          value={b.nominal}
          onChangeText={(t) => onNominal(rapikanNominal(t))}
          placeholder="0"
          placeholderTextColor={warna.teksSamar}
          keyboardType="decimal-pad"
          accessibilityLabel={`Nominal ${label} dalam rupiah`}
          accessibilityHint={galatNominal}
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          style={[gaya.isianNominal, tanpaGarisFokus]}
        />
        {saran !== null && (
          <Pressable
            onPress={() => onNominal(rapikanNominal(String(saran).replace('.', ',')))}
            accessibilityRole="button"
            accessibilityLabel={`Isi ${rupiah(saran)}`}
            hitSlop={6}
            style={(s) => [gaya.saran, tekan(s)]}
          >
            <Text style={gaya.teksSaran} numberOfLines={1}>Isi {rupiah(saran)}</Text>
          </Pressable>
        )}
      </View>
      {galatNominal ? <Text style={gaya.teksGalat}>{galatNominal}</Text> : null}
    </View>
  );
}

const gaya = StyleSheet.create({
  isi: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 18 },
  kartu: { backgroundColor: warna.putih, borderRadius: 22, borderWidth: 1, borderColor: warna.garis, boxShadow: '0 6px 18px rgba(16, 24, 49, 0.06)' },
  rincian: { padding: 16, gap: 18 },
  label: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  isianAkhir: { marginBottom: 0 },
  penuh: { flex: 1, minWidth: 0 },

  deretJenis: { flexDirection: 'row', gap: 8 },
  jenis: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 11, borderRadius: 16, backgroundColor: warna.putih, borderWidth: 1.5, borderColor: warna.garis },
  jenisAktif: { borderColor: warna.utama, backgroundColor: warna.utamaMuda },
  judulJenis: { color: warna.teks, fontSize: 13, fontWeight: '700', marginTop: 4 },
  ketJenis: { color: warna.teksRedup, fontSize: 11 },

  bagianSisi: { gap: 10 },
  petunjuk: { color: warna.teksRedup, fontSize: 12, lineHeight: 17, marginTop: 2, paddingHorizontal: 2 },
  kartuBaris: { overflow: 'hidden' },
  baris: { padding: 14, gap: 10 },
  garisAtas: { borderTopWidth: 1, borderTopColor: warna.garis },
  kepalaBaris: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pilihAkun: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ikonAkun: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ikonGalat: { backgroundColor: warna.merahMuda },
  namaAkun: { color: warna.teks, fontSize: 15, fontWeight: '700' },
  subAkun: { color: warna.teksRedup, fontSize: 12, marginTop: 2 },
  hapus: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.latar },

  bingkaiNominal: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, paddingLeft: 14, paddingRight: 8, borderRadius: 16, backgroundColor: warna.latarLembut, borderWidth: 1, borderColor: warna.garisInput },
  bingkaiFokus: { borderColor: warna.utama, backgroundColor: warna.putih, boxShadow: `0 0 0 3px ${warna.utamaMuda}` },
  bingkaiGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  rp: { color: warna.teksRedup, fontSize: 16, fontWeight: '700' },
  isianNominal: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 20, fontWeight: '800', paddingVertical: 8, fontVariant: ['tabular-nums'] },
  saran: { flexShrink: 0, height: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, backgroundColor: warna.utamaMuda },
  teksSaran: { color: warna.utamaTua, fontSize: 13, fontWeight: '800' },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: -4 },

  tambah: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: warna.garis },
  teksTambah: { color: warna.utamaTua, fontSize: 14, fontWeight: '700' },

  isiKaki: { width: '100%', maxWidth: 608, alignSelf: 'center' },
  neraca: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, marginBottom: 10 },
  teksNeraca: { flex: 1, minWidth: 0, fontSize: 13, fontWeight: '700' },
  deretAksi: { flexDirection: 'row', gap: 10 },
  tombolDraf: { minWidth: 70, height: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 18, backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garisInput },
  teksDraf: { color: warna.teksSekunder, fontSize: 15, fontWeight: '800' },
  catatan: { color: warna.teksRedup, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
