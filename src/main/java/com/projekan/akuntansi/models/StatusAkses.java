package com.projekan.akuntansi.models;

/**
 * Boleh tidaknya sebuah akun membuka pembukuan.
 *
 * <p>
 * Siapa pun bisa mengisi formulir pendaftaran, jadi akun baru belum boleh
 * melihat apa-apa sampai manajer menyetujuinya.
 */
public enum StatusAkses {

    MENUNGGU("Menunggu persetujuan"),
    AKTIF("Aktif"),
    DICABUT("Akses dicabut");

    private final String label;

    StatusAkses(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
