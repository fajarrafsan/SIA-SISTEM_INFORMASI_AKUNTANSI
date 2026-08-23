package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.util.List;

import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Neraca, atau laporan posisi keuangan.
 *
 * <p>
 * Selama periode belum ditutup, laba periode berjalan belum berpindah ke akun
 * modal. Karena itu laba tersebut ditambahkan sebagai komponen ekuitas di
 * laporan ini; bila tidak, neraca tidak akan pernah seimbang sebelum jurnal
 * penutup dijalankan.
 */
@Getter
public class Neraca {

    private final int tahun;
    private final int bulan;
    private final List<SaldoAkun> aset;
    private final List<SaldoAkun> kewajiban;
    private final List<SaldoAkun> ekuitas;
    private final BigDecimal labaBerjalan;
    private final boolean periodeTertutup;

    public Neraca(int tahun, int bulan, List<SaldoAkun> aset, List<SaldoAkun> kewajiban,
            List<SaldoAkun> ekuitas, BigDecimal labaBerjalan, boolean periodeTertutup) {
        this.tahun = tahun;
        this.bulan = bulan;
        this.aset = aset;
        this.kewajiban = kewajiban;
        this.ekuitas = ekuitas;
        this.labaBerjalan = Uang.normal(labaBerjalan);
        this.periodeTertutup = periodeTertutup;
    }

    public BigDecimal getTotalAset() {
        return aset.stream().map(SaldoAkun::getKontribusi).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getTotalKewajiban() {
        return kewajiban.stream().map(SaldoAkun::getKontribusi).reduce(Uang.NOL, Uang::tambah);
    }

    /** Ekuitas dari saldo akun saja, belum termasuk laba periode berjalan. */
    public BigDecimal getTotalEkuitasAkun() {
        return ekuitas.stream().map(SaldoAkun::getKontribusi).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getTotalEkuitas() {
        return Uang.tambah(getTotalEkuitasAkun(), labaBerjalan);
    }

    public BigDecimal getTotalKewajibanDanEkuitas() {
        return Uang.tambah(getTotalKewajiban(), getTotalEkuitas());
    }

    public boolean isSeimbang() {
        return Uang.samaDengan(getTotalAset(), getTotalKewajibanDanEkuitas());
    }

    public BigDecimal getSelisih() {
        return Uang.kurang(getTotalAset(), getTotalKewajibanDanEkuitas());
    }

    /** Laba berjalan hanya perlu ditampilkan terpisah selama periode belum ditutup. */
    public boolean isTampilkanLabaBerjalan() {
        return !periodeTertutup && labaBerjalan.signum() != 0;
    }
}
