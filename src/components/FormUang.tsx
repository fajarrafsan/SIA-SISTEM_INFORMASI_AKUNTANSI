import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableStateCallbackType,
} from 'react-native';

import { KalenderTanggal } from '@/components/KalenderTanggal';
import type { NamaIkon } from '@/components/ui';
import { geserHari, hariIniIso, hariSingkat, rapikanNominal, rupiahRingkas, tanggalPanjang, uraiNominal } from '@/lib/format';
import { radius, warna } from '@/lib/theme';
import { LABEL_SUMBER_DANA, type SumberDana } from '@/lib/types';

/** Bagian formulir pencatatan uang yang dipakai bersama oleh Saldo deposit dan Pengeluaran. */

const tekan = ({ pressed }: PressableStateCallbackType) => pressed && gaya.ditekan;
const tanpaGarisFokus = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

const SUMBER: { nilai: SumberDana; ikon: NamaIkon; keterangan: string }[] = [
  { nilai: 'KAS', ikon: 'cash-outline', keterangan: 'Uang di laci' },
  { nilai: 'UTANG', ikon: 'time-outline', keterangan: 'Dibayar nanti' },
  { nilai: 'MODAL', ikon: 'person-outline', keterangan: 'Dari pemilik' },
];

export function IsianNominal({ label, nilai, onUbah, cepat, galat, autoFocus }: {
  label: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  /** Nominal yang bisa dipilih sekali ketuk. */
  cepat: readonly number[];
  galat?: string;
  autoFocus?: boolean;
}) {
  const [fokus, setFokus] = useState(false);
  const nominal = uraiNominal(nilai);
  return (
    <View>
      <Text style={gaya.label}>{label}</Text>
      <View style={[gaya.bingkaiNominal, fokus && gaya.bingkaiFokus, galat && gaya.bingkaiGalat]}>
        <Text style={gaya.rp}>Rp</Text>
        <TextInput
          value={nilai}
          onChangeText={(t) => onUbah(rapikanNominal(t))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={warna.garisInput}
          accessibilityLabel={`${label} dalam rupiah`}
          accessibilityHint={galat}
          autoFocus={autoFocus}
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          style={[gaya.isianNominal, tanpaGarisFokus]}
        />
        {nilai.length > 0 && (
          <Pressable onPress={() => onUbah('')} accessibilityRole="button" accessibilityLabel="Hapus jumlah" hitSlop={8} style={tekan}>
            <Ionicons name="close-circle" size={22} color={warna.teksSamar} accessible={false} />
          </Pressable>
        )}
      </View>
      {galat ? <Text style={gaya.teksGalat}>{galat}</Text> : null}
      {cepat.length > 0 && (
        <ChipCepat
          pilihan={cepat.map((n) => ({ nilai: n, label: rupiahRingkas(n) }))}
          aktif={nominal}
          onPilih={(n) => onUbah(rapikanNominal(String(n)))}
        />
      )}
    </View>
  );
}

/**
 * Deret pilihan siap pakai yang dipilih dengan sekali ketuk. Dengan
 * {@code semuaTampil} pilihannya turun ke baris berikutnya, bukan digeser;
 * pakai itu bila salah satunya wajib dipilih.
 */
function DeretChip({ pilihan, semuaTampil }: { pilihan: { kunci: string | number; label: string; dipilih: boolean; onPress: () => void }[]; semuaTampil?: boolean }) {
  const chip = pilihan.map((p) => (
    <Pressable
      key={p.kunci}
      onPress={p.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: p.dipilih }}
      style={(s) => [gaya.chip, p.dipilih && gaya.chipAktif, tekan(s)]}
    >
      <Text style={[gaya.teksChip, p.dipilih && gaya.teksChipAktif]}>{p.label}</Text>
    </Pressable>
  ));
  if (semuaTampil) return <View style={[gaya.deretCepat, gaya.deretTurun]}>{chip}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={gaya.wadahCepat} contentContainerStyle={gaya.deretCepat}>
      {chip}
    </ScrollView>
  );
}

export function ChipCepat({ pilihan, aktif, onPilih }: {
  pilihan: readonly { nilai: number; label: string }[];
  aktif: number;
  onPilih: (nilai: number) => void;
}) {
  return <DeretChip pilihan={pilihan.map((p) => ({ kunci: p.nilai, label: p.label, dipilih: p.nilai === aktif, onPress: () => onPilih(p.nilai) }))} />;
}

/** Seperti {@link ChipCepat} untuk teks; mengetuk yang sedang dipilih mengosongkannya. */
export function ChipTeks({ pilihan, aktif, onPilih, semuaTampil }: { pilihan: readonly string[]; aktif: string; onPilih: (teks: string) => void; semuaTampil?: boolean }) {
  return <DeretChip semuaTampil={semuaTampil} pilihan={pilihan.map((p) => ({ kunci: p, label: p, dipilih: p === aktif, onPress: () => onPilih(p === aktif ? '' : p) }))} />;
}

/** Jumlah barang dengan tombol kurang dan tambah; angkanya juga bisa diketik. */
export function PengaturJumlah({ label, nilai, onUbah, galat }: {
  label: string;
  nilai: string;
  onUbah: (nilai: string) => void;
  galat?: string;
}) {
  const n = Number(nilai || 0);
  const atur = (baru: number) => onUbah(String(Math.max(0, Math.min(baru, 9_999_999))));
  return (
    <>
      <View style={[gaya.pengatur, galat && gaya.bingkaiGalat]}>
        <Pressable
          onPress={() => atur(n - 1)}
          disabled={n <= 0}
          accessibilityRole="button"
          accessibilityLabel={`Kurangi ${label.toLowerCase()}`}
          style={(s) => [gaya.tombolPengatur, n <= 0 && { opacity: 0.35 }, tekan(s)]}
        >
          <Ionicons name="remove" size={20} color={warna.utamaTua} accessible={false} />
        </Pressable>
        <TextInput
          value={nilai}
          onChangeText={(t) => onUbah(t.replace(/\D/g, '').slice(0, 7))}
          keyboardType="number-pad"
          accessibilityLabel={label}
          accessibilityHint={galat}
          placeholder="0"
          placeholderTextColor={warna.teksSamar}
          selectTextOnFocus
          style={[gaya.isianPengatur, tanpaGarisFokus]}
        />
        <Pressable
          onPress={() => atur(n + 1)}
          accessibilityRole="button"
          accessibilityLabel={`Tambah ${label.toLowerCase()}`}
          style={(s) => [gaya.tombolPengatur, tekan(s)]}
        >
          <Ionicons name="add" size={20} color={warna.utamaTua} accessible={false} />
        </Pressable>
      </View>
      {galat ? <Text style={gaya.teksGalat}>{galat}</Text> : null}
    </>
  );
}

export function PilihSumberDana({ nilai, onUbah, label = 'Dibayar dari' }: { nilai: SumberDana; onUbah: (nilai: SumberDana) => void; label?: string }) {
  return (
    <View>
      <Text style={gaya.label}>{label}</Text>
      <View style={gaya.deretSumber}>
        {SUMBER.map((s) => {
          const aktif = s.nilai === nilai;
          return (
            <Pressable
              key={s.nilai}
              onPress={() => onUbah(s.nilai)}
              accessibilityRole="button"
              accessibilityState={{ selected: aktif }}
              accessibilityLabel={`${LABEL_SUMBER_DANA[s.nilai]}, ${s.keterangan}`}
              style={(st) => [gaya.sumber, aktif && gaya.sumberAktif, tekan(st)]}
            >
              <Ionicons name={s.ikon} size={20} color={aktif ? warna.utamaTua : warna.teksRedup} accessible={false} />
              <Text style={[gaya.judulSumber, aktif && { color: warna.utamaTua }]} numberOfLines={2}>{LABEL_SUMBER_DANA[s.nilai]}</Text>
              <Text style={gaya.ketSumber} numberOfLines={1}>{s.keterangan}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function labelTanggal(iso: string): string {
  const hariIni = hariIniIso();
  if (iso === hariIni) return 'Hari ini · ' + tanggalPanjang(iso);
  if (iso === geserHari(hariIni, -1)) return 'Kemarin · ' + tanggalPanjang(iso);
  return hariSingkat(iso) + ', ' + tanggalPanjang(iso);
}

export function PilihTanggal({ nilai, onUbah, galat, bolehMendatang }: { nilai: string; onUbah: (iso: string) => void; galat?: string; bolehMendatang?: boolean }) {
  const [terbuka, setTerbuka] = useState(false);
  return (
    <View>
      <Text style={gaya.label}>Tanggal</Text>
      <Pressable
        onPress={() => setTerbuka(true)}
        accessibilityRole="button"
        accessibilityLabel={'Tanggal, ' + labelTanggal(nilai)}
        style={({ pressed }) => [gaya.tanggal, galat && gaya.bingkaiGalat, pressed && { backgroundColor: warna.utamaMuda }]}
      >
        <Ionicons name="calendar-outline" size={18} color={warna.utamaTua} accessible={false} />
        <Text style={gaya.teksTanggal} numberOfLines={1}>{labelTanggal(nilai)}</Text>
        <Ionicons name="chevron-down" size={15} color={warna.teksRedup} accessible={false} />
      </Pressable>
      {galat ? <Text style={gaya.teksGalat}>{galat}</Text> : null}
      {terbuka && (
        <KalenderTanggal
          nilai={nilai}
          bolehMendatang={bolehMendatang}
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

export function PitaGalat({ children }: { children: string }) {
  return (
    <View style={gaya.galat} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={18} color={warna.merahTua} accessible={false} />
      <Text style={gaya.isiGalat}>{children}</Text>
    </View>
  );
}

export function PitaSukses({ children }: { children: string }) {
  return (
    <View style={gaya.sukses} accessibilityRole="alert">
      <Ionicons name="checkmark-circle" size={20} color={warna.hijauTua} accessible={false} />
      <Text style={gaya.isiSukses}>{children}</Text>
    </View>
  );
}

export function TombolUtama({ judul, ikon, onPress, memuat, bahaya }: {
  judul: string;
  ikon?: NamaIkon;
  onPress: () => void;
  memuat: boolean;
  bahaya?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={memuat}
      accessibilityRole="button"
      accessibilityState={{ disabled: memuat, busy: memuat }}
      accessibilityLabel={judul}
      style={(s) => [gaya.tombol, bahaya && gaya.tombolBahaya, memuat && { opacity: 0.7 }, tekan(s)]}
    >
      {memuat ? (
        <ActivityIndicator color={warna.putih} />
      ) : (
        <>
          <Ionicons name={ikon ?? (bahaya ? 'close' : 'checkmark')} size={20} color={warna.putih} accessible={false} />
          <Text style={gaya.teksTombol} numberOfLines={1}>{judul}</Text>
        </>
      )}
    </Pressable>
  );
}

const gaya = StyleSheet.create({
  ditekan: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  label: { color: warna.teksSekunder, fontSize: 14, fontWeight: '600', marginBottom: 7 },
  teksGalat: { color: warna.merahTua, fontSize: 12, marginTop: 5 },

  bingkaiNominal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 66,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  bingkaiFokus: { borderColor: warna.utama, backgroundColor: warna.putih, boxShadow: `0 0 0 3px ${warna.utamaMuda}` },
  bingkaiGalat: { borderColor: warna.merah, backgroundColor: warna.merahMuda },
  rp: { color: warna.teksRedup, fontSize: 22, fontWeight: '700' },
  isianNominal: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 29, fontWeight: '800', paddingVertical: 10, fontVariant: ['tabular-nums'] },
  wadahCepat: { marginTop: 10 },
  deretCepat: { gap: 8 },
  deretTurun: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { height: 38, paddingHorizontal: 15, borderRadius: radius.penuh, justifyContent: 'center', backgroundColor: warna.putih, borderWidth: 1, borderColor: warna.garisInput },
  chipAktif: { backgroundColor: warna.navyGelap, borderColor: warna.navyGelap },
  teksChip: { color: warna.teksSekunder, fontSize: 13, fontWeight: '700' },
  teksChipAktif: { color: warna.putih },

  pengatur: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: 16,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
    paddingHorizontal: 6,
  },
  tombolPengatur: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: warna.utamaMuda },
  isianPengatur: { flex: 1, minWidth: 0, textAlign: 'center', color: warna.teks, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },

  deretSumber: { flexDirection: 'row', gap: 8 },
  sumber: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 11, borderRadius: 16, backgroundColor: warna.putih, borderWidth: 1.5, borderColor: warna.garis },
  sumberAktif: { borderColor: warna.utama, backgroundColor: warna.utamaMuda },
  judulSumber: { color: warna.teks, fontSize: 13, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  ketSumber: { color: warna.teksRedup, fontSize: 11 },

  tanggal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: warna.latarLembut,
    borderWidth: 1,
    borderColor: warna.garisInput,
  },
  teksTanggal: { flex: 1, minWidth: 0, color: warna.teks, fontSize: 15, fontWeight: '600' },

  galat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: warna.merahMuda, marginBottom: 10 },
  isiGalat: { flex: 1, minWidth: 0, color: warna.merahTua, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  sukses: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: warna.hijauMuda, borderWidth: 1, borderColor: '#a7f3d0' },
  isiSukses: { flex: 1, minWidth: 0, color: warna.hijauTua, fontSize: 13, fontWeight: '700', lineHeight: 19 },

  tombol: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: warna.hijauTua,
    boxShadow: '0 6px 14px rgba(4, 120, 87, 0.25)',
  },
  tombolBahaya: { backgroundColor: warna.merahTua, boxShadow: '0 6px 14px rgba(185, 28, 28, 0.25)' },
  teksTombol: { flexShrink: 1, color: warna.putih, fontSize: 16, fontWeight: '800' },
});
