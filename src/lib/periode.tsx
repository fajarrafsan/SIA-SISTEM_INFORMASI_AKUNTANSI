import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

export interface PilihanPeriode {
  tahun: number;
  bulan: number;
}

interface NilaiPeriode {
  /** null berarti mengikuti bawaan server: periode terbaru yang sudah punya jurnal. */
  pilihan: PilihanPeriode | null;
  atur: (pilihan: PilihanPeriode | null) => void;
}

const KonteksPeriode = createContext<NilaiPeriode | null>(null);

/**
 * Periode yang sedang dilihat, dibagi ke semua layar. Memilih Agustus di
 * Beranda membuat Jurnal, Laporan, Buku Besar, dan Neraca Saldo ikut
 * menampilkan Agustus — sama seperti berpindah halaman di aplikasi web.
 */
export function PeriodeProvider({ children }: { children: ReactNode }) {
  const [pilihan, atur] = useState<PilihanPeriode | null>(null);
  const nilai = useMemo(() => ({ pilihan, atur }), [pilihan]);
  return <KonteksPeriode.Provider value={nilai}>{children}</KonteksPeriode.Provider>;
}

export function usePeriodeAktif(): NilaiPeriode & { kueri: { tahun?: number; bulan?: number } } {
  const nilai = useContext(KonteksPeriode);
  if (!nilai) throw new Error('usePeriodeAktif harus dipakai di dalam PeriodeProvider');
  return { ...nilai, kueri: nilai.pilihan ?? {} };
}

export function geserBulan(tahun: number, bulan: number, selisih: number): PilihanPeriode {
  const indeks = tahun * 12 + (bulan - 1) + selisih;
  return { tahun: Math.floor(indeks / 12), bulan: (indeks % 12) + 1 };
}
