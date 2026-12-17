package com.projekan.akuntansi.models;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import org.springframework.format.annotation.DateTimeFormat;

import com.projekan.akuntansi.util.Uang;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/**
 * Satu transaksi yang dicatat, bukan satu hari pembukuan.
 *
 * <p>
 * Sebelumnya jurnal dikelompokkan berdasarkan tanggal, sehingga semua transaksi
 * pada hari yang sama melebur menjadi satu dan pasangan debit-kredit tiap
 * transaksi tidak lagi dapat dikenali. Sekarang setiap transaksi memiliki
 * entitas sendiri, lengkap dengan nomor bukti dan keterangan, sehingga dapat
 * ditelusuri, dibalik, dan disajikan sebagai satu entri jurnal yang utuh.
 */
@Entity
@Getter
@Setter
@EntityListeners(AuditingEntityListener.class)
@Table(name = "jurnal", uniqueConstraints = @UniqueConstraint(name = "uk_jurnal_user_no_bukti", columnNames = {
        "user_id", "no_bukti" }), indexes = {
                @Index(name = "ix_jurnal_user_tanggal", columnList = "user_id, tanggal"),
                @Index(name = "ix_jurnal_asal", columnList = "jurnal_asal_id") })
public class Jurnal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    @NotNull(message = "Tanggal jurnal tidak boleh kosong.")
    @DateTimeFormat(pattern = "yyyy-MM-dd")
    private LocalDate tanggal;

    /** Nomor bukti otomatis, contoh: {@code JU-2026-08-0001}. */
    @Column(name = "no_bukti", length = 30)
    private String noBukti;

    @Column(length = 200)
    private String keterangan;

    @Enumerated(EnumType.STRING)
    @Column(length = 20, nullable = false)
    private TipeJurnal tipe = TipeJurnal.UMUM;

    @Enumerated(EnumType.STRING)
    @Column(length = 10, nullable = false)
    private StatusJurnal status = StatusJurnal.DRAFT;

    /** Diisi bila jurnal ini merupakan pembalik dari jurnal lain. */
    @ManyToOne
    @JoinColumn(name = "jurnal_asal_id")
    private Jurnal jurnalAsal;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @OneToMany(mappedBy = "jurnal", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<JurnalUmum> baris = new ArrayList<>();

    @CreatedDate
    private LocalDateTime dibuatPada;

    @LastModifiedDate
    private LocalDateTime diubahPada;

    @CreatedBy
    @Column(length = 60)
    private String dibuatOleh;

    public void tambahBaris(JurnalUmum b) {
        b.setJurnal(this);
        baris.add(b);
    }

    public BigDecimal getTotalDebit() {
        return baris.stream().map(JurnalUmum::getDebit).reduce(Uang.NOL, Uang::tambah);
    }

    public BigDecimal getTotalKredit() {
        return baris.stream().map(JurnalUmum::getKredit).reduce(Uang.NOL, Uang::tambah);
    }

    public boolean isSeimbang() {
        return Uang.samaDengan(getTotalDebit(), getTotalKredit());
    }

    public BigDecimal getSelisih() {
        return Uang.kurang(getTotalDebit(), getTotalKredit());
    }

    public boolean isPosted() {
        return status == StatusJurnal.POSTED;
    }

    public boolean isPembalik() {
        return jurnalAsal != null;
    }

    @Override
    public String toString() {
        return "Jurnal{id=" + id + ", noBukti=" + noBukti + ", tanggal=" + tanggal
                + ", tipe=" + tipe + ", status=" + status + ", jumlahBaris=" + baris.size() + "}";
    }
}
