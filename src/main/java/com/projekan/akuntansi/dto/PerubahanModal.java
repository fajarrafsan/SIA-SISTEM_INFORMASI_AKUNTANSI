package com.projekan.akuntansi.dto;

import java.math.BigDecimal;

import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Laporan perubahan modal.
 *
 * <p>
 * Laporan ini yang menyambungkan laba rugi dengan neraca: setoran pemilik dan
 * laba bersih periode berjalan menambah modal, sedangkan prive menguranginya.
 * Modal akhirnya selalu sama dengan total ekuitas pada neraca periode yang sama.
 */
@Getter
public class PerubahanModal {

    private final int tahun;
    private final int bulan;
    private final BigDecimal modalAwal;
    /** Setoran pemilik dalam periode; negatif bila modal justru ditarik langsung. */
    private final BigDecimal setoranModal;
    private final BigDecimal labaBersih;
    private final BigDecimal prive;

    public PerubahanModal(int tahun, int bulan, BigDecimal modalAwal, BigDecimal setoranModal,
            BigDecimal labaBersih, BigDecimal prive) {
        this.tahun = tahun;
        this.bulan = bulan;
        this.modalAwal = Uang.normal(modalAwal);
        this.setoranModal = Uang.normal(setoranModal);
        this.labaBersih = Uang.normal(labaBersih);
        this.prive = Uang.normal(prive);
    }

    public BigDecimal getModalAkhir() {
        return Uang.kurang(Uang.tambah(Uang.tambah(modalAwal, setoranModal), labaBersih), prive);
    }

    public boolean isLaba() {
        return labaBersih.signum() >= 0;
    }

    public String getIstilahSetoran() {
        return setoranModal.signum() >= 0 ? "Setoran modal pemilik" : "Pengurangan modal pemilik";
    }

    public String getIstilahHasil() {
        return isLaba() ? "Laba bersih periode berjalan" : "Rugi bersih periode berjalan";
    }
}
