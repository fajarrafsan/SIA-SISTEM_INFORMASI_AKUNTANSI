package com.projekan.akuntansi.models;

/**
 * Cara pembayaran sebuah faktur penjualan.
 *
 * <p>
 * Pilihan ini menentukan akun yang didebit saat faktur dijurnal: penjualan
 * tunai mendebit Kas, sedangkan penjualan kredit mendebit Piutang Usaha.
 */
public enum CaraBayar {

    TUNAI("Tunai"),
    KREDIT("Kredit");

    private final String label;

    CaraBayar(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
