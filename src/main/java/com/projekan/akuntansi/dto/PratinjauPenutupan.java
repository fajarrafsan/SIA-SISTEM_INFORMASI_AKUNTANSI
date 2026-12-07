package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.util.List;

import com.projekan.akuntansi.models.Jurnal;

import lombok.Getter;

/**
 * Ringkasan keadaan sebuah periode sebelum ditutup.
 *
 * <p>
 * Penutupan buku adalah langkah yang tidak boleh dijalankan sambil menebak.
 * Ringkasan ini memperlihatkan apa yang akan terjadi dan apa yang masih
 * menghalangi, sebelum pengguna menekan tombol tutup.
 */
@Getter
public class PratinjauPenutupan {

    private final int tahun;
    private final int bulan;
    private final boolean sudahTertutup;
    private final long jumlahDraft;
    private final NeracaSaldo neracaSaldo;
    private final LabaRugi labaRugi;
    private final BigDecimal prive;
    private final List<String> penghalang;
    private final List<Jurnal> jurnalPenutup;

    public PratinjauPenutupan(int tahun, int bulan, boolean sudahTertutup, long jumlahDraft,
            NeracaSaldo neracaSaldo, LabaRugi labaRugi, BigDecimal prive, List<String> penghalang,
            List<Jurnal> jurnalPenutup) {
        this.tahun = tahun;
        this.bulan = bulan;
        this.sudahTertutup = sudahTertutup;
        this.jumlahDraft = jumlahDraft;
        this.neracaSaldo = neracaSaldo;
        this.labaRugi = labaRugi;
        this.prive = prive;
        this.penghalang = penghalang;
        this.jurnalPenutup = jurnalPenutup;
    }

    public boolean isBisaDitutup() {
        return penghalang.isEmpty();
    }

    public boolean isAdaPenghalang() {
        return !penghalang.isEmpty();
    }
}
