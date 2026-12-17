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
 * Pelunasan kasbon (piutang) dari seorang pelanggan.
 *
 * <p>
 * Kasbon dicatat per pelanggan, bukan per faktur: pelanggan warung pulsa
 * lazimnya mencicil total utangnya kapan saja. Sisa kasbon seorang pelanggan
 * adalah total faktur kreditnya yang tidak dibatalkan dikurangi seluruh
 * pembayarannya. Setiap pembayaran menurunkan jurnal Kas pada Piutang Usaha.
 */
@Entity
@Getter
@Setter
@EntityListeners(AuditingEntityListener.class)
@Table(name = "pembayaran_piutang", indexes = {
        @Index(name = "ix_pembayaran_user_tanggal", columnList = "user_id, tanggal"),
        @Index(name = "ix_pembayaran_pelanggan", columnList = "pelanggan_id") })
public class PembayaranPiutang {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "pelanggan_id")
    private Pelanggan pelanggan;

    @Column(nullable = false)
    private LocalDate tanggal;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal jumlah;

    @Column(length = 150)
    private String catatan;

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

    /**
     * Pembayaran yang salah catat tidak dihapus. Jurnalnya dibalik dan
     * jumlahnya tidak lagi mengurangi sisa kasbon, sehingga jejaknya tetap ada.
     */
    @Column(nullable = false)
    private boolean dibatalkan = false;

    private LocalDateTime dibatalkanPada;

    @Column(length = 60)
    private String dibatalkanOleh;

    @Column(length = 150)
    private String alasanBatal;

    @OneToOne
    @JoinColumn(name = "jurnal_batal_id")
    private Jurnal jurnalBatal;
}
