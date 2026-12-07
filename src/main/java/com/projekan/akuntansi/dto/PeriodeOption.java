package com.projekan.akuntansi.dto;

import java.time.Month;
import java.time.format.TextStyle;
import java.util.Locale;

import com.projekan.akuntansi.models.StatusPeriode;

import lombok.Getter;

/** Satu pilihan periode pada dropdown dan daftar arsip. */
@Getter
public class PeriodeOption {

    private static final Locale INDONESIA = new Locale("id", "ID");

    private final int tahun;
    private final int bulan;
    private final long jumlahJurnal;
    private final long jumlahDraf;
    private final StatusPeriode status;

    public PeriodeOption(int tahun, int bulan, long jumlahJurnal, long jumlahDraf, StatusPeriode status) {
        this.tahun = tahun;
        this.bulan = bulan;
        this.jumlahJurnal = jumlahJurnal;
        this.jumlahDraf = jumlahDraf;
        this.status = status;
    }

    public String getNamaBulan() {
        return Month.of(bulan).getDisplayName(TextStyle.FULL, INDONESIA);
    }

    public String getLabel() {
        return getNamaBulan() + " " + tahun;
    }

    public boolean isTertutup() {
        return status == StatusPeriode.TERTUTUP;
    }
}
