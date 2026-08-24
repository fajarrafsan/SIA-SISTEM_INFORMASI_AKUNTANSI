package com.projekan.akuntansi.services;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

/**
 * Pembuat dan pemeriksa token JWT untuk sesi masuk.
 *
 * <p>
 * Token memuat username sebagai subjek dan peran sebagai klaim, ditandatangani
 * HMAC-SHA256 dengan kunci rahasia. Hasilnya disimpan pada cookie HttpOnly,
 * sehingga tidak dapat dibaca skrip di browser. Masa berlaku singkat (bawaan
 * 24 jam) membuat token yang bocor cepat kehilangan nilainya.
 */
@Service
public class JwtService {

    private final SecretKey kunci;
    private final long masaBerlakuDetik;

    public JwtService(
            @Value("${app.jwt.secret}") String rahasia,
            @Value("${app.jwt.expirasi-jam:24}") long expirasiJam) {
        this.kunci = Keys.hmacShaKeyFor(rahasia.getBytes(StandardCharsets.UTF_8));
        this.masaBerlakuDetik = expirasiJam * 3600;
    }

    /** Membuat token login untuk pengguna dengan perannya. */
    public String buatToken(String username, String role) {
        Date sekarang = new Date();
        return Jwts.builder()
                .subject(username)
                .claim("role", role)
                .issuedAt(sekarang)
                .expiration(new Date(sekarang.getTime() + masaBerlakuDetik * 1000))
                .signWith(kunci)
                .compact();
    }

    /**
     * Memeriksa tanda tangan dan kedaluwarsa token, lalu mengembalikan klaimnya.
     * Melempar {@link JwtException} bila token rusak, dipalsukan, atau basi.
     */
    public Claims validasi(String token) throws JwtException {
        return Jwts.parser()
                .verifyWith(kunci)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
