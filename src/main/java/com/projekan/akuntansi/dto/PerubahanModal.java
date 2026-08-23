package com.projekan.akuntansi.dto;

import java.math.BigDecimal;

import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Laporan perubahan modal.
 *
 * <p>
 * Laporan ini yang menyambungkan laba rugi dengan neraca: laba bersih periode
 * berjalan menambah modal, dan prive menguranginya. Tanpa laporan ini, laba
 * tidak pernah terlihat berpindah ke ekuitas.
 */
@Getter
public class PerubahanModal {

    private final int tahun;
    private final int bulan;
    private final BigDecimal modalAwal;
    private final BigDecimal labaBersih;
    private final BigDecimal prive;

    public PerubahanModal(int tahun, int bulan, BigDecimal modalAwal,
            BigDecimal labaBersih, BigDecimal prive) {
        this.tahun = tahun;
        this.bulan = bulan;
        this.modalAwal = Uang.normal(modalAwal);
        this.labaBersih = Uang.normal(labaBersih);
        this.prive = Uang.normal(prive);
    }

    public BigDecimal getModalAkhir() {
        return Uang.kurang(Uang.tambah(modalAwal, labaBersih), prive);
    }

    public boolean isLaba() {
        return labaBersih.signum() >= 0;
    }

    public String getIstilahHasil() {
        return isLaba() ? "Laba bersih periode berjalan" : "Rugi bersih periode berjalan";
    }
}
