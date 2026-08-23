package com.projekan.akuntansi.dto;

import java.math.BigDecimal;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Saldo sebuah akun pada satu titik waktu.
 *
 * <p>
 * Sisi penempatan saldo ditentukan oleh saldo normal akun, bukan oleh tanda
 * hasil pengurangan. Bila saldo akhirnya justru berada di sisi yang berlawanan
 * dengan saldo normalnya — misalnya Kas yang bersaldo kredit — akun ditandai
 * sebagai anomali, karena kondisi itu hampir selalu berarti ada kesalahan
 * pencatatan yang perlu ditelusuri, bukan sesuatu yang boleh disajikan diam-diam.
 */
@Getter
public class SaldoAkun {

    private final Account account;
    private final BigDecimal totalDebit;
    private final BigDecimal totalKredit;

    public SaldoAkun(Account account, BigDecimal totalDebit, BigDecimal totalKredit) {
        this.account = account;
        this.totalDebit = Uang.normal(totalDebit);
        this.totalKredit = Uang.normal(totalKredit);
    }

    public static SaldoAkun kosong(Account account) {
        return new SaldoAkun(account, Uang.NOL, Uang.NOL);
    }

    /** Selisih mutasi, bertanda positif bila condong ke debit. */
    public BigDecimal getSelisih() {
        return Uang.kurang(totalDebit, totalKredit);
    }

    /** Sisi tempat saldo akun ini sebenarnya berada. */
    public SaldoNormal getSisi() {
        BigDecimal selisih = getSelisih();
        if (selisih.signum() == 0) {
            return account.getSaldoNormal();
        }
        return selisih.signum() > 0 ? SaldoNormal.DEBIT : SaldoNormal.KREDIT;
    }

    /** Besaran saldo tanpa tanda; sisinya dibaca dari {@link #getSisi()}. */
    public BigDecimal getSaldo() {
        return Uang.mutlak(getSelisih());
    }

    /**
     * Saldo dinyatakan menurut saldo normalnya: bernilai negatif bila akun
     * bersaldo di sisi yang berlawanan. Dipakai laporan laba rugi dan neraca,
     * yang menyajikan nilai apa adanya termasuk ketika negatif.
     */
    public BigDecimal getSaldoNormalisasi() {
        BigDecimal selisih = getSelisih();
        return account.getSaldoNormal() == SaldoNormal.DEBIT ? selisih : selisih.negate();
    }

    /**
     * Saldo dinyatakan menurut saldo normal <em>tipe</em> akunnya, bukan saldo
     * normal akun itu sendiri. Akibatnya akun kontra otomatis menjadi pengurang:
     * Retur Penjualan mengurangi total pendapatan, Akumulasi Penyusutan
     * mengurangi total aset, dan Prive mengurangi ekuitas — tanpa perlu satu pun
     * pengecualian yang ditulis khusus di kode laporan.
     */
    public BigDecimal getKontribusi() {
        BigDecimal selisih = getSelisih();
        return account.getTipeAkun().saldoNormalUmum() == SaldoNormal.DEBIT ? selisih : selisih.negate();
    }

    public BigDecimal getNilaiDebit() {
        return getSisi() == SaldoNormal.DEBIT ? getSaldo() : Uang.NOL;
    }

    public BigDecimal getNilaiKredit() {
        return getSisi() == SaldoNormal.KREDIT ? getSaldo() : Uang.NOL;
    }

    public boolean isNol() {
        return getSaldo().signum() == 0;
    }

    /** Saldo berada di sisi yang berlawanan dengan saldo normal akun. */
    public boolean isAnomali() {
        return !isNol() && getSisi() != account.getSaldoNormal();
    }

    public boolean isAdaMutasi() {
        return totalDebit.signum() != 0 || totalKredit.signum() != 0;
    }
}
