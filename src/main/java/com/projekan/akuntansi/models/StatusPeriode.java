package com.projekan.akuntansi.models;

/**
 * Status sebuah periode akuntansi (satu bulan buku).
 *
 * <p>
 * Periode yang sudah TERTUTUP menolak jurnal baru maupun perubahan jurnal
 * lama, sehingga laporan yang sudah terbit tidak dapat berubah diam-diam.
 */
public enum StatusPeriode {

    TERBUKA("Terbuka"),
    TERTUTUP("Tertutup");

    private final String label;

    StatusPeriode(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
