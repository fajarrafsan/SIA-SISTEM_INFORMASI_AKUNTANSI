export interface NomorDikenali {
  /** Nama yang ditampilkan, misalnya "Telkomsel" atau "Token PLN". */
  nama: string;
  /** Kata yang dicocokkan dengan nama kategori produk. */
  alias: string[];
  pln: boolean;
}

const OPERATOR: { nama: string; alias: string[]; prefiks: string[] }[] = [
  { nama: 'Telkomsel', alias: ['telkomsel', 'tsel', 'simpati', 'byu', 'by.u'], prefiks: ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'] },
  { nama: 'Indosat', alias: ['indosat', 'isat', 'im3', 'ooredoo'], prefiks: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'] },
  { nama: 'XL', alias: ['xl'], prefiks: ['0817', '0818', '0819', '0859', '0877', '0878', '0879'] },
  { nama: 'Axis', alias: ['axis'], prefiks: ['0831', '0832', '0833', '0838'] },
  { nama: 'Tri', alias: ['tri', 'three', '3'], prefiks: ['0895', '0896', '0897', '0898', '0899'] },
  { nama: 'Smartfren', alias: ['smartfren', 'sf'], prefiks: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'] },
];

const PLN: NomorDikenali = { nama: 'Token PLN', alias: ['pln', 'listrik', 'token'], pln: true };

/**
 * Menebak operator dari nomor HP (08xx atau +628xx), atau mengenali ID
 * pelanggan/nomor meter PLN (11–12 angka yang tidak diawali 0).
 */
export function kenaliNomor(teks: string): NomorDikenali | null {
  const digit = teks.replace(/\D/g, '');
  const lokal = digit.startsWith('628') ? '0' + digit.slice(2) : digit;
  if (lokal.startsWith('08')) {
    if (lokal.length < 4) return null;
    const op = OPERATOR.find((o) => o.prefiks.includes(lokal.slice(0, 4)));
    return op ? { nama: op.nama, alias: op.alias, pln: false } : null;
  }
  if (!digit.startsWith('0') && (digit.length === 11 || digit.length === 12)) return PLN;
  return null;
}

/** Kategori produk yang cocok dengan nomor yang dikenali, bila ada. */
export function kategoriUntuk(dikenali: NomorDikenali | null, kategori: string[]): string | null {
  if (!dikenali) return null;
  return kategori.find((k) => k.toLowerCase().split(/[^a-z0-9.]+/).some((kata) => dikenali.alias.includes(kata))) ?? null;
}
