export const warna = {
  navy: '#141e3b',
  navyGelap: '#101831',
  navyMuda: '#242f59',
  teksTerang: '#bac5e3',
  garisTerang: '#354263',

  utama: '#364bdc',
  utamaTua: '#2b3eae',
  utamaMuda: '#eef0ff',
  utamaLembut: '#b9c5ff',

  teks: '#151e36',
  teksSekunder: '#35425b',
  teksRedup: '#56647b',
  teksSamar: '#647188',

  garis: '#e0e5ef',
  garisInput: '#c9d1e2',
  latar: '#f3f5fa',
  latarLembut: '#f7f8fc',
  putih: '#ffffff',

  hijau: '#059669',
  hijauTua: '#047857',
  hijauMuda: '#ecfdf5',
  biru: '#2563eb',
  biruTua: '#1d4ed8',
  biruMuda: '#eff6ff',
  kuning: '#d97706',
  kuningTua: '#b45309',
  kuningMuda: '#fffbeb',
  merah: '#dc2626',
  merahTua: '#b91c1c',
  merahMuda: '#fef2f2',
  ungu: '#6d28d9',
  unguMuda: '#f5f3ff',
} as const;

export const radius = { sm: 8, md: 12, lg: 18, xl: 26, penuh: 999 } as const;

export type Nada = 'netral' | 'hijau' | 'biru' | 'kuning' | 'merah' | 'ungu';

export const nada: Record<Nada, { latar: string; teks: string }> = {
  netral: { latar: warna.latar, teks: warna.teksSekunder },
  hijau: { latar: warna.hijauMuda, teks: warna.hijauTua },
  biru: { latar: warna.biruMuda, teks: warna.biruTua },
  kuning: { latar: warna.kuningMuda, teks: warna.kuningTua },
  merah: { latar: warna.merahMuda, teks: warna.merahTua },
  ungu: { latar: warna.unguMuda, teks: warna.ungu },
};

export const bayangan = {
  shadowColor: warna.navy,
  shadowOpacity: 0.045,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 1,
} as const;
