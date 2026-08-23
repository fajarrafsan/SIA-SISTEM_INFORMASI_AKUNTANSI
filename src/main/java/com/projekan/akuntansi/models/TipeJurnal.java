package com.projekan.akuntansi.models;

/**
 * Jenis jurnal menurut tahapan siklus akuntansi.
 *
 * <p>
 * Pemisahan ini yang memungkinkan neraca saldo sebelum dan sesudah penyesuaian
 * dihitung dari data yang sama: neraca saldo awal hanya menjumlahkan jurnal
 * UMUM, sedangkan neraca saldo disesuaikan menjumlahkan UMUM dan PENYESUAIAN.
 */
public enum TipeJurnal {

    UMUM("Jurnal Umum"),
    PENYESUAIAN("Jurnal Penyesuaian"),
    PENUTUP("Jurnal Penutup");

    private final String label;

    TipeJurnal(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
