package com.projekan.akuntansi.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;

/** Pengujian penyusunan laporan keuangan dari saldo akun. */
class LaporanKeuanganTest {

    @Test
    @DisplayName("Laba rugi mengurangkan beban dari pendapatan")
    void labaRugiMenghitungLabaBersih() {
        LabaRugi laporan = new LabaRugi(2026, 8,
                List.of(saldo("411", TipeAkun.PENDAPATAN, SaldoNormal.KREDIT, "0", "5000000")),
                List.of(saldo("511", TipeAkun.BEBAN, SaldoNormal.DEBIT, "3000000", "0"),
                        saldo("521", TipeAkun.BEBAN, SaldoNormal.DEBIT, "800000", "0")));

        assertEquals(0, laporan.getTotalPendapatan().compareTo(new BigDecimal("5000000")));
        assertEquals(0, laporan.getTotalBeban().compareTo(new BigDecimal("3800000")));
        assertEquals(0, laporan.getLabaBersih().compareTo(new BigDecimal("1200000")));
        assertTrue(laporan.isLaba());
        assertEquals("Laba Bersih", laporan.getIstilahHasil());
    }

    @Test
    @DisplayName("Beban melebihi pendapatan menghasilkan rugi, bukan angka nol")
    void rugiTidakDipaksaNol() {
        LabaRugi laporan = new LabaRugi(2026, 8,
                List.of(saldo("411", TipeAkun.PENDAPATAN, SaldoNormal.KREDIT, "0", "1000000")),
                List.of(saldo("521", TipeAkun.BEBAN, SaldoNormal.DEBIT, "1500000", "0")));

        assertTrue(laporan.getLabaBersih().signum() < 0);
        assertFalse(laporan.isLaba());
        assertEquals("Rugi Bersih", laporan.getIstilahHasil());
    }

    @Test
    @DisplayName("Perubahan modal menambah setoran dan laba, lalu mengurangi prive")
    void perubahanModalMenghitungModalAkhir() {
        PerubahanModal laporan = new PerubahanModal(2026, 8,
                new BigDecimal("10000000"), new BigDecimal("2000000"),
                new BigDecimal("1200000"), new BigDecimal("500000"));

        assertEquals(0, laporan.getModalAkhir().compareTo(new BigDecimal("12700000")));
    }

    @Test
    @DisplayName("Neraca seimbang bila laba yang belum ditutup ikut masuk ekuitas")
    void neracaSeimbangDenganLabaBerjalan() {
        Neraca neraca = new Neraca(2026, 8,
                List.of(saldo("111", TipeAkun.ASET, SaldoNormal.DEBIT, "11200000", "0")),
                List.of(saldo("211", TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT, "0", "0")),
                List.of(saldo("311", TipeAkun.EKUITAS, SaldoNormal.KREDIT, "0", "10000000")),
                new BigDecimal("1200000"),
                false);

        assertEquals(0, neraca.getTotalAset().compareTo(new BigDecimal("11200000")));
        assertEquals(0, neraca.getTotalEkuitas().compareTo(new BigDecimal("11200000")));
        assertTrue(neraca.isSeimbang());
        assertTrue(neraca.isTampilkanLabaBerjalan());
    }

    @Test
    @DisplayName("Setelah periode ditutup, laba berjalan tidak lagi disajikan terpisah")
    void neracaSetelahPenutupan() {
        Neraca neraca = new Neraca(2026, 8,
                List.of(saldo("111", TipeAkun.ASET, SaldoNormal.DEBIT, "11200000", "0")),
                List.of(),
                List.of(saldo("311", TipeAkun.EKUITAS, SaldoNormal.KREDIT, "0", "11200000")),
                BigDecimal.ZERO,
                true);

        assertTrue(neraca.isSeimbang());
        assertFalse(neraca.isTampilkanLabaBerjalan());
    }

    @Test
    @DisplayName("Neraca saldo menjumlahkan kolom debit dan kredit secara terpisah")
    void neracaSaldoMenjumlahkanKolom() {
        NeracaSaldo neraca = new NeracaSaldo("Neraca Saldo", 2026, 8, List.of(
                saldo("111", TipeAkun.ASET, SaldoNormal.DEBIT, "5000000", "1000000"),
                saldo("311", TipeAkun.EKUITAS, SaldoNormal.KREDIT, "0", "4000000")));

        assertEquals(0, neraca.getTotalDebit().compareTo(new BigDecimal("4000000")));
        assertEquals(0, neraca.getTotalKredit().compareTo(new BigDecimal("4000000")));
        assertTrue(neraca.isSeimbang());
        assertFalse(neraca.isAdaAnomali());
    }

    private SaldoAkun saldo(String noReff, TipeAkun tipe, SaldoNormal normal,
            String debit, String kredit) {
        Account account = new Account();
        account.setNoReff(noReff);
        account.setNamaReff("Akun " + noReff);
        account.setTipeAkun(tipe);
        account.setSaldoNormal(normal);
        return new SaldoAkun(account, new BigDecimal(debit), new BigDecimal(kredit));
    }
}
