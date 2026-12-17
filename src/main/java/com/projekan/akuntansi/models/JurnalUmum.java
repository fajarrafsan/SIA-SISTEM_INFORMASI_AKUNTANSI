package com.projekan.akuntansi.models;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.projekan.akuntansi.util.Uang;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/**
 * Satu baris di dalam sebuah jurnal: satu akun, satu sisi, satu nilai.
 *
 * <p>
 * Baris tidak pernah berdiri sendiri. Baris selalu menjadi bagian dari sebuah
 * {@link Jurnal}, dan sebuah jurnal baru sah bila total nilai baris di sisi
 * debit sama persis dengan total di sisi kredit.
 */
@Entity
@Getter
@Setter
@Table(name = "jurnal_umum", indexes = {
        @Index(name = "ix_jurnal_umum_jurnal", columnList = "id_jurnal"),
        @Index(name = "ix_jurnal_umum_akun", columnList = "account_id") })
public class JurnalUmum {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @NotNull(message = "Jenis saldo harus dipilih.")
    @Column(nullable = false)
    private JenisSaldo jenisSaldo;

    @NotNull(message = "Nominal tidak boleh kosong.")
    @DecimalMin(value = "0.01", message = "Nominal harus lebih besar dari nol.")
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal nominal;

    @ManyToOne
    @JoinColumn(name = "id_jurnal")
    @JsonIgnore
    private Jurnal jurnal;

    @ManyToOne(optional = false)
    @JoinColumn(name = "account_id")
    private Account account;

    public boolean isDebit() {
        return jenisSaldo == JenisSaldo.DEBIT;
    }

    public boolean isKredit() {
        return jenisSaldo == JenisSaldo.KREDIT;
    }

    /** Nilai baris bila berada di sisi debit, selain itu nol. */
    public BigDecimal getDebit() {
        return isDebit() ? Uang.normal(nominal) : Uang.NOL;
    }

    /** Nilai baris bila berada di sisi kredit, selain itu nol. */
    public BigDecimal getKredit() {
        return isKredit() ? Uang.normal(nominal) : Uang.NOL;
    }

    @Override
    public String toString() {
        return "JurnalUmum{id=" + id + ", jenisSaldo=" + jenisSaldo + ", nominal=" + nominal
                + ", jurnalId=" + (jurnal != null ? jurnal.getId() : null)
                + ", accountId=" + (account != null ? account.getId() : null) + "}";
    }
}
