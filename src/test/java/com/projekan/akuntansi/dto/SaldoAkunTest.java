package com.projekan.akuntansi.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;

/**
 * Pengujian penempatan saldo akun.
 *
 * <p>
 * Sebelumnya sisi saldo ditentukan dari tanda hasil pengurangan, sehingga akun
 * kontra selalu salah tempat dan saldo yang tidak wajar tampil seolah normal.
 * Pengujian ini mengunci perilaku yang benar.
 */
class SaldoAkunTest {

    @Test
    @DisplayName("Akun bersaldo normal debit ditempatkan di kolom debit")
    void akunNormalDebit() {
        SaldoAkun saldo = new SaldoAkun(akun("111", TipeAkun.ASET, SaldoNormal.DEBIT),
                new BigDecimal("1000000"), new BigDecimal("300000"));

        assertEquals(SaldoNormal.DEBIT, saldo.getSisi());
        assertEquals(0, saldo.getSaldo().compareTo(new BigDecimal("700000")));
        assertEquals(0, saldo.getNilaiKredit().signum());
        assertFalse(saldo.isAnomali());
    }

    @Test
    @DisplayName("Akun kontra aset bersaldo kredit tidak dianggap anomali")
    void akunKontraAsetTidakAnomali() {
        // Akumulasi Penyusutan bertipe ASET tetapi saldo normalnya kredit.
        SaldoAkun saldo = new SaldoAkun(akun("122", TipeAkun.ASET, SaldoNormal.KREDIT),
                BigDecimal.ZERO, new BigDecimal("250000"));

        assertEquals(SaldoNormal.KREDIT, saldo.getSisi());
        assertFalse(saldo.isAnomali());
    }

    @Test
    @DisplayName("Kas yang bersaldo kredit ditandai sebagai anomali")
    void kasBersaldoKreditAdalahAnomali() {
        SaldoAkun saldo = new SaldoAkun(akun("111", TipeAkun.ASET, SaldoNormal.DEBIT),
                new BigDecimal("100000"), new BigDecimal("400000"));

        assertEquals(SaldoNormal.KREDIT, saldo.getSisi());
        assertTrue(saldo.isAnomali());
        assertEquals(0, saldo.getSaldo().compareTo(new BigDecimal("300000")));
    }

    @Test
    @DisplayName("Kontra aset mengurangi total aset lewat kontribusi negatif")
    void kontraAsetBerkontribusiNegatif() {
        SaldoAkun akumulasi = new SaldoAkun(akun("122", TipeAkun.ASET, SaldoNormal.KREDIT),
                BigDecimal.ZERO, new BigDecimal("250000"));

        assertTrue(akumulasi.getKontribusi().signum() < 0);
        assertEquals(0, akumulasi.getKontribusi().compareTo(new BigDecimal("-250000.00")));
    }

    @Test
    @DisplayName("Retur penjualan mengurangi total pendapatan")
    void returPenjualanMengurangiPendapatan() {
        SaldoAkun penjualan = new SaldoAkun(akun("411", TipeAkun.PENDAPATAN, SaldoNormal.KREDIT),
                BigDecimal.ZERO, new BigDecimal("1000000"));
        SaldoAkun retur = new SaldoAkun(akun("412", TipeAkun.PENDAPATAN, SaldoNormal.DEBIT),
                new BigDecimal("150000"), BigDecimal.ZERO);

        BigDecimal total = penjualan.getKontribusi().add(retur.getKontribusi());
        assertEquals(0, total.compareTo(new BigDecimal("850000.00")));
    }

    @Test
    @DisplayName("Prive mengurangi ekuitas")
    void priveMengurangiEkuitas() {
        SaldoAkun modal = new SaldoAkun(akun("311", TipeAkun.EKUITAS, SaldoNormal.KREDIT),
                BigDecimal.ZERO, new BigDecimal("5000000"));
        SaldoAkun prive = new SaldoAkun(akun("312", TipeAkun.EKUITAS, SaldoNormal.DEBIT),
                new BigDecimal("500000"), BigDecimal.ZERO);

        BigDecimal total = modal.getKontribusi().add(prive.getKontribusi());
        assertEquals(0, total.compareTo(new BigDecimal("4500000.00")));
    }

    @Test
    @DisplayName("Akun tanpa mutasi ditempatkan pada sisi saldo normalnya")
    void akunTanpaMutasi() {
        SaldoAkun saldo = SaldoAkun.kosong(akun("211", TipeAkun.KEWAJIBAN, SaldoNormal.KREDIT));

        assertTrue(saldo.isNol());
        assertFalse(saldo.isAnomali());
        assertEquals(SaldoNormal.KREDIT, saldo.getSisi());
    }

    private Account akun(String noReff, TipeAkun tipe, SaldoNormal saldoNormal) {
        Account account = new Account();
        account.setNoReff(noReff);
        account.setNamaReff("Akun " + noReff);
        account.setTipeAkun(tipe);
        account.setSaldoNormal(saldoNormal);
        return account;
    }
}
