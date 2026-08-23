package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.util.List;

import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Neraca saldo untuk satu periode.
 *
 * <p>
 * Dipakai untuk tiga sajian sekaligus — sebelum penyesuaian, setelah
 * penyesuaian, dan setelah penutupan — yang dibedakan hanya oleh jenis jurnal
 * yang ikut dijumlahkan.
 */
@Getter
public class NeracaSaldo {

    private final String judul;
    private final int tahun;
    private final int bulan;
    private final List<SaldoAkun> saldoAkun;

    public NeracaSaldo(String judul, int tahun, int bulan, List<SaldoAkun> saldoAkun) {
        this.judul = judul;
        this.tahun = tahun;
        this.bulan = bulan;
        this.saldoAkun = saldoAkun;
    }

    public BigDecimal getTotalDebit() {
        return saldoAkun.stream().map(SaldoAkun::getNilaiDebit).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getTotalKredit() {
        return saldoAkun.stream().map(SaldoAkun::getNilaiKredit).reduce(Uang.NOL, Uang::tambah);
    }

    public boolean isSeimbang() {
        return Uang.samaDengan(getTotalDebit(), getTotalKredit());
    }

    public BigDecimal getSelisih() {
        return Uang.kurang(getTotalDebit(), getTotalKredit());
    }

    /** Akun yang saldonya berlawanan dengan saldo normalnya. */
    public List<SaldoAkun> getAnomali() {
        return saldoAkun.stream().filter(SaldoAkun::isAnomali).toList();
    }

    public boolean isAdaAnomali() {
        return !getAnomali().isEmpty();
    }
}
