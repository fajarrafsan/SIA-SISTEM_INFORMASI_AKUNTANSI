# SIA-Net — Sistem Informasi Akuntansi

![Java](https://img.shields.io/badge/Java-17-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-brightgreen)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-blue)
![License](https://img.shields.io/badge/license-MIT-green)

Aplikasi web akuntansi berbasis **double-entry bookkeeping** yang dibangun dengan Spring Boot. Mengelola siklus akuntansi lengkap: dari chart of accounts, pencatatan transaksi, posting jurnal, buku besar, neraca saldo, hingga laporan keuangan dan penutupan periode — semua dalam satu aplikasi.

---

## ✨ Fitur

### 📊 Inti Akuntansi
| Fitur | Keterangan |
|---|---|
| **Dashboard** | Ringkasan akun & akses cepat ke seluruh fitur |
| **Data Akun** | Chart of accounts (COA) — tambah, edit, hapus, aktifkan/nonaktifkan akun |
| **Jurnal Umum** | Pencatatan transaksi debit-kredit dengan validasi keseimbangan |
| **Posting Jurnal** | Alur status jurnal: *draft → posted*, termasuk **jurnal pembalik** (reversing entry) dan penghapusan |
| **Buku Besar** | Mutasi per akun per bulan beserta saldo berjalan |
| **Neraca Saldo** | Rekap saldo seluruh akun per periode dengan posisi neto debit/kredit |
| **Laba Rugi** | Laporan pendapatan & beban per bulan, arah saldo otomatis mengikuti tipe akun |
| **Neraca** | Posisi keuangan aset = liabilitas + ekuitas |
| **Perubahan Modal** | Laporan pergerakan ekuitas pemilik |
| **Periode Akuntansi** | Buka/tutup periode per bulan; menutup periode memicu **jurnal penutup** |

### 🧾 Modul Penjualan
| Fitur | Keterangan |
|---|---|
| **Faktur Penjualan** | Buat dan kelola faktur; otomatis terintegrasi ke jurnal |
| **Pelanggan** | Master data pelanggan |
| **Produk** | Master data produk |

### 🔐 Lainnya
- Registrasi & login dengan **Spring Security** (password di-hash BCrypt)
- Data setiap pengguna **terisolasi** — akun & jurnal hanya milik user masing-masing
- Database dibuat **otomatis** saat pertama kali dijalankan
- Antarmuka tema gelap (dark OLED) dengan animasi halus
- Responsif untuk desktop maupun mobile

---

## 🛠️ Teknologi

- **Java 17**
- **Spring Boot 3.3.5** — Web, Data JPA (Hibernate 6), Security, Validation, Actuator
- **PostgreSQL** — database utama
- **Thymeleaf** — server-side templating
- **Lombok** — mengurangi boilerplate kode
- **Motion (vanilla JS)** — animasi antarmuka
- Font Awesome — ikon

---

## 📋 Prasyarat

1. **JDK 17** atau lebih baru
2. **PostgreSQL 14+** berjalan di lokal
3. Git (opsional)

## 🚀 Cara Menjalankan

### 1. Clone repositori
```bash
git clone https://github.com/fajarrafsan02-bit/SIA-SISTEM_INFORMASI_AKUNTANSI.git
cd SIA-SISTEM_INFORMASI_AKUNTANSI
```

### 2. Siapkan PostgreSQL

Pastikan PostgreSQL berjalan. Aplikasi akan **membuat database secara otomatis** jika belum ada, jadi Anda tidak perlu membuatnya manual.

### 3. Konfigurasi koneksi (opsional)

Kredensial default untuk pengembangan lokal sudah tertanam. Untuk mengubahnya tanpa menyentuh kode, gunakan environment variable:

| Variable | Default | Keterangan |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/projekan_java` | URL JDBC PostgreSQL |
| `DB_USERNAME` | `postgres` | User database |
| `DB_PASSWORD` | `password123` | Password database |

Contoh (PowerShell):
```powershell
$env:DB_PASSWORD = "rahasia_anda"
```

### 4. Jalankan aplikasi

**Windows:**
```bash
.\mvnw.cmd spring-boot:run
```

**Linux/macOS:**
```bash
./mvnw spring-boot:run
```

Aplikasi berjalan di **http://localhost:8010**. Port bisa diganti lewat `PORT`.

#### Hubungkan HP melalui Wi-Fi toko

Di Windows, klik dua kali [nyalakan-buku-konter.cmd](nyalakan-buku-konter.cmd). Biarkan jendelanya terbuka selama server dipakai.
Sambungkan HP ke Wi-Fi yang sama, buka **Lainnya → Alamat server** di Buku Konter, lalu masukkan alamat IP yang ditampilkan oleh skrip.
Isi `APP_BASE_URL` dengan alamat yang dapat dijangkau dari HP, misalnya `http://192.168.1.10:8010`, agar tautan email staf terbuka di HP.

### 5. Mulai menggunakan

1. Buka http://localhost:8010/register dan buat akun
2. Login, lalu mulai dari **Data Akun** — sistem sudah menyediakan bagan akun standar
3. Catat transaksi lewat **Tambah Transaksi**, posting, lalu pantau laporannya

> Skema database dibuat otomatis oleh Hibernate (`ddl-auto=update`) dan diperkaya `SchemaMigration` bawaan.

---

## 🔄 Siklus Akuntansi di Aplikasi

```
Data Akun (COA)
      │
      ▼
Jurnal Umum ──(posting)──► Berstatus Posted
      │                         │
      │                         ▼
      │                    Buku Besar
      │                         │
      ▼                         ▼
Faktur Penjualan ──────► Neraca Saldo
                                │
                                ▼
              Laba Rugi / Neraca / Perubahan Modal
                                │
                                ▼
                    Tutup Periode (jurnal penutup)
```

---

## 🗂️ Struktur Proyek

```
src/main/java/com/projekan/akuntansi/
├── AkuntansiApplication.java   # Titik masuk + auto-create DB
├── config/                     # Security, auditing, migrasi skema
├── controllers/                # Layer web (MVC controller)
├── dto/                        # Objek transfer data laporan & form
├── models/                     # Entitas JPA + enum domain akuntansi
├── repository/                 # Spring Data JPA repository
├── services/                   # Logika bisnis akuntansi
└── util/
src/main/resources/
├── templates/                  # Halaman Thymeleaf
├── static/css|js               # Styling & animasi
└── application.properties
```

## 🧭 Rute Utama

| Rute | Fungsi |
|---|---|
| `/dashboard` | Beranda ringkasan |
| `/show-account/data-akun` | Kelola chart of accounts |
| `/jurnal/create` · `/jurnal/show` | Buat & daftar jurnal umum |
| `/buku-besar/show` | Buku besar per akun & periode |
| `/neraca/show` | Neraca saldo |
| `/laporan/show` | Portal laporan keuangan |
| `/laba-rugi/show` · `/neraca/{thn}/{bln}` · `/perubahan-modal/{thn}/{bln}` | Laporan keuangan |
| `/periode` | Manajemen periode akuntansi |
| `/penjualan/faktur` | Faktur penjualan |
| `/register` · `/login` | Autentikasi |

---

## 👤 Penulis

**Fajar Rafsan** — [fajarrafsan02-bit](https://github.com/fajarrafsan02-bit)

---

<div align="center">Keuangan yang rapi, keputusan yang pasti.</div>
