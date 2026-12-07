package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/** Satu baris pada buku besar sebuah akun, lengkap dengan saldo berjalannya. */
@Getter
public class BarisBukuBesar {

    private final LocalDate tanggal;
    private final Long jurnalId;
    private final String noBukti;
    private final String keterangan;
    private final BigDecimal debit;
    private final BigDecimal kredit;
    private final BigDecimal saldoBerjalan;
    private final SaldoNormal sisiSaldo;
    private final boolean saldoAwal;

    public BarisBukuBesar(LocalDate tanggal, Long jurnalId, String noBukti, String keterangan,
            BigDecimal debit, BigDecimal kredit,
            BigDecimal saldoBerjalan, SaldoNormal sisiSaldo, boolean saldoAwal) {
        this.tanggal = tanggal;
        this.jurnalId = jurnalId;
        this.noBukti = noBukti;
        this.keterangan = keterangan;
        this.debit = Uang.normal(debit);
        this.kredit = Uang.normal(kredit);
        this.saldoBerjalan = Uang.normal(saldoBerjalan);
        this.sisiSaldo = sisiSaldo;
        this.saldoAwal = saldoAwal;
    }

    public boolean isAdaDebit() {
        return debit.signum() != 0;
    }

    public boolean isAdaKredit() {
        return kredit.signum() != 0;
    }

    public BigDecimal getSaldoDebit() {
        return sisiSaldo == SaldoNormal.DEBIT ? saldoBerjalan : Uang.NOL;
    }

    public BigDecimal getSaldoKredit() {
        return sisiSaldo == SaldoNormal.KREDIT ? saldoBerjalan : Uang.NOL;
    }
}
