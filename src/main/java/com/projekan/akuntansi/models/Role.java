package com.projekan.akuntansi.models;

/**
 * Peran pengguna, dasar pemisahan tugas (segregation of duties).
 *
 * <p>
 * STAF boleh mencatat jurnal, tetapi hanya MANAJER yang boleh memposting,
 * membalik jurnal, dan menutup periode. Pemisahan ini merupakan pengendalian
 * internal paling dasar dalam sistem informasi akuntansi: orang yang mencatat
 * tidak boleh sekaligus menjadi orang yang mengesahkan.
 */
public enum Role {

    STAF("Staf Akuntansi"),
    MANAJER("Manajer Keuangan");

    private final String label;

    Role(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    public String asAuthority() {
        return "ROLE_" + name();
    }
}
