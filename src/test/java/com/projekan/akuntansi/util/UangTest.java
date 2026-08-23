package com.projekan.akuntansi.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Pengujian perhitungan nilai uang. */
class UangTest {

    @Test
    @DisplayName("Penjumlahan desimal tidak kehilangan ketepatan")
    void penjumlahanTepat() {
        BigDecimal hasil = Uang.tambah(new BigDecimal("0.10"), new BigDecimal("0.20"));
        assertEquals(0, hasil.compareTo(new BigDecimal("0.30")));

        // Perbandingan yang sama pada double akan gagal:
        assertFalse(0.10 + 0.20 == 0.30);
    }

    @Test
    @DisplayName("samaDengan membandingkan besaran, bukan jumlah angka desimal")
    void perbandinganBerdasarBesaran() {
        assertTrue(Uang.samaDengan(new BigDecimal("1.0"), new BigDecimal("1.00")));
        assertFalse(new BigDecimal("1.0").equals(new BigDecimal("1.00")));
    }

    @Test
    @DisplayName("Nilai kosong diperlakukan sebagai nol")
    void nullMenjadiNol() {
        assertEquals(0, Uang.normal(null).signum());
        assertEquals(0, Uang.tambah(null, new BigDecimal("500")).compareTo(new BigDecimal("500")));
    }

    @Test
    @DisplayName("Nilai dibulatkan ke dua angka desimal")
    void pembulatanDuaDesimal() {
        assertEquals(0, Uang.normal(new BigDecimal("1234.567")).compareTo(new BigDecimal("1234.57")));
    }

    @Test
    @DisplayName("Selisih negatif dikenali dan dapat dimutlakkan")
    void selisihNegatif() {
        BigDecimal selisih = Uang.kurang(new BigDecimal("100"), new BigDecimal("250"));
        assertTrue(Uang.negatif(selisih));
        assertEquals(0, Uang.mutlak(selisih).compareTo(new BigDecimal("150")));
    }
}
