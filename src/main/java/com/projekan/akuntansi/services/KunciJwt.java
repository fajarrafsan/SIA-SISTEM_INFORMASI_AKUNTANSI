package com.projekan.akuntansi.services;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Sumber kunci rahasia penandatangan token login.
 *
 * <p>
 * Siapa pun yang tahu kunci ini bisa masuk sebagai siapa saja tanpa password,
 * jadi nilainya tidak boleh ada di kode. Urutannya: variabel {@code JWT_SECRET}
 * bila diisi; kalau tidak, kunci acak yang dibuat sekali dan disimpan di berkas
 * luar proyek supaya login tetap berlaku setelah server dimulai ulang.
 */
final class KunciJwt {

    private static final Logger log = LoggerFactory.getLogger(KunciJwt.class);

    private static final int PANJANG_MINIMAL = 32;

    /**
     * Sidik SHA-256 dari kunci bawaan lama yang pernah ikut ter-push ke GitHub.
     * Kunci itu tetap terbaca di riwayat git, jadi harus ditolak selamanya.
     */
    private static final String SIDIK_KUNCI_BOCOR =
            "862de4cfecad5e13625d1109ee4738abeb25233404997fbf5a2c955418c40d57";

    private KunciJwt() {
    }

    static byte[] muat(String dariPengaturan, String lokasiBerkas) {
        if (dariPengaturan != null && !dariPengaturan.isBlank()) {
            return periksa(dariPengaturan.trim(), "JWT_SECRET");
        }
        Path berkas = Path.of(lokasiBerkas).toAbsolutePath();
        try {
            if (!Files.exists(berkas)) {
                buat(berkas);
            }
            return periksa(Files.readString(berkas, StandardCharsets.UTF_8).trim(), "Berkas " + berkas);
        } catch (IOException e) {
            log.warn("Kunci login tidak bisa disimpan di {} ({}). Dipakai kunci sementara, sehingga semua "
                    + "pengguna harus masuk lagi setiap server dimulai ulang. Isi JWT_SECRET untuk mencegahnya.",
                    berkas, e.toString());
            return acak().getBytes(StandardCharsets.UTF_8);
        }
    }

    private static byte[] periksa(String kunci, String asal) {
        byte[] isi = kunci.getBytes(StandardCharsets.UTF_8);
        if (isi.length < PANJANG_MINIMAL) {
            throw new IllegalStateException(asal + " terlalu pendek untuk kunci login. Isi minimal "
                    + PANJANG_MINIMAL + " karakter acak, atau kosongkan agar dibuat otomatis.");
        }
        if (SIDIK_KUNCI_BOCOR.equals(sidik(isi))) {
            throw new IllegalStateException(asal + " masih memakai kunci bawaan lama yang sudah tersebar di GitHub. "
                    + "Ganti dengan kunci acak, atau kosongkan agar dibuat otomatis.");
        }
        return isi;
    }

    private static void buat(Path berkas) throws IOException {
        if (berkas.getParent() != null) {
            Files.createDirectories(berkas.getParent());
        }
        try {
            Files.writeString(berkas, acak(), StandardCharsets.UTF_8, StandardOpenOption.CREATE_NEW);
        } catch (FileAlreadyExistsException e) {
            return;
        }
        try {
            Files.setPosixFilePermissions(berkas, PosixFilePermissions.fromString("rw-------"));
        } catch (UnsupportedOperationException e) {
            // Windows: izin berkas mengikuti folder pengguna.
        }
        log.info("Kunci login baru dibuat di {}. Jangan dibagikan atau dimasukkan ke git.", berkas);
    }

    private static String acak() {
        byte[] isi = new byte[48];
        new SecureRandom().nextBytes(isi);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(isi);
    }

    private static String sidik(byte[] isi) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(isi));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
