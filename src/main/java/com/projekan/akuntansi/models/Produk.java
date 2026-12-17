package com.projekan.akuntansi.models;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * Barang dagangan.
 *
 * <p>
 * {@link #hargaPokok} disimpan terpisah dari {@link #hargaJual} karena setiap
 * penjualan menimbulkan dua jurnal sekaligus: pengakuan pendapatan sebesar
 * harga jual, dan pengakuan harga pokok penjualan sebesar harga pokok.
 */
@Entity
@Getter
@Setter
@Table(name = "produk", uniqueConstraints = @UniqueConstraint(name = "uk_produk_user_kode", columnNames = {
        "user_id", "kode" }))
public class Produk {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Kode produk tidak boleh kosong.")
    @Size(max = 20, message = "Kode produk maksimal 20 karakter.")
    @Column(length = 20)
    private String kode;

    @NotBlank(message = "Nama produk tidak boleh kosong.")
    @Size(max = 100, message = "Nama produk maksimal 100 karakter.")
    @Column(length = 100)
    private String nama;

    @Size(max = 20, message = "Satuan maksimal 20 karakter.")
    @Column(length = 20)
    private String satuan = "pcs";

    @NotNull(message = "Harga jual tidak boleh kosong.")
    @DecimalMin(value = "0.01", message = "Harga jual harus lebih besar dari nol.")
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal hargaJual;

    @NotNull(message = "Harga pokok tidak boleh kosong.")
    @DecimalMin(value = "0.00", message = "Harga pokok tidak boleh negatif.")
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal hargaPokok;

    /** Hanya bermakna untuk barang fisik; produk elektrik dan jasa selalu bernilai nol. */
    @Min(value = 0, message = "Stok tidak boleh negatif.")
    @Column(nullable = false)
    private int stok;

    @Enumerated(EnumType.STRING)
    @Column(length = 10, nullable = false)
    private JenisProduk jenis = JenisProduk.FISIK;

    /** Pengelompokan bebas, misalnya operator: Telkomsel, XL, PLN, DANA. */
    @Size(max = 40, message = "Kategori maksimal 40 karakter.")
    @Column(length = 40)
    private String kategori;

    /** Produk nonaktif tidak bisa dijual lagi, tetapi riwayat penjualannya tetap utuh. */
    @Column(nullable = false)
    private boolean aktif = true;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    public String getLabel() {
        return kode + " — " + nama;
    }

    public boolean isElektrik() {
        return jenis == JenisProduk.ELEKTRIK;
    }

    /** Hanya barang fisik yang dihitung stoknya per unit. */
    public boolean isBerstok() {
        return jenis == null || jenis == JenisProduk.FISIK;
    }

    @Override
    public String toString() {
        return "Produk{id=" + id + ", kode=" + kode + ", nama=" + nama + ", stok=" + stok + "}";
    }
}
