package com.projekan.akuntansi.util;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.util.Locale;

/**
 * Pembantu perhitungan dan penyajian nilai uang.
 *
 * <p>
 * Seluruh nilai rupiah dalam aplikasi ini memakai {@link BigDecimal} dengan dua
 * angka desimal. Tipe pecahan biner seperti {@code double} tidak dipakai karena
 * tidak dapat menyimpan nilai seperti 0,10 secara persis, sehingga penjumlahan
 * ribuan baris jurnal dapat menghasilkan selisih kecil dan membuat jurnal yang
 * sebenarnya seimbang dilaporkan tidak seimbang.
 */
public final class Uang {

    public static final BigDecimal NOL = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private static final Locale INDONESIA = new Locale("id", "ID");

    private Uang() {
    }

    /** Menormalkan nilai ke dua angka desimal; null diperlakukan sebagai nol. */
    public static BigDecimal normal(BigDecimal nilai) {
        return nilai == null ? NOL : nilai.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal tambah(BigDecimal a, BigDecimal b) {
        return normal(normal(a).add(normal(b)));
    }

    public static BigDecimal kurang(BigDecimal a, BigDecimal b) {
        return normal(normal(a).subtract(normal(b)));
    }

    public static BigDecimal kali(BigDecimal a, BigDecimal b) {
        return normal(normal(a).multiply(normal(b)));
    }

    /**
     * Membandingkan dua nilai berdasarkan besarannya, bukan representasinya.
     * {@code equals} pada BigDecimal menganggap 1.00 berbeda dari 1.0, sehingga
     * tidak pernah tepat dipakai untuk memeriksa keseimbangan jurnal.
     */
    public static boolean samaDengan(BigDecimal a, BigDecimal b) {
        return normal(a).compareTo(normal(b)) == 0;
    }

    public static boolean lebihDariNol(BigDecimal nilai) {
        return normal(nilai).compareTo(NOL) > 0;
    }

    public static boolean negatif(BigDecimal nilai) {
        return normal(nilai).compareTo(NOL) < 0;
    }

    public static BigDecimal mutlak(BigDecimal nilai) {
        return normal(nilai).abs();
    }

    /** Contoh keluaran: {@code Rp1.250.000}. */
    public static String rupiah(BigDecimal nilai) {
        NumberFormat format = NumberFormat.getCurrencyInstance(INDONESIA);
        format.setMaximumFractionDigits(0);
        return format.format(normal(nilai));
    }

    /** Menampilkan pecahan rupiah jika nilainya mengandung sen. */
    public static String rupiahRinci(BigDecimal nilai) {
        BigDecimal nominal = normal(nilai);
        int desimal = nominal.stripTrailingZeros().scale() > 0 ? 2 : 0;
        NumberFormat format = NumberFormat.getCurrencyInstance(INDONESIA);
        format.setMinimumFractionDigits(desimal);
        format.setMaximumFractionDigits(desimal);
        return format.format(nominal);
    }

    /** Contoh keluaran: {@code 1.250.000} tanpa simbol mata uang. */
    public static String angka(BigDecimal nilai) {
        NumberFormat format = NumberFormat.getNumberInstance(INDONESIA);
        format.setMaximumFractionDigits(0);
        return format.format(normal(nilai));
    }
}
