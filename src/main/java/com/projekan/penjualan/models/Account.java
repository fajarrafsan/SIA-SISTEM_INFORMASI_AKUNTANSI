package com.projekan.penjualan.models;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Entity
@Data
public class Account {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "No Reff tidak boleh kosong.")
    @Size(max = 10, message = "No Reff tidak boleh lebih dari 10 karakter.")
    private String noReff;

    @NotBlank(message = "Nama Reff tidak boleh kosong.")
    @Size(max = 50, message = "Nama Reff tidak boleh lebih dari 50 karakter.")
    private String namaReff;

    @Size(max = 200, message = "Keterangan tidak boleh lebih dari 200 karakter.")
    private String keterangan;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

}
