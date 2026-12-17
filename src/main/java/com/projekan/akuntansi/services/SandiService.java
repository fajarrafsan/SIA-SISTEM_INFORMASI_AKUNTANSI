package com.projekan.akuntansi.services;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.TokenAturUlang;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.TokenAturUlangRepository;
import com.projekan.akuntansi.repository.UserRepository;

/**
 * Mengganti password: oleh pemilik akun, lewat tautan email bila lupa, atau
 * dibuatkan manajer untuk stafnya.
 *
 * <p>
 * Setiap pergantian menaikkan nomor sesi akun, sehingga semua perangkat yang
 * masih memakai login lama langsung keluar.
 */
@Service
public class SandiService {

    private static final Duration BERLAKU = Duration.ofMinutes(30);
    /** Tanpa huruf dan angka yang mudah tertukar, karena password ini disalin dari layar. */
    private static final String HURUF = "abcdefghjkmnpqrstuvwxyz23456789";

    private final UserRepository userRepository;
    private final TokenAturUlangRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final MasukService masukService;
    private final String baseUrl;
    private final SecureRandom acak = new SecureRandom();

    public SandiService(UserRepository userRepository, TokenAturUlangRepository tokenRepository,
            PasswordEncoder passwordEncoder, EmailService emailService, MasukService masukService,
            @Value("${app.base-url:http://localhost:8080}") String baseUrl) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.masukService = masukService;
        this.baseUrl = baseUrl;
    }

    public record SandiStaf(String username, String password) {
    }

    /** Mengganti password sendiri; password lama wajib benar. */
    @Transactional
    public User ganti(Long penggunaId, String lama, String baru) {
        User user = userRepository.findById(penggunaId)
                .orElseThrow(() -> new AkuntansiException("Akun tidak ditemukan."));
        masukService.batasiGantiPassword(user.getId());
        if (lama == null || !passwordEncoder.matches(lama, user.getPassword())) {
            throw new AkuntansiException("Password lama salah.");
        }
        masukService.lupakanGantiPassword(user.getId());
        if (lama.equals(baru)) {
            throw new AkuntansiException("Password baru harus berbeda dari yang lama.");
        }
        pasang(user, baru);
        return user;
    }

    /**
     * Mengirim tautan pembuatan password baru ke email pemilik akun.
     *
     * <p>
     * Pemanggil tidak diberi tahu apakah akunnya ada. Bila email gagal terkirim,
     * tautannya hanya tertulis di log server, tidak pernah di jawaban permintaan,
     * karena siapa pun bisa memintanya.
     */
    @Transactional
    public void mintaTautan(String usernameAtauEmail) {
        String dicari = usernameAtauEmail.trim();
        Optional<User> pemilik = userRepository.findByUsername(dicari)
                .or(() -> userRepository.findByEmail(dicari))
                .or(() -> userRepository.findFirstByEmailIgnoreCaseOrderByIdAsc(dicari));
        if (pemilik.isEmpty() || pemilik.get().getStatusAkses() == StatusAkses.DICABUT) {
            return;
        }
        User user = pemilik.get();
        byte[] bita = new byte[32];
        acak.nextBytes(bita);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bita);

        tokenRepository.deleteByUser(user);
        TokenAturUlang catatan = new TokenAturUlang();
        catatan.setSidik(sidik(token));
        catatan.setUser(user);
        catatan.setKadaluarsa(Instant.now().plus(BERLAKU));
        tokenRepository.save(catatan);
        emailService.kirimTautanAturUlang(user.getEmail(), user.getUsername(),
                baseUrl + "/atur-ulang-password?token=" + token);
    }

    /** Keterangan untuk peminta; sama persis baik akunnya ada maupun tidak. */
    public String keteranganLupa() {
        return emailService.siap()
                ? "Kalau akunnya terdaftar, tautan untuk membuat password baru sudah dikirim ke emailnya. "
                        + "Tautan berlaku " + BERLAKU.toMinutes() + " menit."
                : "Server ini belum bisa mengirim email. Staf bisa minta manajer membuatkan password baru di menu "
                        + "Staf. Untuk akun manajer, tautannya tertulis di log server.";
    }

    @Transactional(readOnly = true)
    public boolean tautanBerlaku(String token) {
        return cari(token).isPresent();
    }

    /** Memakai tautan satu kali untuk memasang password baru. */
    @Transactional
    public User aturUlang(String token, String baru) {
        User user = cari(token).map(TokenAturUlang::getUser)
                .filter(u -> u.getStatusAkses() != StatusAkses.DICABUT)
                .orElseThrow(() -> new AkuntansiException("Tautan ini sudah tidak berlaku. Minta tautan baru."));
        pasang(user, baru);
        // Tautannya diambil dari kotak masuk email ini, jadi alamatnya terbukti miliknya.
        user.setEmailTerverifikasi(true);
        return user;
    }

    /** Password sementara untuk staf yang lupa; hanya ditampilkan satu kali kepada manajer. */
    @Transactional
    public SandiStaf buatkanUntukStaf(Long stafId) {
        User staf = userRepository.findById(stafId)
                .filter(u -> u.getRole() == Role.STAF)
                .orElseThrow(() -> new AkuntansiException("Staf tidak ditemukan."));
        if (staf.getStatusAkses() != StatusAkses.AKTIF) {
            throw new AkuntansiException("Password baru hanya bisa dibuatkan untuk staf yang boleh masuk.");
        }
        StringBuilder sandi = new StringBuilder();
        for (int i = 0; i < 12; i++) {
            if (i > 0 && i % 4 == 0) {
                sandi.append('-');
            }
            sandi.append(HURUF.charAt(acak.nextInt(HURUF.length())));
        }
        pasang(staf, sandi.toString());
        return new SandiStaf(staf.getUsername(), sandi.toString());
    }

    private void pasang(User user, String baru) {
        AturanPassword.pastikanLayak(baru, user.getUsername(), user.getEmail());
        user.setPassword(passwordEncoder.encode(baru));
        user.setVersiSesi(user.getVersiSesi() + 1);
        tokenRepository.deleteByUser(user);
        userRepository.save(user);
        masukService.lupakanPercobaan(user);
    }

    private Optional<TokenAturUlang> cari(String token) {
        return token == null || token.isBlank() ? Optional.empty()
                : tokenRepository.findBySidik(sidik(token)).filter(t -> !t.sudahKadaluarsa());
    }

    private static String sidik(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
