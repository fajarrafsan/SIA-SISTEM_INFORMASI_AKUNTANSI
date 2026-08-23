package com.projekan.akuntansi.models;

/**
 * Status posting sebuah jurnal.
 *
 * <p>
 * Hanya jurnal berstatus {@link #POSTED} yang ikut diperhitungkan di buku
 * besar, neraca saldo, dan laporan keuangan. Jurnal DRAFT tersimpan tetapi
 * belum memengaruhi angka apa pun, sehingga entri yang masih diragukan tidak
 * mencemari laporan.
 */
public enum StatusJurnal {

    DRAFT("Draft"),
    POSTED("Diposting");

    private final String label;

    StatusJurnal(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
