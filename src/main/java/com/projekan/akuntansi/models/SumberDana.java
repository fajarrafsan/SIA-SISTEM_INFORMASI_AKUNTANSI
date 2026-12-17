package com.projekan.akuntansi.models;

import com.projekan.akuntansi.services.BaganAkunStandar;

/**
 * Asal uang untuk menambah stok barang atau mengisi saldo deposit.
 *
 * <p>
 * Pilihan ini menentukan akun yang dikredit pada jurnalnya: kas toko,
 * utang kepada pemasok, atau uang pribadi pemilik yang dicatat sebagai
 * tambahan modal.
 */
public enum SumberDana {

    KAS("Kas toko", BaganAkunStandar.KAS),
    UTANG("Utang ke pemasok", BaganAkunStandar.UTANG_USAHA),
    MODAL("Uang pribadi pemilik", BaganAkunStandar.MODAL);

    private final String label;
    private final String noReff;

    SumberDana(String label, String noReff) {
        this.label = label;
        this.noReff = noReff;
    }

    public String getLabel() {
        return label;
    }

    /** Nomor akun baku yang dikredit. */
    public String getNoReff() {
        return noReff;
    }
}
