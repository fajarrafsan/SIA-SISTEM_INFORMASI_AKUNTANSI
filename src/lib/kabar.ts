let titipan: string | null = null;

/** Menitipkan pesan singkat untuk ditampilkan layar berikutnya, misalnya setelah menyimpan formulir. */
export function titipKabar(pesan: string): void {
  titipan = pesan;
}

/** Mengambil pesan titipan; setelah diambil, pesannya hilang. */
export function ambilKabar(): string | null {
  const pesan = titipan;
  titipan = null;
  return pesan;
}
