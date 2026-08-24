package com.projekan.akuntansi.services;

import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Pengirim email verifikasi pendaftaran lewat REST API Brevo.
 *
 * <p>
 * Jalur API dipilih daripada SMTP karena lebih sederhana (tanpa koneksi port
 * 587 dan negosiasi STARTTLS) serta tidak tersumbat firewall saat di-hosting.
 * Kunci API dibaca dari environment variable {@code BREVO_API_KEY} sehingga
 * tidak pernah tertulis di kode. Bila kunci belum dipasang atau pemanggilan
 * gagal, tautan verifikasi tetap dicetak ke log agar alur pendaftaran bisa
 * dites sampai selesai secara lokal.
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    /** Menangkap alamat di dalam kurung siku, gaya header SMTP {@code Nama <email>}. */
    private static final Pattern POLA_ALAMAT_BERKURUNG = Pattern.compile("<([^>]+)>");

    private final RestClient restClient;
    private final boolean kunciTerpasang;
    private final String emailPengirim;
    private final String namaPengirim;

    public EmailService(
            @Value("${app.brevo.api-key:}") String apiKey,
            @Value("${app.mail.pengirim-email:no-reply@local}") String emailPengirim,
            @Value("${app.mail.pengirim-nama:SIA-Net}") String namaPengirim) {
        this.kunciTerpasang = apiKey != null && !apiKey.isBlank();
        this.restClient = RestClient.builder()
                .baseUrl("https://api.brevo.com/v3")
                .defaultHeader("api-key", apiKey == null ? "" : apiKey)
                .defaultHeader("accept", "application/json")
                .build();
        this.emailPengirim = ekstrakAlamatEmail(emailPengirim);
        this.namaPengirim = namaPengirim;
    }

    /**
     * Menerima alamat pengirim baik dalam bentuk polos ({@code nama@domain.com})
     * maupun gaya header SMTP klasik ({@code "SIA-Net <nama@domain.com>"}).
     *
     * <p>
     * Kesalahan mengisi environment variable {@code MAIL_FROM} dengan format
     * kedua adalah kesalahan yang wajar — begitulah kolom "From" biasa ditulis
     * di klien email — tetapi Brevo mensyaratkan {@code sender.email} berupa
     * alamat polos dan menolak seluruh permintaan bila tidak, dengan pesan
     * galat yang tidak menjelaskan bagian mana yang salah.
     */
    static String ekstrakAlamatEmail(String nilai) {
        if (nilai == null) {
            return null;
        }
        Matcher m = POLA_ALAMAT_BERKURUNG.matcher(nilai);
        return (m.find() ? m.group(1) : nilai).trim();
    }

    /**
     * Mengirim tautan verifikasi ke alamat email pendaftar. Tidak pernah
     * melempar pengecualian: kegagalan email tidak boleh menggagalkan
     * pendaftaran yang sudah tersimpan.
     *
     * @return {@code true} hanya bila Brevo benar-benar menerima permintaan
     *         kirim. {@code false} berarti tautan tidak terkirim ke mana pun —
     *         baik karena kunci API belum terpasang di proses yang sedang
     *         berjalan, maupun karena Brevo menolak permintaannya — dan
     *         pemanggil wajib menyediakan jalan lain agar pengguna tidak
     *         terkunci menunggu email yang tidak akan pernah datang.
     */
    public boolean kirimTautanVerifikasi(String keEmail, String username, String urlVerifikasi) {
        if (!kunciTerpasang) {
            log.warn("BREVO_API_KEY belum dipasang di proses ini. Tautan verifikasi untuk {}:", username);
            log.warn(">>> {}", urlVerifikasi);
            return false;
        }

        String isi = """
                Hai %s,

                Terima kasih telah mendaftar di SIA-Net — Sistem Informasi Akuntansi.
                Klik tautan berikut untuk mengaktifkan akun Anda (berlaku 24 jam):

                %s

                Abaikan email ini bila Anda tidak merasa mendaftar.

                Salam,
                SIA-Net""".formatted(username, urlVerifikasi);

        Map<String, Object> pesan = Map.of(
                "sender", Map.of("name", namaPengirim, "email", emailPengirim),
                "to", List.of(Map.of("email", keEmail)),
                "subject", "Aktivasi akun SIA-Net",
                "textContent", isi);

        try {
            restClient.post()
                    .uri("/smtp/email")
                    .body(pesan)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Email verifikasi terkirim ke {}", keEmail);
            return true;
        } catch (Exception e) {
            // Jalur cadangan pengembangan: kunci API belum terpasang atau Brevo menolak.
            log.warn("Gagal mengirim email ke {} ({}). Tautan verifikasi untuk {}:",
                    keEmail, e.getMessage(), username);
            log.warn(">>> {}", urlVerifikasi);
            return false;
        }
    }
}
