package com.projekan.akuntansi.models;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Month;
import java.time.format.TextStyle;
import java.util.Locale;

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
import lombok.Getter;
import lombok.Setter;

/**
 * Satu periode buku, yaitu satu bulan.
 *
 * <p>
 * Periode adalah alat pengendalian: selama masih TERBUKA jurnal boleh masuk,
 * dan setelah TERTUTUP tidak ada lagi jurnal yang bisa ditambahkan ke dalamnya.
 * Tanpa mekanisme ini, laporan Januari masih bisa berubah berbulan-bulan
 * setelah laporan tersebut disajikan.
 */
@Entity
@Getter
@Setter
@Table(name = "periode_akuntansi", uniqueConstraints = @UniqueConstraint(name = "uk_periode_user_tahun_bulan", columnNames = {
        "user_id", "tahun", "bulan" }))
public class PeriodeAkuntansi {

    private static final Locale INDONESIA = new Locale("id", "ID");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private int tahun;

    @Column(nullable = false)
    private int bulan;

    @Enumerated(EnumType.STRING)
    @Column(length = 10, nullable = false)
    private StatusPeriode status = StatusPeriode.TERBUKA;

    private LocalDateTime ditutupPada;

    @Column(length = 60)
    private String ditutupOleh;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    public boolean isTertutup() {
        return status == StatusPeriode.TERTUTUP;
    }

    public LocalDate getTanggalAwal() {
        return LocalDate.of(tahun, bulan, 1);
    }

    public LocalDate getTanggalAkhir() {
        return getTanggalAwal().withDayOfMonth(getTanggalAwal().lengthOfMonth());
    }

    public String getNamaBulan() {
        return Month.of(bulan).getDisplayName(TextStyle.FULL, INDONESIA);
    }

    public String getLabel() {
        return getNamaBulan() + " " + tahun;
    }

    @Override
    public String toString() {
        return "PeriodeAkuntansi{" + getLabel() + ", status=" + status + "}";
    }
}
