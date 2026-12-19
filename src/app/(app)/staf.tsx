import { useEffect, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarisDaftar, gayaLayar, JudulSeksi, KartuDaftar, KartuKosong, KerangkaDaftar, PilKecil } from '@/components/Daftar';
import { PitaSukses, TombolUtama } from '@/components/FormUang';
import { HanyaManajer } from '@/components/HanyaManajer';
import { CatatanHero, DeretPil, KartuHero, PilHero } from '@/components/KartuHero';
import { TombolKedua } from '@/components/Kolom';
import { Lembar } from '@/components/Lembar';
import { LembarKonfirmasi } from '@/components/LembarKonfirmasi';
import { Galat, type NamaIkon } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { angka } from '@/lib/format';
import { warna, type Nada } from '@/lib/theme';
import type { Pesan, SandiStaf, Staf, StatusAkses } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Langkah = 'setujui' | 'tolak' | 'kelola' | 'password' | 'cabut' | 'beri-lagi';

const KELOMPOK: readonly { status: StatusAkses; judul: string; ikon: NamaIkon; skema: Nada; langkah: Langkah; petunjuk: string }[] = [
  { status: 'MENUNGGU', judul: 'Menunggu persetujuan', ikon: 'person-add-outline', skema: 'kuning', langkah: 'setujui', petunjuk: 'Setujui atau tolak' },
  { status: 'AKTIF', judul: 'Bisa masuk', ikon: 'person-outline', skema: 'hijau', langkah: 'kelola', petunjuk: 'Buat password baru atau cabut akses' },
  { status: 'DICABUT', judul: 'Akses dicabut', ikon: 'person-remove-outline', skema: 'netral', langkah: 'beri-lagi', petunjuk: 'Beri akses lagi' },
];

const WEWENANG = 'bisa mencatat penjualan, kasbon, stok, dan pengeluaran, serta melihat laporan toko. Harga produk, isi deposit, dan data akun tetap hanya bisa diubah manajer.';

/** Persetujuan akun staf. Pendaftar baru tidak bisa membuka apa pun sebelum disetujui di sini. */
export default function LayarStaf() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sisi = width >= 900 ? 24 : 16;
  const { pengguna } = useAuth();
  const manajer = !!pengguna?.manajer;
  const { data, galat, menyegarkan, segarkan } = useApi<Staf[]>(manajer ? '/staf' : null);
  const [pilihan, setPilihan] = useState<{ staf: Staf; langkah: Langkah } | null>(null);
  const [sandi, setSandi] = useState<SandiStaf | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  useEffect(() => {
    if (kabar === null) return;
    const timer = setTimeout(() => setKabar(null), 5000);
    return () => clearTimeout(timer);
  }, [kabar]);

  if (!manajer) return <HanyaManajer teks="Hanya manajer yang bisa mengatur siapa saja yang boleh masuk." />;

  const semua = data ?? [];
  const jumlah = (status: StatusAkses) => semua.filter((s) => s.status === status).length;

  const selesai = (pesan: string) => {
    setPilihan(null);
    setKabar(pesan);
    segarkan();
  };

  return (
    <>
      <ScrollView
        style={gayaLayar.layar}
        contentContainerStyle={[gayaLayar.isi, { paddingHorizontal: sisi, paddingBottom: 32 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={menyegarkan} onRefresh={segarkan} tintColor={warna.navy} colors={[warna.utama]} />}
      >
        {galat && !data ? (
          <Galat galat={galat} onUlang={segarkan} />
        ) : (
          <>
            <KartuHero ikon="people-outline" label="Staf" nilai={data ? `${angka(jumlah('AKTIF'))} staf bisa masuk` : null}>
              {data && (
                <>
                  {jumlah('MENUNGGU') > 0 && (
                    <DeretPil>
                      <PilHero ikon="time-outline" teks={`${angka(jumlah('MENUNGGU'))} menunggu persetujuan`} />
                    </DeretPil>
                  )}
                  <CatatanHero>Staf mendaftar sendiri dari halaman Masuk di HP-nya, lalu Anda setujui di sini.</CatatanHero>
                </>
              )}
            </KartuHero>

            {kabar && <PitaSukses>{kabar}</PitaSukses>}

            {!data ? (
              <KerangkaDaftar baris={3} />
            ) : semua.length === 0 ? (
              <KartuKosong ikon="people-outline" judul="Belum ada staf" teks="Nama staf muncul di sini setelah ia mendaftar." />
            ) : (
              KELOMPOK.filter((k) => jumlah(k.status) > 0).map((k) => (
                <Seksi key={k.status} judul={k.judul} jumlah={jumlah(k.status)}>
                  {semua.filter((s) => s.status === k.status).map((s, i) => (
                    <BarisDaftar
                      key={s.id}
                      garis={i > 0}
                      ikon={k.ikon}
                      skema={k.skema}
                      judul={s.username}
                      sub={s.email}
                      bawahNilai={s.emailTerverifikasi ? undefined : <PilKecil teks="Email belum dicek" skema="kuning" />}
                      panah
                      label={[s.username, s.email, s.statusLabel, s.emailTerverifikasi ? null : 'email belum diverifikasi'].filter(Boolean).join(', ')}
                      petunjuk={k.petunjuk}
                      onPress={() => setPilihan({ staf: s, langkah: k.langkah })}
                    />
                  ))}
                </Seksi>
              ))
            )}
          </>
        )}
      </ScrollView>

      {pilihan && (
        <LembarStaf
          key={pilihan.langkah}
          staf={pilihan.staf}
          langkah={pilihan.langkah}
          onLangkah={(langkah) => setPilihan({ staf: pilihan.staf, langkah })}
          onSelesai={selesai}
          onSandi={(hasil) => {
            setPilihan(null);
            setSandi(hasil);
          }}
          onTutup={() => setPilihan(null)}
        />
      )}
      {sandi && <LembarSandi sandi={sandi} onTutup={() => setSandi(null)} />}
    </>
  );
}

function Seksi({ judul, jumlah, children }: { judul: string; jumlah: number; children: ReactNode }) {
  return (
    <>
      <JudulSeksi kanan={`${angka(jumlah)} orang`} warnaKanan={warna.teksRedup}>{judul}</JudulSeksi>
      <KartuDaftar>{children}</KartuDaftar>
    </>
  );
}

/** Password sementara tampil satu kali; ketukan di luar lembar tidak menutupnya supaya tidak hilang sebelum dicatat. */
function LembarSandi({ sandi, onTutup }: { sandi: SandiStaf; onTutup: () => void }) {
  return (
    <Lembar
      judul="Password baru"
      sub={sandi.username}
      ikon="key-outline"
      skema="hijau"
      abaikanLatar
      onTutup={onTutup}
      kaki={<TombolUtama judul="Sudah saya catat" onPress={onTutup} memuat={false} />}
    >
      <View style={gaya.kotakSandi}>
        <Text selectable style={gaya.sandi} accessibilityLabel={'Password baru ' + sandi.password.split('').join(' ')}>{sandi.password}</Text>
      </View>
      <Text style={gaya.catatan}>
        Berikan password ini ke {sandi.username} dan minta ia menggantinya di menu Lainnya setelah masuk. Password ini tidak bisa ditampilkan lagi.
      </Text>
    </Lembar>
  );
}

function LembarStaf({ staf, langkah, onLangkah, onSelesai, onSandi, onTutup }: {
  staf: Staf;
  langkah: Langkah;
  onLangkah: (langkah: Langkah) => void;
  onSelesai: (pesan: string) => void;
  onSandi: (sandi: SandiStaf) => void;
  onTutup: () => void;
}) {
  const nama = staf.username;
  const umum = { sub: staf.email, onTutup };
  const setujui = async () => {
    await api.post<Staf>(`/staf/${staf.id}/setujui`);
    onSelesai(`${nama} sekarang bisa masuk.`);
  };

  if (langkah === 'kelola') {
    return (
      <Lembar judul={nama} {...umum} ikon="person-outline" skema="hijau">
        <View style={gaya.pilihan}>
          <TombolKedua judul="Buat password baru" ikon="key-outline" onPress={() => onLangkah('password')} />
          <TombolKedua judul="Cabut akses" ikon="person-remove-outline" onPress={() => onLangkah('cabut')} />
        </View>
      </Lembar>
    );
  }
  if (langkah === 'password') {
    return (
      <LembarKonfirmasi
        {...umum}
        judul={`Password baru untuk ${nama}?`}
        ikon="key-outline"
        skema="biru"
        penjelasan={`Dipakai kalau ${nama} lupa passwordnya. Password lamanya tidak berlaku lagi, dan ia langsung keluar dari semua perangkat.`}
        tombol="Buat password baru"
        onYa={async () => onSandi(await api.post<SandiStaf>(`/staf/${staf.id}/password`))}
      />
    );
  }
  if (langkah === 'setujui') {
    return (
      <LembarKonfirmasi
        {...umum}
        judul={`Setujui ${nama}?`}
        ikon="person-add-outline"
        skema="hijau"
        penjelasan={
          `Setujui hanya kalau Anda kenal orangnya. Setelah disetujui, ${nama} ${WEWENANG}` +
          (staf.emailTerverifikasi ? '' : ' Emailnya belum diverifikasi, jadi tautan di email itu juga harus dibuka dulu sebelum bisa masuk.')
        }
        tombol="Setujui"
        onYa={setujui}
      >
        <View style={{ marginTop: 16 }}>
          <TombolKedua judul="Tolak pendaftaran" ikon="close-circle-outline" onPress={() => onLangkah('tolak')} />
        </View>
      </LembarKonfirmasi>
    );
  }
  if (langkah === 'beri-lagi') {
    return (
      <LembarKonfirmasi
        {...umum}
        judul={`Beri ${nama} akses lagi?`}
        ikon="person-add-outline"
        skema="hijau"
        penjelasan={`Setelah ini ${nama} ${WEWENANG}`}
        tombol="Beri akses lagi"
        onYa={setujui}
      />
    );
  }
  if (langkah === 'tolak') {
    return (
      <LembarKonfirmasi
        {...umum}
        judul={`Tolak ${nama}?`}
        ikon="close-circle-outline"
        skema="merah"
        penjelasan="Akunnya dihapus. Kalau ternyata salah tolak, orangnya bisa mendaftar lagi."
        tombol="Tolak pendaftaran"
        bahaya
        onYa={async () => {
          await api.hapus<Pesan>(`/staf/${staf.id}`);
          onSelesai(`Pendaftaran ${nama} ditolak.`);
        }}
      />
    );
  }
  return (
    <LembarKonfirmasi
      {...umum}
      judul={`Cabut akses ${nama}?`}
      ikon="person-remove-outline"
      skema="merah"
      penjelasan={`${nama} langsung keluar dari semua perangkat dan tidak bisa masuk lagi. Semua catatan yang pernah dibuatnya tetap tersimpan.`}
      tombol="Cabut akses"
      bahaya
      onYa={async () => {
        await api.post<Staf>(`/staf/${staf.id}/cabut`);
        onSelesai(`Akses ${nama} sudah dicabut.`);
      }}
    />
  );
}

const gaya = StyleSheet.create({
  pilihan: { gap: 10, paddingBottom: 6 },
  kotakSandi: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 12, borderRadius: 18, backgroundColor: warna.hijauMuda },
  sandi: { color: warna.hijauTua, fontSize: 25, fontWeight: '800', letterSpacing: 1 },
  catatan: { color: warna.teksSekunder, fontSize: 14, lineHeight: 21, marginTop: 14 },
});
