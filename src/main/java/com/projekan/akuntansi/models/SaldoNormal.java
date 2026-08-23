package com.projekan.akuntansi.models;

/**
 * Sisi tempat saldo sebuah akun seharusnya berada.
 *
 * <p>
 * Dipakai untuk menentukan penempatan kolom di neraca saldo, arah perhitungan
 * saldo berjalan di buku besar, dan untuk menandai saldo yang tidak wajar
 * (misalnya akun Kas yang bersaldo kredit).
 */
public enum SaldoNormal {

    DEBIT("Debit"),
    KREDIT("Kredit");

    private final String label;

    SaldoNormal(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    public JenisSaldo asJenisSaldo() {
        return this == DEBIT ? JenisSaldo.DEBIT : JenisSaldo.KREDIT;
    }

    public SaldoNormal lawan() {
        return this == DEBIT ? KREDIT : DEBIT;
    }
}
