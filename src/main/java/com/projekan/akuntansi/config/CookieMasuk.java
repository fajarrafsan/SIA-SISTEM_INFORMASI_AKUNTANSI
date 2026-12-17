package com.projekan.akuntansi.config;

import com.projekan.akuntansi.services.JwtService.TokenMasuk;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** Cookie login halaman web. */
public final class CookieMasuk {

    private CookieMasuk() {
    }

    public static void pasang(HttpServletRequest request, HttpServletResponse response, TokenMasuk token) {
        Cookie cookie = new Cookie(JwtAuthenticationFilter.NAMA_COOKIE, token.nilai());
        cookie.setHttpOnly(true);
        // Lewat HTTPS, cookie login tidak boleh ikut terkirim di sambungan biasa.
        cookie.setSecure(request.isSecure());
        cookie.setPath("/");
        cookie.setMaxAge(Math.toIntExact(token.berlakuDetik()));
        cookie.setAttribute("SameSite", "Lax");
        response.addCookie(cookie);
    }
}
