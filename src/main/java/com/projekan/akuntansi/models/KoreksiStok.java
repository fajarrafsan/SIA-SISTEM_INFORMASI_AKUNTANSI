package com.projekan.akuntansi.models;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * Penyesuaian stok di luar penjualan dan tambah stok, misalnya barang rusak,
 * hilang, atau hasil hitung ulang. Koreksi tidak pernah diubah atau dihapus;
 * yang keliru diperbaiki dengan koreksi berikutnya, sehingga jejaknya tetap ada.
 */
@Entity
@Getter
@Setter
@EntityListeners(AuditingEntityListener.class)
@Table(name = "koreksi_stok", indexes = {
        @Index(name = "ix_koreksi_user_tanggal", columnList = "user_id, tanggal"),
        @Index(name = "ix_koreksi_produk", columnList = "produk_id") })
public class KoreksiStok {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "produk_id")
    private Produk produk;

    @Column(nullable = false)
    private LocalDate tanggal;

    @Column(nullable = false)
    private int stokLama;

    @Column(nullable = false)
    private int stokBaru;

    @Enumerated(EnumType.STRING)
    @Column(length = 20, nullable = false)
    private AlasanKoreksi alasan;

    /** Selisihnya dikali harga modal saat itu; selalu positif. */
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal nilai;

    @Column(length = 100)
    private String catatan;

    /** Kosong bila harga modal produknya nol, karena tidak ada nilai yang dijurnal. */
    @OneToOne
    @JoinColumn(name = "jurnal_id")
    private Jurnal jurnal;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @CreatedDate
    private LocalDateTime dibuatPada;

    @CreatedBy
    @Column(length = 60)
    private String dibuatOleh;

    public int getSelisih() {
        return stokBaru - stokLama;
    }
}
