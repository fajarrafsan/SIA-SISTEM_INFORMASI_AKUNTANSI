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

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Mengenali pengguna dari cookie berisi JWT pada setiap permintaan.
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
        String token = bacaCookie(request);
        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Claims klaim = jwtService.validasi(token);
                UserDetails pengguna = userDetailsService.loadUserByUsername(klaim.getSubject());
                UsernamePasswordAuthenticationToken otentikasi =
                        new UsernamePasswordAuthenticationToken(
                                pengguna, null, pengguna.getAuthorities());
                otentikasi.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(otentikasi);
            } catch (Exception e) {
                // Token tidak ada, rusak, atau kedaluwarsa: perlakukan sebagai tamu.
            }
        }
        filterChain.doFilter(request, response);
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
