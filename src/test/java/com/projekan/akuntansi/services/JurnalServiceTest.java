package com.projekan.akuntansi.services;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;

/**
 * Pengujian aturan pencatatan berpasangan.
 *
 * <p>
 * Aturan inilah yang sebelumnya tidak pernah ditegakkan: fungsinya sudah ada
 * tetapi tidak pernah dipanggil. Pengujian ini memastikan aturannya tidak
 * diam-diam lumpuh lagi.
 */
class JurnalServiceTest {

    /** validasiSeimbang tidak menyentuh repository, jadi cukup dibuat tanpa dependensi. */
    private final JurnalService service = new JurnalService(null, null, null, null, null, null, null);

    @Test
    @DisplayName("Jurnal dengan debit sama dengan kredit diterima")
    void jurnalSeimbangDiterima() {
        Jurnal jurnal = jurnal(
                baris("111", JenisSaldo.DEBIT, "500000"),
                baris("521", JenisSaldo.KREDIT, "500000"));

        assertDoesNotThrow(() -> service.validasiSeimbang(jurnal));
        assertTrue(jurnal.isSeimbang());
    }

    @Test
    @DisplayName("Jurnal dengan selisih debit dan kredit ditolak")
    void jurnalTimpangDitolak() {
        Jurnal jurnal = jurnal(
                baris("111", JenisSaldo.DEBIT, "500000"),
                baris("521", JenisSaldo.KREDIT, "450000"));

        AkuntansiException e = assertThrows(AkuntansiException.class,
                () -> service.validasiSeimbang(jurnal));
        assertTrue(e.getMessage().contains("tidak seimbang"));
    }

    @Test
    @DisplayName("Jurnal yang hanya berisi sisi debit ditolak")
    void jurnalSatuSisiDitolak() {
        Jurnal jurnal = jurnal(
                baris("111", JenisSaldo.DEBIT, "250000"),
                baris("112", JenisSaldo.DEBIT, "250000"));

        AkuntansiException e = assertThrows(AkuntansiException.class,
                () -> service.validasiSeimbang(jurnal));
        assertTrue(e.getMessage().contains("satu baris debit dan satu baris kredit"));
    }

    @Test
    @DisplayName("Jurnal majemuk dengan banyak baris tetap diperiksa totalnya")
    void jurnalMajemukSeimbang() {
        Jurnal jurnal = jurnal(
                baris("112", JenisSaldo.DEBIT, "1000000"),
                baris("411", JenisSaldo.KREDIT, "1000000"),
                baris("511", JenisSaldo.DEBIT, "600000"),
                baris("113", JenisSaldo.KREDIT, "600000"));

        assertDoesNotThrow(() -> service.validasiSeimbang(jurnal));
    }

    @Test
    @DisplayName("Nilai berdesimal dibandingkan berdasarkan besaran, bukan representasi")
    void desimalDibandingkanDenganBenar() {
        // 0,1 + 0,2 tidak dapat disimpan persis oleh bilangan pecahan biner.
        // Dengan BigDecimal, jurnal ini harus dinyatakan seimbang.
        Jurnal jurnal = jurnal(
                baris("111", JenisSaldo.DEBIT, "0.10"),
                baris("112", JenisSaldo.DEBIT, "0.20"),
                baris("411", JenisSaldo.KREDIT, "0.30"));

        assertDoesNotThrow(() -> service.validasiSeimbang(jurnal));
    }

    // ----------------------------------------------------------------- bantuan

    private Jurnal jurnal(JurnalUmum... baris) {
        Jurnal jurnal = new Jurnal();
        for (JurnalUmum b : baris) {
            jurnal.tambahBaris(b);
        }
        return jurnal;
    }

    private JurnalUmum baris(String noReff, JenisSaldo sisi, String nominal) {
        Account account = new Account();
        account.setNoReff(noReff);
        account.setNamaReff("Akun " + noReff);
        account.setTipeAkun(TipeAkun.ASET);
        account.setSaldoNormal(SaldoNormal.DEBIT);

        JurnalUmum b = new JurnalUmum();
        b.setAccount(account);
        b.setJenisSaldo(sisi);
        b.setNominal(new BigDecimal(nominal));
        return b;
    }
}
