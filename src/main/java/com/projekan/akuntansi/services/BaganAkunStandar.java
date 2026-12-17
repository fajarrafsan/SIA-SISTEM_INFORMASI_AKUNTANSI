package com.projekan.akuntansi.services;

import java.util.List;

import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;

/**
 * Bagan akun standar untuk perusahaan dagang.
 *
 * <p>
 * Dipakai untuk dua hal: menyiapkan akun awal bagi pengguna yang baru
 * mendaftar,
 * dan mengisi tipe serta saldo normal pada akun lama yang dibuat sebelum kedua
 * atribut itu ada.
 *
 * <p>
 * Nomor akun mengikuti rentang baku — 1 aset, 2 kewajiban, 3 ekuitas,
 * 4 pendapatan, 5 beban — sehingga neraca saldo terurut sesuai urutan
 * penyajian laporan tanpa perlu pengurutan khusus.
 */
public final class BaganAkunStandar {

        /** Akun yang dirujuk langsung oleh modul penjualan dan proses penutupan. */
        public static final String KAS = "111";
        public static final String PIUTANG_USAHA = "112";
        public static final String PERSEDIAAN = "113";
        public static final String SALDO_DEPOSIT = "116";
        public static final String UTANG_USAHA = "211";
        public static final String MODAL = "311";
        public static final String PRIVE = "312";
        public static final String IKHTISAR_LABA_RUGI = "313";
        public static final String PENJUALAN = "411";
        public static final String HARGA_POKOK_PENJUALAN = "511";
        public static final String KERUGIAN_STOK = "512";

        private BaganAkunStandar() {
        }

        /** Definisi satu akun baku. */
        public record Definisi(String noReff, String nama, TipeAkun tipe,
                        SaldoNormal saldoNormal, String keterangan) {
        }

        private static final List<Definisi> DAFTAR = List.of(
                        new Definisi(KAS, "Kas", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Uang tunai dan saldo bank yang siap dipakai."),
                        new Definisi(PIUTANG_USAHA, "Piutang Usaha", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Tagihan kepada pelanggan atas penjualan kredit."),
                        new Definisi(PERSEDIAAN, "Persediaan Barang Dagang", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Nilai barang dagangan yang belum terjual."),
                        new Definisi("114", "Perlengkapan", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Bahan habis pakai untuk kegiatan operasional."),
                        new Definisi("115", "Sewa Dibayar Dimuka", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Sewa yang sudah dibayar untuk masa yang belum berjalan."),
                        new Definisi(SALDO_DEPOSIT, "Saldo Deposit", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Saldo di server pulsa untuk menjual pulsa, paket data, dan token."),
                        new Definisi("121", "Peralatan", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Aset tetap berupa peralatan usaha."),
                        new Definisi("122", "Akumulasi Penyusutan Peralatan", TipeAkun.ASET, SaldoNormal.KREDIT,
                                        "Akun kontra aset; mengurangi nilai peralatan di neraca."),
                        new Definisi("123", "Bangunan", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Aset tetap berupa bangunan."),
                        new Definisi("124", "Akumulasi Penyusutan Bangunan", TipeAkun.ASET, SaldoNormal.KREDIT,
                                        "Akun kontra aset; mengurangi nilai bangunan di neraca."),
                        new Definisi("125", "Tanah", TipeAkun.ASET, SaldoNormal.DEBIT,
                                        "Aset tetap berupa tanah; tidak disusutkan."),

                        new Definisi("211", "Utang Usaha", TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT,
                                        "Kewajiban kepada pemasok atas pembelian kredit."),
                        new Definisi("212", "Utang Beban", TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT,
                                        "Beban yang sudah terjadi tetapi belum dibayar."),
                        new Definisi("213", "Pendapatan Diterima Dimuka", TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT,
                                        "Uang diterima untuk jasa atau barang yang belum diserahkan."),
                        new Definisi("221", "Utang Bank", TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT,
                                        "Pinjaman kepada bank."),

                        new Definisi(MODAL, "Modal", TipeAkun.EKUITAS, SaldoNormal.KREDIT,
                                        "Hak pemilik atas kekayaan bersih perusahaan."),
                        new Definisi(PRIVE, "Prive", TipeAkun.EKUITAS, SaldoNormal.DEBIT,
                                        "Akun kontra ekuitas; pengambilan pribadi oleh pemilik."),
                        new Definisi(IKHTISAR_LABA_RUGI, "Ikhtisar Laba Rugi", TipeAkun.EKUITAS, SaldoNormal.KREDIT,
                                        "Akun penampung sementara saat proses penutupan buku."),

                        new Definisi(PENJUALAN, "Penjualan", TipeAkun.PENDAPATAN, SaldoNormal.KREDIT,
                                        "Pendapatan dari penjualan barang dagangan."),
                        new Definisi("412", "Retur Penjualan", TipeAkun.PENDAPATAN, SaldoNormal.DEBIT,
                                        "Akun kontra pendapatan; mengurangi penjualan."),
                        new Definisi("413", "Pendapatan Jasa", TipeAkun.PENDAPATAN, SaldoNormal.KREDIT,
                                        "Pendapatan dari penyerahan jasa."),

                        new Definisi(HARGA_POKOK_PENJUALAN, "Harga Pokok Penjualan", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Harga perolehan barang yang terjual."),
                        new Definisi(KERUGIAN_STOK, "Beban Kerugian Stok", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Barang rusak, hilang, atau selisih saat stok dihitung ulang."),
                        new Definisi("521", "Beban Gaji", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Imbalan kerja karyawan."),
                        new Definisi("522", "Beban Sewa", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Sewa tempat usaha yang sudah terpakai."),
                        new Definisi("523", "Beban Listrik", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Listrik, air, dan utilitas lain."),
                        new Definisi("524", "Beban Perlengkapan", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Perlengkapan yang terpakai selama periode."),
                        new Definisi("525", "Beban Penyusutan", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Alokasi biaya aset tetap untuk periode berjalan."),
                        new Definisi("526", "Beban Promosi", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Biaya pemasaran dan iklan."),
                        new Definisi("529", "Beban Lain-lain", TipeAkun.BEBAN, SaldoNormal.DEBIT,
                                        "Beban operasional yang tidak masuk kategori lain."));

        public static List<Definisi> daftar() {
                return DAFTAR;
        }

        /** Definisi akun baku bernomor tertentu, bila ada. */
        public static java.util.Optional<Definisi> cari(String noReff) {
                return DAFTAR.stream().filter(d -> d.noReff().equals(noReff)).findFirst();
        }

        /**
         * Menebak klasifikasi akun lama dari namanya.
         *
         * <p>
         * Hanya dipakai satu kali saat migrasi data yang dibuat sebelum kolom tipe
         * akun ada. Setelah migrasi, klasifikasi selalu dibaca dari kolom, tidak
         * pernah lagi dari teks nama akun.
         */
        public static Definisi tebakDariNama(String namaReff) {
                if (namaReff == null || namaReff.isBlank()) {
                        return new Definisi("", namaReff, TipeAkun.ASET, SaldoNormal.DEBIT, null);
                }
                String nama = namaReff.trim();

                for (Definisi d : DAFTAR) {
                        if (d.nama().equalsIgnoreCase(nama)) {
                                return d;
                        }
                }

                String lower = nama.toLowerCase();
                if (lower.startsWith("akumulasi penyusutan")) {
                        return new Definisi("", nama, TipeAkun.ASET, SaldoNormal.KREDIT, null);
                }
                if (lower.startsWith("retur penjualan") || lower.startsWith("potongan penjualan")) {
                        return new Definisi("", nama, TipeAkun.PENDAPATAN, SaldoNormal.DEBIT, null);
                }
                if (lower.startsWith("prive")) {
                        return new Definisi("", nama, TipeAkun.EKUITAS, SaldoNormal.DEBIT, null);
                }
                if (lower.startsWith("beban") || lower.startsWith("harga pokok")) {
                        return new Definisi("", nama, TipeAkun.BEBAN, SaldoNormal.DEBIT, null);
                }
                if (lower.startsWith("pendapatan") || lower.startsWith("penjualan")) {
                        return new Definisi("", nama, TipeAkun.PENDAPATAN, SaldoNormal.KREDIT, null);
                }
                if (lower.startsWith("utang") || lower.startsWith("hutang")) {
                        return new Definisi("", nama, TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT, null);
                }
                if (lower.startsWith("modal") || lower.startsWith("ekuitas")) {
                        return new Definisi("", nama, TipeAkun.EKUITAS, SaldoNormal.KREDIT, null);
                }
                return new Definisi("", nama, TipeAkun.ASET, SaldoNormal.DEBIT, null);
        }
}
