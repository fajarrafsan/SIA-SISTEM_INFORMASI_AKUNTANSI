package com.projekan.akuntansi.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
@Table(name = "pelanggan", uniqueConstraints = @UniqueConstraint(name = "uk_pelanggan_user_kode", columnNames = {
        "user_id", "kode" }))
public class Pelanggan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Kode pelanggan tidak boleh kosong.")
    @Size(max = 20, message = "Kode pelanggan maksimal 20 karakter.")
    @Column(length = 20)
    private String kode;

    @NotBlank(message = "Nama pelanggan tidak boleh kosong.")
    @Size(max = 100, message = "Nama pelanggan maksimal 100 karakter.")
    @Column(length = 100)
    private String nama;

    @Size(max = 200, message = "Alamat maksimal 200 karakter.")
    @Column(length = 200)
    private String alamat;

    @Size(max = 30, message = "Telepon maksimal 30 karakter.")
    @Column(length = 30)
    private String telepon;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    public String getLabel() {
        return kode + " — " + nama;
    }

    @Override
    public String toString() {
        return "Pelanggan{id=" + id + ", kode=" + kode + ", nama=" + nama + "}";
    }
}
