import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { KenalanFitur } from '@/components/KenalanFitur';
import { TurSorot } from '@/components/TurSorot';
import { useAuth } from './auth';
import { baca, simpan } from './storage';

/** Bagian layar yang bisa disorot, cukup punya measureInWindow (View, Pressable, dan sejenisnya). */
export type Terukur = { measureInWindow(cb: (x: number, y: number, lebar: number, tinggi: number) => void): void };

type Tahap = 'tutup' | 'kenalan' | 'tur';

type NilaiPanduan = {
  /** Membuka panduan dari awal, misalnya dari menu Lainnya. */
  mulai: () => void;
  /** Ref untuk tombol yang ditunjuk tur; kuncinya dipakai daftar langkah di TurSorot. */
  daftarkan: (kunci: string) => (node: Terukur | null) => void;
};

const KonteksPanduan = createContext<NilaiPanduan | null>(null);

const kunciSimpan = (penggunaId: number) => `sia.panduan.${penggunaId}`;

/**
 * Panduan pertama kali: kenalan fitur bergambar, lalu tur yang menyorot
 * tombol aslinya. Muncul sekali untuk tiap akun di HP ini; setelah selesai
 * atau dilewati, hanya dibuka lagi dari menu Lainnya.
 */
export function PanduanProvider({ children }: { children: ReactNode }) {
  const { pengguna } = useAuth();
  const [tahap, setTahap] = useState<Tahap>('tutup');
  const titik = useRef(new Map<string, Terukur>());
  const pengikat = useRef(new Map<string, (node: Terukur | null) => void>());
  const penggunaId = pengguna?.id;

  useEffect(() => {
    if (penggunaId === undefined) return;
    let aktif = true;
    baca(kunciSimpan(penggunaId)).then((tanda) => {
      if (aktif && !tanda) setTahap('kenalan');
    });
    return () => {
      aktif = false;
    };
  }, [penggunaId]);

  const selesai = useCallback(() => {
    setTahap('tutup');
    if (penggunaId !== undefined) simpan(kunciSimpan(penggunaId), new Date().toISOString());
  }, [penggunaId]);

  const daftarkan = useCallback((kunci: string) => {
    let ikat = pengikat.current.get(kunci);
    if (!ikat) {
      ikat = (node) => {
        if (node) titik.current.set(kunci, node);
        else titik.current.delete(kunci);
      };
      pengikat.current.set(kunci, ikat);
    }
    return ikat;
  }, []);

  const nilai = useMemo<NilaiPanduan>(() => ({ mulai: () => setTahap('kenalan'), daftarkan }), [daftarkan]);

  return (
    <KonteksPanduan.Provider value={nilai}>
      <View style={gaya.isi}>
        {children}
        {tahap === 'tur' && pengguna && (
          <TurSorot manajer={pengguna.manajer} titik={titik.current} onSelesai={selesai} />
        )}
      </View>
      {tahap === 'kenalan' && pengguna && (
        <KenalanFitur
          nama={pengguna.username}
          manajer={pengguna.manajer}
          onTur={() => setTahap('tur')}
          onSelesai={selesai}
        />
      )}
    </KonteksPanduan.Provider>
  );
}

const TANPA_PANDUAN: NilaiPanduan = { mulai: () => undefined, daftarkan: () => () => undefined };

export function usePanduan(): NilaiPanduan {
  return useContext(KonteksPanduan) ?? TANPA_PANDUAN;
}

const gaya = StyleSheet.create({
  isi: { flex: 1 },
});
