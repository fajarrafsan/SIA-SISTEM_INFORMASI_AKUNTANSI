package com.projekan.akuntansi.config;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.projekan.akuntansi.services.JwtService;
import com.projekan.akuntansi.services.PenggunaMasuk;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Mengenali pengguna dari cookie berisi JWT pada setiap permintaan, atau dari
 * header {@code Authorization: Bearer} untuk REST API di bawah {@code /api}.
 *
 * <p>
 * Cookie dibaca, tandatangannya diperiksa lewat {@link JwtService}, lalu data
 * pengguna dimuat ulang dari basis data agar perubahan peran atau penghapusan
 * akun langsung berlaku tanpa menunggu token kedaluwarsa. Bila cookie tidak
 * ada atau tidak sah, konteks keamanan dibiarkan kosong dan Spring Security
 * akan menjatuhkan permintaan sebagai belum login.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    public static final String NAMA_COOKIE = "SIA_TOKEN";

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;

    public JwtAuthenticationFilter(JwtService jwtService, UserDetailsService userDetailsService) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        boolean api = adalahApi(request);
        String token = api ? bacaBearer(request) : bacaCookie(request);
        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Claims klaim = jwtService.validasi(token);
                UserDetails pengguna = userDetailsService.loadUserByUsername(klaim.getSubject());
                // Akses yang dicabut manajer dan login dari sebelum passwordnya diganti
                // langsung berhenti, meski tokennya belum habis.
                if (pengguna.isEnabled() && sesiMasihBerlaku(pengguna, klaim)) {
                    UsernamePasswordAuthenticationToken otentikasi =
                            new UsernamePasswordAuthenticationToken(
                                    pengguna, null, pengguna.getAuthorities());
                    otentikasi.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(otentikasi);
                    if (!api) {
                        perpanjangCookie(request, response, pengguna, klaim);
                    }
                }
            } catch (Exception e) {
                // Token tidak ada, rusak, atau kedaluwarsa: perlakukan sebagai tamu.
            }
        }
        filterChain.doFilter(request, response);
    }

    private static boolean sesiMasihBerlaku(UserDetails pengguna, Claims klaim) {
        return !(pengguna instanceof PenggunaMasuk p) || p.getVersiSesi() == JwtService.versiSesi(klaim);
    }

    /**
     * Selama halaman web masih dibuka-buka, loginnya diperpanjang, sehingga tidak
     * habis di tengah mengisi formulir.
     */
    private void perpanjangCookie(HttpServletRequest request, HttpServletResponse response,
            UserDetails pengguna, Claims klaim) {
        String terima = request.getHeader("Accept");
        if (terima != null && terima.contains("text/html") && pengguna instanceof PenggunaMasuk p
                && jwtService.perluDiperpanjang(klaim)) {
            CookieMasuk.pasang(request, response, jwtService.tokenWeb(p));
        }
    }

    /**
     * Permintaan ke REST API untuk aplikasi mobile.
     *
     * <p>
     * API sengaja hanya menerima token dari header {@code Authorization}, bukan
     * dari cookie. Rantai keamanan API mematikan CSRF karena kliennya bukan
     * browser; bila cookie login web ikut diterima di sana, situs lain dapat
     * memancing browser pengguna mengirim permintaan API atas namanya.
     */
    static boolean adalahApi(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return path.equals("/api") || path.startsWith("/api/");
    }

    private String bacaBearer(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return null;
        }
        String token = header.substring(7).trim();
        return token.isEmpty() ? null : token;
    }

    private String bacaCookie(HttpServletRequest request) {
        if (request.getCookies() == null) {
            return null;
        }
        List<Cookie> cookies = Arrays.asList(request.getCookies());
        return cookies.stream()
                .filter(c -> NAMA_COOKIE.equals(c.getName()))
                .map(Cookie::getValue)
                .findFirst()
                .orElse(null);
    }
}
