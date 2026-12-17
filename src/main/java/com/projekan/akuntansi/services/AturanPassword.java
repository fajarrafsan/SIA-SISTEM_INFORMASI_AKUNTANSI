package com.projekan.akuntansi.services;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

/** Syarat password akun baru. Akun lama tidak terkunci oleh aturan ini. */
final class AturanPassword {

    static final int MINIMAL = 8;
    /** BCrypt hanya membaca 72 byte pertama; sisanya diam-diam diabaikan. */
    static final int MAKSIMAL_BYTE = 72;

    private static final Set<String> PASARAN = Set.of(
            "password", "password1", "password123", "passw0rd", "qwerty123", "qwertyuiop", "12345678", "123456789",
            "1234567890", "87654321", "admin123", "administrator", "iloveyou", "rahasia1", "rahasia123",
            "indonesia", "indonesia1", "bismillah", "bismillah1", "bismillah123", "sayang123", "akuntansi",
            "akuntansi123", "konter123", "abcd1234", "abc12345", "1q2w3e4r");

    private AturanPassword() {
    }

    static void pastikanLayak(String password, String username, String email) {
        if (password == null || password.length() < MINIMAL) {
            throw new AkuntansiException("Password minimal " + MINIMAL + " karakter.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > MAKSIMAL_BYTE) {
            throw new AkuntansiException("Password maksimal " + MAKSIMAL_BYTE + " karakter.");
        }
        String kecil = password.toLowerCase(Locale.ROOT);
        if (PASARAN.contains(kecil) || kecil.chars().distinct().count() < 3) {
            throw new AkuntansiException("Password ini terlalu mudah ditebak. Pilih yang lain.");
        }
        if (kecil.equals(kecilkan(username)) || kecil.equals(kecilkan(email))) {
            throw new AkuntansiException("Password tidak boleh sama dengan username atau email.");
        }
    }

    private static String kecilkan(String teks) {
        return teks == null ? "" : teks.trim().toLowerCase(Locale.ROOT);
    }
}
