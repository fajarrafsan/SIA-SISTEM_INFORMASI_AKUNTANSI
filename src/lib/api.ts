import { serverBawaan } from './config';

/** Galat dari API, membawa kode status HTTP dan pesan per kolom form. */
export class ApiError extends Error {
  readonly status: number;
  readonly kolom: Record<string, string>;

  constructor(status: number, pesan: string, kolom: Record<string, string> = {}) {
    super(pesan);
    this.name = 'ApiError';
    this.status = status;
    this.kolom = kolom;
  }
}

type Kueri = Record<string, string | number | boolean | null | undefined>;

interface Opsi {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Kueri;
  /** Pakai alamat server lain, misalnya saat menguji koneksi di layar pengaturan. */
  server?: string;
  batasWaktuMs?: number;
  signal?: AbortSignal;
  /** Kunci acak untuk satu kali simpan; kiriman ulang dengan kunci sama tidak dicatat dua kali. */
  kunci?: string;
}

let alamatServer = serverBawaan();
let token: string | null = null;
let saatSesiBerakhir: (() => void) | null = null;

export function aturServer(alamat: string) {
  alamatServer = alamat;
}

export function ambilServer(): string {
  return alamatServer;
}

export function aturToken(nilai: string | null) {
  token = nilai;
}

export function ambilToken(): string | null {
  return token;
}

/** Dipanggil sekali oleh AuthProvider: keluar otomatis bila token ditolak server. */
export function aturSaatSesiBerakhir(fungsi: (() => void) | null) {
  saatSesiBerakhir = fungsi;
}

function susunKueri(query?: Kueri): string {
  if (!query) return '';
  const bagian = Object.entries(query)
    .filter(([, nilai]) => nilai !== undefined && nilai !== null && nilai !== '')
    .map(([kunci, nilai]) => `${encodeURIComponent(kunci)}=${encodeURIComponent(String(nilai))}`);
  return bagian.length ? `?${bagian.join('&')}` : '';
}

export async function permintaan<T>(jalur: string, opsi: Opsi = {}): Promise<T> {
  const server = opsi.server ?? alamatServer;
  const url = `${server}/api${jalur}${susunKueri(opsi.query)}`;
  const header: Record<string, string> = { Accept: 'application/json' };
  if (opsi.body !== undefined) header['Content-Type'] = 'application/json';
  if (opsi.kunci) header['Idempotency-Key'] = opsi.kunci;
  // Token hanya untuk server yang dipakai; alamat lain yang sedang diuji tidak boleh menerimanya.
  const tokenDipakai = server === alamatServer ? token : null;
  if (tokenDipakai !== null) header.Authorization = `Bearer ${tokenDipakai}`;

  const signal = opsi.signal;
  if (signal?.aborted) throw new ApiError(0, 'Permintaan dibatalkan.');
  const pengendali = new AbortController();
  const batalkan = () => pengendali.abort();
  signal?.addEventListener('abort', batalkan);
  const penghitung = setTimeout(batalkan, opsi.batasWaktuMs ?? 20000);

  let respons: Response;
  let data: any;
  try {
    respons = await fetch(url, {
      method: opsi.method ?? 'GET',
      headers: header,
      body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
      signal: pengendali.signal,
    });
    const jenis = respons.headers.get('content-type') ?? '';
    data = jenis.includes('application/json') ? await respons.json().catch(() => null) : null;
    if (pengendali.signal.aborted) throw new ApiError(0, 'Permintaan dibatalkan.');
  } catch (e) {
    if (signal?.aborted) throw new ApiError(0, 'Permintaan dibatalkan.');
    const habisWaktu = pengendali.signal.aborted || (e instanceof Error && e.name === 'AbortError');
    throw new ApiError(
      0,
      habisWaktu
        ? 'Server terlalu lama merespons. Periksa koneksi lalu coba lagi.'
        : `Tidak dapat terhubung ke server ${server}. Pastikan backend berjalan dan alamat server benar.`,
    );
  } finally {
    clearTimeout(penghitung);
    signal?.removeEventListener('abort', batalkan);
  }

  if (!respons.ok) {
    // Permintaan yang masih membawa token lama, misalnya tepat saat passwordnya diganti, bukan tanda sesi berakhir.
    if (respons.status === 401 && tokenDipakai !== null && tokenDipakai === token && !jalur.startsWith('/auth/login')) {
      saatSesiBerakhir?.();
    }
    throw new ApiError(
      respons.status,
      data?.pesan ?? `Permintaan gagal (kode ${respons.status}).`,
      data?.kolom ?? {},
    );
  }
  return data as T;
}

/** Render bisa perlu beberapa menit untuk aktif kembali setelah lama menganggur. */
export async function tungguServerRender(server: string, signal: AbortSignal): Promise<void> {
  const tenggat = Date.now() + 210_000;
  while (!signal.aborted) {
    const sisa = tenggat - Date.now();
    if (sisa <= 0) break;

    try {
      // Hanya cek status yang diulang. Kredensial dikirim setelah API siap.
      const status = await permintaan<{ aplikasi?: string } | null>('/status', {
        server,
        batasWaktuMs: Math.min(sisa, 15_000),
        signal,
      });
      // 'SIA-Net' adalah penanda server (nama lama aplikasi), bukan nama yang dilihat pengguna.
      if (status?.aplikasi === 'SIA-Net') return;
      if (status) throw new ApiError(404, 'Layanan Buku Konter tidak ditemukan di alamat ini.');
      // Render dapat mengirim halaman pemuatan sebelum API mengirim JSON.
    } catch (e) {
      if (signal.aborted || !(e instanceof ApiError) || ![0, 502, 503, 504].includes(e.status)) throw e;
    }

    await new Promise<void>((selesai) => setTimeout(selesai, Math.min(3_000, Math.max(0, tenggat - Date.now()))));
  }

  if (signal.aborted) throw new ApiError(0, 'Permintaan dibatalkan.');
  throw new ApiError(0, 'Server belum merespons. Periksa koneksi internet atau cek server di browser, lalu coba lagi.');
}

export const api = {
  get: <T>(jalur: string, query?: Kueri) => permintaan<T>(jalur, { query }),
  post: <T>(jalur: string, body?: unknown, kunci?: string) =>
    permintaan<T>(jalur, { method: 'POST', body: body ?? {}, kunci }),
  put: <T>(jalur: string, body: unknown) => permintaan<T>(jalur, { method: 'PUT', body }),
  hapus: <T>(jalur: string) => permintaan<T>(jalur, { method: 'DELETE' }),
};

/** Pesan galat yang ramah untuk ditampilkan, apa pun jenis galatnya. */
export function pesanGalat(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Terjadi kesalahan yang tidak diketahui.';
}
