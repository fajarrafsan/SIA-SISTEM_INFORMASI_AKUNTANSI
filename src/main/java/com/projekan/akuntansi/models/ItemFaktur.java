package com.projekan.akuntansi.models;

import java.math.BigDecimal;

import com.projekan.akuntansi.util.Uang;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/**
 * Satu baris barang pada faktur penjualan.
 *
 * <p>
 * Harga jual dan harga pokok disalin ke baris ini saat faktur dibuat, bukan
 * dibaca ulang dari master produk saat laporan disusun. Penyalinan itu disengaja:
 * faktur yang sudah terbit harus tetap menunjukkan harga yang berlaku pada saat
 * transaksi, meskipun harga produk berubah di kemudian hari.
 */
@Entity
@Getter
@Setter
@Table(name = "item_faktur", indexes = @Index(name = "ix_item_faktur_faktur", columnList = "faktur_id"))
public class ItemFaktur {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "faktur_id")
    private FakturPenjualan faktur;

    @ManyToOne(optional = false)
    @JoinColumn(name = "produk_id")
    private Produk produk;

    @Min(value = 1, message = "Kuantitas minimal 1.")
    @Column(nullable = false)
    private int kuantitas;

    @NotNull
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal hargaJual;

    @NotNull
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal hargaPokok;

    public BigDecimal getSubtotal() {
        return Uang.kali(hargaJual, BigDecimal.valueOf(kuantitas));
    }

    public BigDecimal getSubtotalPokok() {
        return Uang.kali(hargaPokok, BigDecimal.valueOf(kuantitas));
    }

    @Override
    public String toString() {
        return "ItemFaktur{id=" + id + ", produk=" + (produk != null ? produk.getKode() : null)
                + ", kuantitas=" + kuantitas + "}";
    }
}
