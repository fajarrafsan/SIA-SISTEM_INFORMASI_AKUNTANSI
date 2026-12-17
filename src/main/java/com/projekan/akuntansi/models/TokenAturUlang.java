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
 * Tautan sekali pakai untuk membuat password baru.
 *
 * <p>
 * Yang disimpan hanya sidik (SHA-256) tokennya. Orang yang bisa membaca basis
 * data tidak bisa memakainya untuk mengambil alih akun.
 */
@Entity
@Getter
@Setter
@Table(name = "token_atur_ulang")
public class TokenAturUlang {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String sidik;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Instant kadaluarsa;

    public boolean sudahKadaluarsa() {
        return Instant.now().isAfter(kadaluarsa);
    }
}
