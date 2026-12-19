import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api, ApiError } from './api';

type Kueri = Record<string, string | number | boolean | null | undefined>;

interface HasilApi<T> {
  data: T | null;
  galat: ApiError | null;
  /** Pemuatan pertama untuk alamat ini; tampilkan indikator layar penuh. */
  memuat: boolean;
  /** Tarik-untuk-menyegarkan sedang berjalan. */
  menyegarkan: boolean;
  segarkan: () => void;
}

/**
 * Mengambil data GET dan memuat ulang setiap kali layar kembali difokuskan,
 * sehingga daftar langsung mutakhir setelah pengguna menyimpan sesuatu di
 * layar lain lalu menekan tombol kembali.
 *
 * Respons yang datang terlambat untuk alamat lama (misalnya saat pengguna
 * cepat berganti periode) diabaikan.
 */
export function useApi<T>(jalur: string | null, query?: Kueri): HasilApi<T> {
  const [data, setData] = useState<T | null>(null);
  const [galat, setGalat] = useState<ApiError | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);

  const kunci = jalur === null ? null : jalur + JSON.stringify(query ?? {});
  const kunciTerakhir = useRef<string | null>(null);
  const nomorPermintaan = useRef(0);

  const muat = useCallback(
    async (mode: 'awal' | 'segar' | 'diam') => {
      if (jalur === null) return;
      const nomor = ++nomorPermintaan.current;
      if (mode === 'awal') {
        setMemuat(true);
        setData(null);
      }
      if (mode === 'segar') setMenyegarkan(true);
      try {
        const hasil = await api.get<T>(jalur, query);
        if (nomor !== nomorPermintaan.current) return;
        setData(hasil);
        setGalat(null);
      } catch (e) {
        if (nomor !== nomorPermintaan.current) return;
        setGalat(e instanceof ApiError ? e : new ApiError(0, String(e)));
      } finally {
        if (nomor === nomorPermintaan.current) {
          setMemuat(false);
          setMenyegarkan(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kunci],
  );

  useFocusEffect(
    useCallback(() => {
      const alamatBaru = kunciTerakhir.current !== kunci;
      kunciTerakhir.current = kunci;
      muat(alamatBaru ? 'awal' : 'diam');
    }, [kunci, muat]),
  );

  const segarkan = useCallback(() => {
    muat('segar');
  }, [muat]);

  return { data, galat, memuat: memuat && data === null, menyegarkan, segarkan };
}
