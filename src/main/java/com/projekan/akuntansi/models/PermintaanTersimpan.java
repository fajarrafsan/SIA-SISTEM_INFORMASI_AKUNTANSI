package com.projekan.akuntansi.models;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
 * Jejak satu permintaan simpan yang sudah berhasil, dikenali dari kunci acak
 * buatan aplikasi. Bila permintaan yang sama dikirim ulang karena jawabannya
 * hilang di jalan, catatannya tidak dibuat dua kali.
 */
@Entity
@Getter
@Setter
@Table(name = "permintaan_tersimpan", uniqueConstraints = @UniqueConstraint(name = "uk_permintaan_user_kunci", columnNames = {
        "user_id", "kunci" }))
public class PermintaanTersimpan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(length = 64, nullable = false)
    private String kunci;

    /** Macam catatan, misalnya FAKTUR atau DEPOSIT. */
    @Column(length = 30, nullable = false)
    private String jenis;

    /** Sidik jari isi permintaan, untuk mengenali kunci yang dipakai ulang dengan isi lain. */
    @Column(length = 64, nullable = false)
    private String sidik;

    @Column(name = "hasil_id", nullable = false)
    private Long hasilId;

    @Column(name = "dibuat_pada", nullable = false)
    private Instant dibuatPada;
}
