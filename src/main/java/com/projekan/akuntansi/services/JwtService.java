package com.projekan.akuntansi.services;

import java.time.Duration;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.projekan.akuntansi.models.User;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

/**
 * Pembuat dan pemeriksa token JWT untuk sesi masuk.
 *
 * <p>
 * Token memuat username sebagai subjek, peran, dan nomor sesi akun,
 * ditandatangani HMAC-SHA256 dengan kunci rahasia. Di web, token disimpan pada
 * cookie HttpOnly yang diperpanjang selama halamannya dipakai. Di aplikasi HP
 * masa berlakunya lebih panjang supaya kasir tidak terlempar keluar di tengah
 * transaksi.
 *
 * <p>
 * Token tetap bisa dimatikan sebelum habis: status akses dan nomor sesi dibaca
 * ulang pada setiap permintaan, dan nomor sesi naik setiap passwordnya berganti.
 */
@Service
public class JwtService {

    private static final String KLAIM_SESI = "sesi";

    private final SecretKey kunci;
    private final Duration masaWeb;
    private final Duration masaHp;

    /** Token beserta umurnya. */
    public record TokenMasuk(String nilai, long berlakuDetik) {
    }

    public JwtService(
            @Value("${app.jwt.secret:}") String rahasia,
            @Value("${app.jwt.berkas-kunci}") String berkasKunci,
            @Value("${app.jwt.expirasi-jam:24}") long jamWeb,
            @Value("${app.jwt.expirasi-hari-hp:30}") long hariHp) {
        this.kunci = Keys.hmacShaKeyFor(KunciJwt.muat(rahasia, berkasKunci));
        this.masaWeb = Duration.ofHours(jamWeb);
        this.masaHp = Duration.ofDays(hariHp);
    }

    public TokenMasuk tokenWeb(User user) {
        return buat(user.getUsername(), user.getRole().name(), user.getVersiSesi(), masaWeb);
    }

    public TokenMasuk tokenWeb(PenggunaMasuk pengguna) {
        return buat(pengguna.getUsername(), pengguna.getRole(), pengguna.getVersiSesi(), masaWeb);
    }

    public TokenMasuk tokenHp(User user) {
        return buat(user.getUsername(), user.getRole().name(), user.getVersiSesi(), masaHp);
    }

    private TokenMasuk buat(String username, String role, int versiSesi, Duration masa) {
        Date sekarang = new Date();
        String nilai = Jwts.builder()
                .subject(username)
                .claim("role", role)
                .claim(KLAIM_SESI, versiSesi)
                .issuedAt(sekarang)
                .expiration(new Date(sekarang.getTime() + masa.toMillis()))
                .signWith(kunci)
                .compact();
        return new TokenMasuk(nilai, masa.toSeconds());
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

    /** Token lama dari sebelum nomor sesi ada dianggap bernomor 0, sama dengan nilai awal akun. */
    public static int versiSesi(Claims klaim) {
        return klaim.get(KLAIM_SESI) instanceof Number n ? n.intValue() : 0;
    }

    /** Apakah cookie web sudah lewat separuh umurnya dan perlu diganti yang baru. */
    public boolean perluDiperpanjang(Claims klaim) {
        return klaim.getExpiration().getTime() - System.currentTimeMillis() < masaWeb.toMillis() / 2;
    }
}
