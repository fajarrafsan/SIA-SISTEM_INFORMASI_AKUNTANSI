package com.projekan.akuntansi.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * Pengujian ekstraksi alamat pengirim.
 *
 * <p>
 * Kasus ini muncul nyata: {@code MAIL_FROM} diisi gaya header SMTP klasik
 * ({@code "SIA-Net <email@domain>"}), dan Brevo menolak seluruh permintaan
 * kirim karena {@code sender.email} bukan alamat polos.
 */
class EmailServiceTest {

    @Test
    @DisplayName("Alamat polos dilewatkan apa adanya")
    void alamatPolos() {
        assertEquals("fajar.rafsan02@gmail.com",
                EmailService.ekstrakAlamatEmail("fajar.rafsan02@gmail.com"));
    }

    @Test
    @DisplayName("Gaya header SMTP diambil bagian dalam kurungnya saja")
    void gayaHeaderSmtp() {
        assertEquals("fajar.rafsan02@gmail.com",
                EmailService.ekstrakAlamatEmail("SIA-Net <fajar.rafsan02@gmail.com>"));
    }

    @Test
    @DisplayName("Spasi di sekeliling alamat polos dibuang")
    void spasiDibuang() {
        assertEquals("fajar.rafsan02@gmail.com",
                EmailService.ekstrakAlamatEmail("  fajar.rafsan02@gmail.com  "));
    }

    @Test
    @DisplayName("Nilai kosong tetap kosong")
    void nilaiNullDilewatkan() {
        assertNull(EmailService.ekstrakAlamatEmail(null));
    }
}
