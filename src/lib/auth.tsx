import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ambilServer, ambilToken, api, aturSaatSesiBerakhir, aturServer, aturToken, permintaan, tungguServerRender } from './api';
import { rapikanServer, serverBawaan, serverRender } from './config';
import { baca, KUNCI, simpan } from './storage';
import type { HasilMasuk, Pengguna } from './types';

type Status = 'memuat' | 'keluar' | 'masuk';

/** Login diperpanjang paling sering sekali sehari, saat aplikasi dibuka. */
const JEDA_PERPANJANG = 24 * 60 * 60 * 1000;
const SESI_BERAKHIR = 'Sesi Anda sudah berakhir. Silakan masuk kembali.';

function tokenUntukServer(tersimpan: string | null, server: string): string | null {
  if (!tersimpan) return null;
  // Versi sebelumnya menyimpan token saja. Pulihkan sesi lama di server bawaan.
  if (!tersimpan.startsWith('{')) return server === serverBawaan() ? tersimpan : null;
  try {
    const sesi = JSON.parse(tersimpan) as { server?: string; token?: string } | null;
    return sesi?.server === server && typeof sesi.token === 'string' ? sesi.token : null;
  } catch {
    return null;
  }
}

interface NilaiAuth {
  status: Status;
  pengguna: Pengguna | null;
  server: string;
  /** Pesan yang ditampilkan di layar masuk setelah sesi berakhir otomatis. */
  pesanKeluar: string | null;
  masuk: (username: string, password: string, signal: AbortSignal) => Promise<void>;
  keluar: (pesan?: string) => Promise<void>;
  /** Mengganti password sendiri; HP ini tetap masuk, perangkat lain keluar. */
  gantiPassword: (lama: string, baru: string) => Promise<void>;
  gantiServer: (alamat: string | null) => Promise<void>;
}

const KonteksAuth = createContext<NilaiAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('memuat');
  const [pengguna, setPengguna] = useState<Pengguna | null>(null);
  const [server, setServer] = useState(serverBawaan());
  const [pesanKeluar, setPesanKeluar] = useState<string | null>(null);
  const diperbarui = useRef(0);

  const keluar = useCallback(async (pesan?: string) => {
    aturToken(null);
    setPengguna(null);
    setPesanKeluar(pesan ?? null);
    setStatus('keluar');
    await Promise.all([
      simpan(KUNCI.token, null),
      simpan(KUNCI.kedaluwarsa, null),
      simpan(KUNCI.diperbarui, null),
      simpan(KUNCI.pengguna, null),
    ]);
  }, []);

  const pakaiSesi = useCallback(async (hasil: HasilMasuk) => {
    const sekarang = Date.now();
    const tokenTersimpan = JSON.stringify({ server: ambilServer(), token: hasil.token });
    aturToken(hasil.token);
    diperbarui.current = sekarang;
    setPengguna(hasil.pengguna);
    await Promise.all([
      simpan(KUNCI.token, tokenTersimpan),
      simpan(KUNCI.kedaluwarsa, String(sekarang + hasil.berlakuDetik * 1000)),
      simpan(KUNCI.diperbarui, String(sekarang)),
      simpan(KUNCI.pengguna, JSON.stringify(hasil.pengguna)),
    ]);
  }, []);

  /**
   * Menyegarkan data pengguna dan, bila loginnya sudah lebih dari sehari,
   * memperpanjangnya. Dengan begitu HP yang rutin dipakai tidak pernah
   * terlempar keluar di tengah transaksi. Gagal karena sinyal tidak masalah;
   * dicoba lagi saat aplikasi dibuka berikutnya.
   */
  const segarkanSesi = useCallback(async () => {
    const token = ambilToken();
    if (token === null) return;
    try {
      if (Date.now() - diperbarui.current >= JEDA_PERPANJANG) {
        const hasil = await api.post<HasilMasuk>('/auth/perpanjang');
        if (ambilToken() === token) await pakaiSesi(hasil);
        return;
      }
      const terbaru = await api.get<Pengguna>('/auth/saya');
      if (ambilToken() !== token) return;
      setPengguna(terbaru);
      await simpan(KUNCI.pengguna, JSON.stringify(terbaru));
    } catch {
      // Token yang ditolak server sudah memicu keluar otomatis.
    }
  }, [pakaiSesi]);

  // Memulihkan sesi tersimpan saat aplikasi dibuka.
  useEffect(() => {
    let batal = false;
    (async () => {
      const [serverTersimpan, tokenTersimpan, kedaluwarsa, terakhirDiperbarui, penggunaTersimpan] = await Promise.all([
        baca(KUNCI.server),
        baca(KUNCI.token),
        baca(KUNCI.kedaluwarsa),
        baca(KUNCI.diperbarui),
        baca(KUNCI.pengguna),
      ]);
      if (batal) return;
      diperbarui.current = Number(terakhirDiperbarui ?? 0);

      const alamat = serverTersimpan ? rapikanServer(serverTersimpan) : serverBawaan();
      const token = tokenUntukServer(tokenTersimpan, alamat);
      aturServer(alamat);
      setServer(alamat);

      const masihBerlaku = !kedaluwarsa || Number(kedaluwarsa) > Date.now();
      if (token && penggunaTersimpan && masihBerlaku) {
        aturToken(token);
        try {
          setPengguna(JSON.parse(penggunaTersimpan));
        } catch {
          setPengguna(null);
        }
        setStatus('masuk');
        segarkanSesi();
      } else {
        if (tokenTersimpan) await keluar(SESI_BERAKHIR);
        else setStatus('keluar');
      }
    })();
    return () => {
      batal = true;
    };
  }, [keluar, segarkanSesi]);

  // Aplikasi di HP kasir jarang ditutup; memeriksanya saat dibuka lagi cukup untuk menjaga loginnya.
  useEffect(() => {
    const langganan = AppState.addEventListener('change', (keadaan) => {
      if (keadaan === 'active' && Date.now() - diperbarui.current >= JEDA_PERPANJANG) segarkanSesi();
    });
    return () => langganan.remove();
  }, [segarkanSesi]);

  useEffect(() => {
    aturSaatSesiBerakhir(() => {
      keluar(SESI_BERAKHIR);
    });
    return () => aturSaatSesiBerakhir(null);
  }, [keluar]);

  const masuk = useCallback(async (username: string, password: string, signal: AbortSignal) => {
    const alamat = ambilServer();
    if (serverRender(alamat)) await tungguServerRender(alamat, signal);
    if (signal.aborted || alamat !== ambilServer()) return;

    const hasil = await permintaan<HasilMasuk>('/auth/login', {
      server: alamat,
      method: 'POST',
      body: { username: username.trim(), password },
      signal,
    });
    if (signal.aborted || alamat !== ambilServer()) return;
    await pakaiSesi(hasil);
    if (alamat !== ambilServer() || hasil.token !== ambilToken()) return;
    setPesanKeluar(null);
    setStatus('masuk');
  }, [pakaiSesi]);

  const gantiPassword = useCallback(async (passwordLama: string, passwordBaru: string) => {
    const alamat = ambilServer();
    const token = ambilToken();
    const hasil = await api.post<HasilMasuk>('/auth/password', { passwordLama, passwordBaru });
    if (alamat === ambilServer() && token === ambilToken()) await pakaiSesi(hasil);
  }, [pakaiSesi]);

  const gantiServer = useCallback(async (alamat: string | null) => {
    const baru = alamat ? rapikanServer(alamat) : serverBawaan();
    if (baru !== ambilServer()) {
      const sesiDihapus = keluar();
      aturServer(baru);
      setServer(baru);
      await sesiDihapus;
    }
    if (baru === ambilServer()) await simpan(KUNCI.server, alamat ? baru : null);
  }, [keluar]);

  const nilai = useMemo(
    () => ({ status, pengguna, server, pesanKeluar, masuk, keluar, gantiPassword, gantiServer }),
    [status, pengguna, server, pesanKeluar, masuk, keluar, gantiPassword, gantiServer],
  );

  return <KonteksAuth.Provider value={nilai}>{children}</KonteksAuth.Provider>;
}

export function useAuth(): NilaiAuth {
  const nilai = useContext(KonteksAuth);
  if (!nilai) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return nilai;
}
