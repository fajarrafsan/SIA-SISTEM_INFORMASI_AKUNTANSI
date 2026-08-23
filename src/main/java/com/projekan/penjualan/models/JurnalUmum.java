package com.projekan.penjualan.models;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
@Entity
public class JurnalUmum {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @NotNull(message = "Jenis saldo harus dipilih.")
    @Column(nullable = false)
    private JenisSaldo jenisSaldo;

    // @DecimalMin(value = "0.00", message = "Saldo tidak boleh kurang dari 0")
    // @Digits(integer = 10, fraction = 2, message = "Saldo harus memiliki maksimal 10 digit dengan 2 desimal")
    private Double saldo;

    @ManyToOne
    @JoinColumn(name = "id_jurnal")
    @JsonIgnore // Tambahkan ini untuk menghindari siklus
    private Jurnal jurnal;

    @ManyToOne
    @JoinColumn(name = "account_id")
    private Account account;

    @Override
    public String toString() {
        return "JurnalUmum{" +
                "id=" + id +
                ", jenisSaldo=" + jenisSaldo +
                ", saldo=" + saldo +
                ", jurnalId=" + (jurnal != null ? jurnal.getId() : null) + // Ambil ID jurnal
                ", accountId=" + (account != null ? account.getId() : null) + // Ambil ID account
                '}';
    }
}
