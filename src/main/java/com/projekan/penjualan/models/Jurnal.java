package com.projekan.penjualan.models;


import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Entity
@Data
public class Jurnal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    @NotNull(message = "Tanggal jurnal tidak boleh kosong.")
    @DateTimeFormat(pattern = "yyyy-MM-dd")
    private LocalDate tanggal;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @OneToMany(mappedBy = "jurnal", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<JurnalUmum> jurnalUmum;

    @Override
    public String toString() {
        return "Jurnal{" +
                "id=" + id +
                // Jangan panggil toString() pada jurnalUmums
                ", jurnalUmumCount=" + (jurnalUmum != null ? jurnalUmum.size() : 0) + // Hanya ambil jumlah
                '}';
    }
}
