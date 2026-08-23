package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.util.List;

import com.projekan.akuntansi.util.Uang;

import lombok.Getter;

/**
 * Laporan laba rugi satu periode, disajikan bertingkat.
 *
 * <p>
 * Nilai negatif tidak dipaksa menjadi nol. Pendapatan yang bersaldo debit atau
 * beban yang bersaldo kredit tetap ditampilkan apa adanya, karena kondisi itu
 * merupakan petunjuk adanya retur, jurnal koreksi, atau salah pencatatan yang
 * justru perlu terlihat.
 */
@Getter
public class LabaRugi {

    private final int tahun;
    private final int bulan;
    private final List<SaldoAkun> pendapatan;
    private final List<SaldoAkun> beban;

    public LabaRugi(int tahun, int bulan, List<SaldoAkun> pendapatan, List<SaldoAkun> beban) {
        this.tahun = tahun;
        this.bulan = bulan;
        this.pendapatan = pendapatan;
        this.beban = beban;
    }

    public BigDecimal getTotalPendapatan() {
        return pendapatan.stream().map(SaldoAkun::getKontribusi).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getTotalBeban() {
        return beban.stream().map(SaldoAkun::getKontribusi).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getLabaBersih() {
        return Uang.kurang(getTotalPendapatan(), getTotalBeban());
    }

    public boolean isLaba() {
        return getLabaBersih().signum() >= 0;
    }

    public String getIstilahHasil() {
        return isLaba() ? "Laba Bersih" : "Rugi Bersih";
    }

    public boolean isKosong() {
        return pendapatan.isEmpty() && beban.isEmpty();
    }
}
