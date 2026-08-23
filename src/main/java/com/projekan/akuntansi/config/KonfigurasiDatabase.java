package com.projekan.akuntansi.config;

import java.io.InputStream;
import java.util.Properties;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pembaca konfigurasi database untuk kode yang berjalan sebelum Spring hidup.
 *
 * <p>
 * Pembuatan database dan migrasi skema harus berjalan lebih dulu daripada
 * Spring, sehingga keduanya tidak bisa memakai {@code @Value}. Kelas ini
 * menirukan sedikit perilaku Spring yang dibutuhkan: membaca
 * {@code application.properties} lalu mengurai penulisan
 * {@code ${NAMA_ENV:nilai bawaan}}, supaya kredensial tetap dapat diganti lewat
 * environment variable tanpa menyunting berkas konfigurasi.
 */
final class KonfigurasiDatabase {

    private static final Pattern PLACEHOLDER = Pattern.compile("\\$\\{([^:}]+)(?::([^}]*))?}");

    private final String url;
    private final String username;
    private final String password;

    private KonfigurasiDatabase(String url, String username, String password) {
        this.url = url;
        this.username = username;
        this.password = password;
    }

    String url() {
        return url;
    }

    String username() {
        return username;
    }

    String password() {
        return password;
    }

    boolean adalahPostgres() {
        return url != null && url.startsWith("jdbc:postgresql://");
    }

    /** Mengembalikan null bila konfigurasi tidak dapat dibaca. */
    static KonfigurasiDatabase baca() {
        Properties props = new Properties();
        try (InputStream input = KonfigurasiDatabase.class.getClassLoader()
                .getResourceAsStream("application.properties")) {
            if (input == null) {
                return null;
            }
            props.load(input);
        } catch (Exception e) {
            return null;
        }
        return new KonfigurasiDatabase(
                resolusi(props.getProperty("spring.datasource.url")),
                resolusi(props.getProperty("spring.datasource.username")),
                resolusi(props.getProperty("spring.datasource.password")));
    }

    /** Mengganti {@code ${NAMA:bawaan}} dengan environment variable atau nilai bawaannya. */
    private static String resolusi(String nilai) {
        if (nilai == null) {
            return null;
        }
        Matcher m = PLACEHOLDER.matcher(nilai);
        StringBuilder hasil = new StringBuilder();

        while (m.find()) {
            String namaEnv = m.group(1);
            String bawaan = m.group(2) == null ? "" : m.group(2);

            String dariLingkungan = System.getenv(namaEnv);
            if (dariLingkungan == null) {
                dariLingkungan = System.getProperty(namaEnv);
            }
            m.appendReplacement(hasil,
                    Matcher.quoteReplacement(dariLingkungan != null ? dariLingkungan : bawaan));
        }
        m.appendTail(hasil);
        return hasil.toString();
    }

    /** Nama database yang tertulis di dalam URL JDBC. */
    String namaDatabase() {
        String setelahSkema = url.substring(url.indexOf("//") + 2);
        int garisMiring = setelahSkema.indexOf('/');
        int tandaTanya = setelahSkema.indexOf('?');
        if (tandaTanya > garisMiring) {
            return setelahSkema.substring(garisMiring + 1, tandaTanya);
        }
        return setelahSkema.substring(garisMiring + 1);
    }

    /** URL ke database administratif {@code postgres} pada server yang sama. */
    String urlAdmin() {
        return url.substring(0, url.lastIndexOf('/') + 1) + "postgres";
    }
}
