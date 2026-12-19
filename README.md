# Buku Konter (aplikasi HP)

Aplikasi mobile Buku Konter (dulu SIA-Net) berbasis **React Native (Expo + Expo Router + TypeScript)**.
Aplikasi ini terhubung ke backend Spring Boot yang sama dengan aplikasi web, lewat REST API `/api/**`
yang memakai token JWT (header `Authorization: Bearer …`).

## Fitur

Tab utama dirancang untuk jualan sehari-hari di konter pulsa:

| Tab | Isi |
| --- | --- |
| **Hari ini** | Omzet, laba, jumlah transaksi, uang masuk, kasbon baru, saldo deposit, total kasbon, stok menipis, produk terlaris, dan grafik 7 hari. Bisa digeser ke hari sebelumnya |
| **Transaksi** | Daftar penjualan per hari, cari berdasarkan nomor HP, produk, atau pelanggan. Tombol **Jual** untuk transaksi cepat |
| **Produk** | Saldo deposit, daftar produk per kategori/operator, tambah dan ubah produk, tambah stok, koreksi stok |
| **Kasbon** | Total kasbon belum dibayar, daftar pelanggan yang berutang, riwayat, dan pencatatan pembayaran |
| **Lainnya** | Saldo deposit, pelanggan, serta seluruh fitur pembukuan: ringkasan, laporan keuangan, jurnal umum, buku besar, neraca saldo, data akun, periode (tutup buku), ganti password, alamat server, keluar |

### Jenis produk

- **Elektrik** (pulsa, paket data, token PLN, e-wallet): tanpa stok. Setiap penjualan memotong **saldo deposit** sebesar harga modal. Penjualan ditolak bila saldo deposit tidak cukup.
- **Barang** (perdana, voucher fisik, aksesoris): stok per unit. Stok ditambah lewat **Tambah stok**; harga modal dirata-rata otomatis. Barang rusak, hilang, atau salah catat dibetulkan lewat **Koreksi stok** (khusus manajer, dari halaman ubah produk atau Tambah stok).
- **Jasa** (biaya admin, dan sejenisnya): tanpa stok dan tanpa harga modal.

### Alur jualan

1. **Jual**: ketik nomor tujuan (opsional), ketuk produk, pilih Tunai atau Kasbon, lalu Simpan. Tanpa nama pelanggan, transaksi tunai dicatat atas nama *Pelanggan Umum*; kasbon wajib atas nama pelanggan.
2. **Isi saldo deposit** dan **Tambah stok** bisa dibayar dari kas toko, utang ke pemasok, atau uang pribadi pemilik.
3. **Batalkan transaksi** (pulsa gagal masuk, salah nomor): jurnalnya dibalik, stok dan saldo deposit kembali, transaksinya tetap tercatat sebagai dibatalkan. Staf hanya bisa membatalkan transaksi buatannya sendiri pada hari yang sama.

4. **Pengeluaran** (Lainnya → Pengeluaran, atau tombol di Hari ini): pilih jenisnya (listrik, sewa, gaji, perlengkapan, promosi, lain-lain), isi jumlah, simpan. Pengeluaran mengurangi laba bersih harian dan tampil di laporan laba rugi. Jenis baru bisa ditambah sebagai akun beban (nomor 5xx) di Data akun.
5. **Struk**: dari rincian transaksi, **Kirim struk** membuka WhatsApp ke nomor tujuan (atau nomor HP pelanggan) berisi struk teks; **Bagikan** membuka menu bagikan HP. Nama toko di struk diatur di Lainnya → Nama toko di struk.
6. **Cari transaksi**: kotak cari di tab Transaksi juga mencari di semua tanggal (nomor HP, produk, pelanggan, atau nomor faktur), berguna saat pelanggan mengeluh pulsa belum masuk.

7. **Data pelanggan** yang salah ketik dibetulkan lewat tombol **Ubah** di rincian kasbon pelanggan itu.

Semua langkah di atas otomatis membuat jurnal yang sudah diposting, sehingga laporan keuangan langsung mutakhir.

Hak akses sama dengan aplikasi web: **staf** dapat berjualan, mencatat kasbon, stok, pengeluaran, dan draf jurnal, sedangkan **manajer**
juga dapat mengubah produk dan harganya, mengisi deposit, mengelola akun, memposting, membuat jurnal pembalik, serta menutup dan membuka periode.

Pendaftar baru menjadi staf dan **belum bisa masuk sebelum disetujui** manajer di Lainnya → Staf. Di sana juga tempat mencabut aksesnya.

### Password dan login

- Ganti password sendiri: Lainnya → **Ganti password**. HP yang dipakai tetap masuk, perangkat lain keluar.
- Staf yang lupa password: manajer membuka Lainnya → Staf, mengetuk namanya, lalu **Buat password baru**. Passwordnya hanya tampil satu kali.
- Manajer yang lupa password: **Lupa password?** di halaman masuk. Tautannya dikirim ke email akun, atau tertulis di log server bila email belum diatur (lihat README backend).
- Login berlaku 30 hari dan diperpanjang sendiri paling sering sekali sehari saat aplikasi dibuka.

### Pesanan yang belum tersimpan

Isi halaman Jual disimpan di HP selama diketik, terpisah untuk tiap akun. Bila login berakhir atau aplikasi tertutup, pesanannya
terbuka lagi saat halaman Jual dibuka (paling lama 12 jam). Pesanan yang ditinggalkan dengan tombol kembali dibuang, kecuali sempat dikirim dan
belum pasti diterima server; menyimpannya lagi tidak membuat transaksi kedua.

## Prasyarat

- Node.js 20 LTS atau lebih baru
- Backend Buku Konter berjalan di port **8010**. Lihat petunjuk backend di [branch `main`](https://github.com/fajarrafsan/SIA-SISTEM_INFORMASI_AKUNTANSI/tree/main).
- Untuk mencoba di ponsel: aplikasi **Expo Go** (Android/iOS), dan ponsel berada di jaringan Wi-Fi yang sama dengan komputer.

## Menjalankan

```powershell
# 1. Jalankan backend dari checkout branch main
.\mvnw.cmd spring-boot:run

# 2. Pasang dependensi di checkout branch mobile
npm install
npm start          # lalu pindai QR code dengan Expo Go
```

Pilihan lain:

```bash
npm run android    # emulator Android
npm run ios        # simulator iOS (macOS)
npm run web        # di browser, http://localhost:8081
npx expo start --web --port 19006   # bila port 8081 sudah dipakai aplikasi lain
npm run typecheck  # pemeriksaan TypeScript
```

## Alamat server

Aplikasi menebak alamat backend secara otomatis:

1. `EXPO_PUBLIC_API_URL` di berkas `.env` (salin dari `.env.example`), bila diisi.
2. Di web: host yang sama dengan halaman, port 8010.
3. Di Expo Go: alamat IP komputer yang menjalankan Metro, port 8010.
4. Emulator Android: `http://10.0.2.2:8010`.

Alamat juga bisa diganti kapan saja dari layar masuk (tombol alamat di bagian bawah) atau menu **Lainnya → Alamat server**.
Cukup ketik alamat IP komputer, misalnya `192.168.1.10`; port 8010 ditambahkan otomatis. Tombol **Sambungkan**
memeriksa dulu bahwa alamat itu benar-benar server Buku Konter, baru menyimpannya.

### Bila ponsel tidak bisa terhubung

- Pastikan ponsel dan komputer berada di Wi-Fi yang sama (bukan jaringan tamu yang mengisolasi perangkat).
- Izinkan port **8010** di Windows Defender Firewall, misalnya (PowerShell sebagai administrator):

  ```powershell
  New-NetFirewallRule -DisplayName "Buku Konter API 8010" -Direction Inbound -Protocol TCP -LocalPort 8010 -Action Allow -Profile Private
  ```

- Coba buka `http://<IP-komputer>:8010/api/status` dari browser ponsel. Bila muncul JSON, backend sudah terjangkau.

### CORS (hanya untuk versi web)

Aplikasi native tidak terkena CORS. Untuk `npm run web`, backend mengizinkan origin
`http://localhost:8081` dan `http://localhost:19006` secara bawaan. Tambahkan origin lain lewat
variabel lingkungan backend `API_CORS_ORIGINS` (dipisah koma).

### HTTP tanpa TLS

Android memblokir alamat `http://` di build rilis. Karena server toko berjalan di laptop tanpa HTTPS,
plugin [`plugins/izinkan-http.js`](plugins/izinkan-http.js) (terdaftar di `app.json`) menyalakan
`android:usesCleartextTraffic`. Setelah mengubah `app.json` atau plugin, jalankan ulang
`npx expo prebuild --platform android --clean` sebelum membangun APK. Bila server sudah memakai HTTPS,
plugin ini boleh dilepas.

## Struktur

```
src/
├── app/                      # Rute Expo Router (berbasis berkas)
│   ├── _layout.tsx           # Provider + pelindung rute masuk/keluar
│   ├── login.tsx  register.tsx  lupa-password.tsx  server.tsx
│   └── (app)/                # Hanya untuk pengguna yang sudah masuk
│       ├── (tabs)/           # Hari ini, Transaksi, Produk, Kasbon, Lainnya
│       ├── faktur/  produk/  kasbon/  deposit.tsx  pelanggan.tsx  staf.tsx  ganti-password.tsx
│       └── pembukuan.tsx  laporan.tsx  jurnal/  akun/  buku-besar/  neraca-saldo.tsx  periode/
├── components/               # Komponen UI bersama
└── lib/                      # Klien API, sesi, format angka/tanggal, tema, tipe data
```

Token disimpan di `expo-secure-store` (Keychain/Keystore); di web memakai `localStorage`.
Sesi berakhir otomatis bila token kedaluwarsa (30 hari tidak dibuka) atau ditolak server.
