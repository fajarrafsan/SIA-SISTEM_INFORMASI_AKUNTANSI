package com.projekan.akuntansi.models;

/** Sebab stok tercatat berbeda dari barang yang sebenarnya ada. */
public enum AlasanKoreksi {

    RUSAK("Rusak"),
    HILANG("Hilang"),
    SALAH_HITUNG("Hasil hitung ulang"),
    /** Salah mengisi jumlah di Tambah stok; barangnya tidak pernah ada, jadi bukan kerugian. */
    SALAH_CATAT("Salah catat tambah stok");

    private final String label;

    AlasanKoreksi(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
