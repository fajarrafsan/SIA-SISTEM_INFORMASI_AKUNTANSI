import { useCallback, useRef } from 'react';

import { api, ApiError } from './api';

/** Cukup unik untuk satu toko; bukan untuk keamanan. */
function kunciAcak(): string {
  const acak = () => Math.random().toString(36).slice(2, 12);
  return `${Date.now().toString(36)}-${acak()}${acak()}`;
}

/** Server sudah menjawab dengan jelas bahwa kirimannya ditolak, jadi pasti tidak tercatat. */
const pastiDitolak = (e: unknown) => e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 409;

/**
 * Menyimpan satu formulir tepat satu kali.
 *
 * Saat sinyal putus, aplikasi tidak tahu apakah catatannya sudah masuk. Kunci
 * yang sama dipakai terus sampai server menjawab berhasil, sehingga menekan
 * Simpan lagi tidak membuat catatan kedua, sekalipun isiannya sempat diubah.
 */
export function useSekaliKirim() {
  const kunci = useRef<string | null>(null);
  /** Pernah ada kiriman dengan kunci ini yang tidak terjawab. */
  const ragu = useRef(false);

  /** Kunci untuk catatan yang sedang diisi; dibuat bila belum ada. */
  const siapkanKunci = useCallback(() => (kunci.current ??= kunciAcak()), []);

  const kirim = useCallback(async <T,>(jalur: string, badan: unknown): Promise<T> => {
    try {
      const hasil = await api.post<T>(jalur, badan, siapkanKunci());
      kunci.current = null;
      ragu.current = false;
      return hasil;
    } catch (e) {
      if (!pastiDitolak(e)) ragu.current = true;
      else if (!ragu.current) kunci.current = null;
      if (e instanceof ApiError && e.status === 0) {
        throw new ApiError(0, 'Belum ada jawaban dari server. Cek koneksinya, lalu tekan simpan lagi. Kalau tadi ternyata sudah masuk, tidak akan tercatat dua kali.');
      }
      throw e;
    }
  }, [siapkanKunci]);

  /**
   * Dipanggil saat formulir yang sama dibuka lagi untuk catatan lain, atau
   * dengan {@code lama} saat melanjutkan catatan yang belum pasti terkirim.
   */
  const mulaiBaru = useCallback((lama: string | null = null) => {
    kunci.current = lama;
    ragu.current = lama !== null;
  }, []);

  /** Terisi selama ada kiriman yang hasilnya belum pasti. */
  const kunciBelumPasti = useCallback(() => kunci.current, []);

  return { kirim, mulaiBaru, siapkanKunci, kunciBelumPasti };
}
