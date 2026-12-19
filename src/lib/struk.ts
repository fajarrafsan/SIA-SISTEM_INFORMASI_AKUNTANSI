import { angka, rupiah, tanggal as formatTanggal, jam } from './format';
import { baca, KUNCI, simpan } from './storage';
import type { Faktur, ItemFaktur, Pelanggan } from './types';

export const NAMA_TOKO_BAWAAN = 'Konter Pulsa';

/** Nama toko yang dicetak di kepala struk; disimpan di perangkat ini. */
export async function bacaNamaToko(): Promise<string> {
  return (await baca(KUNCI.namaToko))?.trim() || NAMA_TOKO_BAWAAN;
}

export async function simpanNamaToko(nama: string): Promise<void> {
  await simpan(KUNCI.namaToko, nama.trim() || null);
}

const GARIS = '--------------------------------';

/** Bagian faktur yang tercetak di struk. */
export type IsiStruk = Pick<Faktur, 'nomor' | 'tanggal' | 'dibuatPada' | 'total' | 'caraBayar' | 'nomorTujuan' | 'pelangganUmum' | 'dibatalkan'> & {
  items: Pick<ItemFaktur, 'namaProduk' | 'kuantitas' | 'hargaJual' | 'subtotal'>[];
  pelanggan: Pick<Pelanggan, 'nama'>;
};

/**
 * Struk teks sederhana yang rapi di WhatsApp. Tanda bintang membuat teks
 * tebal di WhatsApp; di aplikasi lain tetap terbaca biasa.
 */
export function buatStruk(f: IsiStruk, namaToko: string): string {
  const baris: string[] = [
    `*${namaToko}*`,
    `Struk ${f.nomor}`,
    `${formatTanggal(f.tanggal)}${jam(f.dibuatPada) ? ' ' + jam(f.dibuatPada) : ''}`,
    GARIS,
  ];
  for (const it of f.items) {
    baris.push(it.namaProduk);
    baris.push(`  ${angka(it.kuantitas)} x ${rupiah(it.hargaJual)} = ${rupiah(it.subtotal)}`);
  }
  baris.push(GARIS);
  baris.push(`*TOTAL ${rupiah(f.total)}*`);
  baris.push(`Bayar: ${f.caraBayar === 'TUNAI' ? 'Tunai' : 'Kasbon'}`);
  if (f.nomorTujuan) baris.push(`No. tujuan: ${f.nomorTujuan}`);
  if (!f.pelangganUmum) baris.push(`Pelanggan: ${f.pelanggan.nama}`);
  if (f.dibatalkan) baris.push('*DIBATALKAN*');
  baris.push(GARIS);
  baris.push('Terima kasih!');
  return baris.join('\n');
}

/**
 * Nomor WhatsApp berformat internasional (62…) dari teks bebas, atau null
 * bila bukan nomor HP Indonesia. Nomor token PLN dan ID game tidak lolos
 * karena tidak diawali 08/628.
 */
export function nomorWhatsApp(teks: string | null | undefined): string | null {
  if (!teks) return null;
  let angkaSaja = teks.replace(/[^0-9]/g, '');
  if (angkaSaja.startsWith('0')) angkaSaja = '62' + angkaSaja.slice(1);
  if (angkaSaja.startsWith('8')) angkaSaja = '62' + angkaSaja;
  if (!angkaSaja.startsWith('628')) return null;
  return angkaSaja.length >= 10 && angkaSaja.length <= 15 ? angkaSaja : null;
}

/** Tautan wa.me berisi struk; tanpa nomor, WhatsApp meminta pengguna memilih kontak. */
export function tautanWhatsApp(teks: string, nomor: string | null): string {
  return `https://wa.me/${nomor ?? ''}?text=${encodeURIComponent(teks)}`;
}

/** Pesan pengingat kasbon yang sopan untuk dikirim lewat WhatsApp. */
export function pesanTagihan(namaPelanggan: string, sisa: number, namaToko: string): string {
  return [
    `Halo ${namaPelanggan}, ini dari *${namaToko}*.`,
    `Sekadar mengingatkan, kasbon yang belum dibayar saat ini *${rupiah(sisa)}*.`,
    'Terima kasih.',
  ].join('\n');
}
