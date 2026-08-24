package com.projekan.akuntansi.models;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * Tautan satu kali untuk verifikasi email saat pendaftaran.
 *
 * <p>
 * Setiap pendaftaran menghasilkan satu token acak (UUID) yang dikirim ke email
 * pengguna dan kedaluwarsa dalam 24 jam. Token dipakai sekali lalu dihapus,
 * sehingga tidak bisa diputar ulang atau ditukar antarpengguna.
 */
@Entity
@Getter
@Setter
@Table(name = "token_verifikasi")
public class TokenVerifikasi {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String token;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Instant kadaluarsa;

    public boolean sudahKadaluarsa() {
        return Instant.now().isAfter(kadaluarsa);
    }
}
