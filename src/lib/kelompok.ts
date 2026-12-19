/** Mengelompokkan daftar yang sudah terurut menurut tanggalnya, tanpa mengubah urutan. */
export function kelompokTanggal<T extends { tanggal: string }>(daftar: readonly T[]): { tanggal: string; isi: T[] }[] {
  const hasil: { tanggal: string; isi: T[] }[] = [];
  for (const butir of daftar) {
    const terakhir = hasil[hasil.length - 1];
    if (terakhir?.tanggal === butir.tanggal) terakhir.isi.push(butir);
    else hasil.push({ tanggal: butir.tanggal, isi: [butir] });
  }
  return hasil;
}
