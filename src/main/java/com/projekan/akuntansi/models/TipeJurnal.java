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

    UMUM("Jurnal Umum", "JU"),
    PENYESUAIAN("Jurnal Penyesuaian", "JP"),
    PENUTUP("Jurnal Penutup", "JT");

    private final String label;
    private final String kodeBukti;

    TipeJurnal(String label, String kodeBukti) {
        this.label = label;
        this.kodeBukti = kodeBukti;
    }

    public String getLabel() {
        return label;
    }

    public String getKodeBukti() {
        return kodeBukti;
    }
}
