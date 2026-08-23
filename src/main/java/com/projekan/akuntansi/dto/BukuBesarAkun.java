package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.util.List;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Buku besar satu akun untuk satu periode.
 *
 * <p>
 * Berisi saldo awal yang dibawa dari periode-periode sebelumnya, seluruh mutasi
 * periode berjalan, dan saldo akhir. Saldo awal inilah yang sebelumnya hilang:
 * tanpa saldo awal, buku besar Februari hanya memperlihatkan mutasi Februari,
 * bukan posisi akun yang sebenarnya.
 */
@Getter
public class BukuBesarAkun {

    private final Account account;
    private final SaldoAkun saldoAwal;
    private final SaldoAkun mutasiPeriode;
    private final SaldoAkun saldoAkhir;
    private final List<BarisBukuBesar> baris;

    public BukuBesarAkun(Account account, SaldoAkun saldoAwal, SaldoAkun mutasiPeriode,
            SaldoAkun saldoAkhir, List<BarisBukuBesar> baris) {
        this.account = account;
        this.saldoAwal = saldoAwal;
        this.mutasiPeriode = mutasiPeriode;
        this.saldoAkhir = saldoAkhir;
        this.baris = baris;
    }

    public BigDecimal getTotalDebitPeriode() {
        return mutasiPeriode.getTotalDebit();
    }

    public BigDecimal getTotalKreditPeriode() {
        return mutasiPeriode.getTotalKredit();
    }

    public BigDecimal getNilaiSaldoAkhir() {
        return saldoAkhir.getSaldo();
    }

    public SaldoNormal getSisiSaldoAkhir() {
        return saldoAkhir.getSisi();
    }

    public boolean isAnomali() {
        return saldoAkhir.isAnomali();
    }

    public boolean isAdaMutasi() {
        return !Uang.samaDengan(getTotalDebitPeriode(), Uang.NOL)
                || !Uang.samaDengan(getTotalKreditPeriode(), Uang.NOL);
    }
}
