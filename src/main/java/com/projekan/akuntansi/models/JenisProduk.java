package com.projekan.akuntansi.models;

/**
 * Cara sebuah produk mengurangi persediaan saat terjual.
 *
 * <p>
 * Barang fisik (kartu perdana, voucher fisik, aksesoris) dihitung per unit.
 * Produk elektrik (pulsa, paket data, token listrik, saldo e-wallet) tidak punya
 * stok per unit: setiap penjualan memotong saldo deposit di server pulsa
 * sebesar harga modalnya. Jasa (biaya admin, isi lagu, servis ringan) tidak
 * punya stok maupun harga modal.
 */
public enum JenisProduk {

    FISIK("Barang fisik"),
    ELEKTRIK("Elektrik (saldo deposit)"),
    JASA("Jasa");

    private final String label;

    JenisProduk(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
