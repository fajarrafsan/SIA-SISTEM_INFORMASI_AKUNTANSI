package com.projekan.akuntansi.services;

import java.time.Instant;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.TokenVerifikasi;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.TokenVerifikasiRepository;
import com.projekan.akuntansi.repository.UserRepository;

@Service
public class UserService {

    /** Masa berlaku tautan verifikasi sebelum harus minta kirim ulang. */
    private static final int BERLAKU_JAM = 24;

    /** Pendaftaran berhenti sementara bila sebanyak ini belum ditinjau, agar tidak dibanjiri orang iseng. */
    private static final int BATAS_MENUNGGU = 20;

    private final UserRepository userRepository;
    private final TokenVerifikasiRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AccountService accountService;
    private final EmailService emailService;
    private final String baseUrl;

    public UserService(UserRepository userRepository,
            TokenVerifikasiRepository tokenRepository,
            PasswordEncoder passwordEncoder, AccountService accountService,
            EmailService emailService,
            @Value("${app.base-url:http://localhost:8080}") String baseUrl) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.accountService = accountService;
        this.emailService = emailService;
        this.baseUrl = baseUrl;
    }

    /**
     * Hasil menerbitkan atau mengirim ulang tautan verifikasi.
     *
     * <p>
     * {@code tautanAktivasi} hanya diisi ketika {@code terkirim} bernilai
     * false, sehingga pemanggil punya jalan lain untuk mengaktifkan akun tanpa
     * bergantung pada email yang ternyata tidak pernah sampai — apa pun
     * penyebabnya: kunci API belum terpasang, Brevo menolak, atau alamat
     * emailnya salah ketik.
     */
    public record HasilVerifikasi(boolean terkirim, String tautanAktivasi) {
    }

    /** Hasil pendaftaran, membawa serta status pengiriman tautan verifikasi. */
    public record HasilPendaftaran(User user, HasilVerifikasi verifikasi) {
    }

    /**
     * Mendaftarkan pengguna baru ke pembukuan perusahaan yang sama.
     *
     * <p>
     * Pengguna pertama diberi peran MANAJER agar selalu ada pihak yang berwenang
     * memposting jurnal dan menutup periode; tanpa itu sistem akan terkunci pada
     * pemasangan yang baru.
     *
     * <p>
     * Akun baru berstatus belum terverifikasi dan menerima tautan aktivasi
     * lewat email; login ditolak sampai tautan itu diklik. Akun staf juga harus
     * disetujui manajer lebih dulu.
     */
    @Transactional
    public HasilPendaftaran daftar(String username, String email, String password) {
        User user = new User();
        user.setUsername(username.trim());
        user.setEmail(email.trim());
        AturanPassword.pastikanLayak(password, user.getUsername(), user.getEmail());
        if (userRepository.existsByEmail(user.getEmail())) {
            throw new AkuntansiException("Email sudah terdaftar. Gunakan email lain, "
                    + "atau bila itu akun Anda sendiri dan belum diverifikasi, "
                    + "minta kirim ulang tautan verifikasi dari halaman masuk.");
        }
        if (userRepository.existsByUsername(user.getUsername())) {
            throw new AkuntansiException("Username sudah dipakai. Pilih username lain.");
        }

        boolean pertama = userRepository.count() == 0;
        if (!pertama && userRepository.countByStatusAkses(StatusAkses.MENUNGGU) >= BATAS_MENUNGGU) {
            throw new AkuntansiException("Masih banyak akun yang menunggu persetujuan. "
                    + "Minta manajer memeriksanya dulu di menu Staf, lalu coba lagi.");
        }

        user.setRole(pertama ? Role.MANAJER : Role.STAF);
        user.setStatusAkses(pertama ? StatusAkses.AKTIF : StatusAkses.MENUNGGU);
        user.setPassword(passwordEncoder.encode(password));
        user.setEmailTerverifikasi(false);
        User tersimpan = userRepository.save(user);

        // Bagan akun adalah milik pembukuan perusahaan, bukan salinan pribadi
        // setiap staf. Hanya pengguna pertama (manajer) yang membuatnya.
        if (tersimpan.isManajer()) {
            accountService.siapkanBaganAkunStandar(tersimpan);
        }
        HasilVerifikasi hasil = terbitkanTautanVerifikasi(tersimpan);
        return new HasilPendaftaran(tersimpan, hasil);
    }

    /**
     * Mengirim ulang tautan verifikasi bagi akun yang belum aktif.
     *
     * <p>
     * Menjawab kebuntuan yang muncul ketika pengiriman pertama gagal: tanpa
     * jalur ini pengguna tidak bisa mendaftar ulang (email sudah dipakai) dan
     * tidak bisa masuk (belum terverifikasi), sehingga akunnya terkunci
     * permanen. Token lama dibuang dan diganti yang baru supaya tautan
     * sebelumnya tidak bisa dipakai lagi setelah yang baru terbit.
     */
    @Transactional
    public HasilVerifikasi kirimUlangVerifikasi(String usernameAtauEmail) {
        User user = userRepository.findByUsername(usernameAtauEmail)
                .or(() -> userRepository.findByEmail(usernameAtauEmail))
                .orElseThrow(() -> new AkuntansiException(
                        "Tidak ada akun dengan username atau email tersebut."));

        if (user.isEmailTerverifikasi()) {
            throw new AkuntansiException("Akun ini sudah terverifikasi. Silakan masuk seperti biasa.");
        }

        tokenRepository.deleteByUser(user);
        return terbitkanTautanVerifikasi(user);
    }

    /**
     * Memverifikasi kepemilikan email memakai token dari tautan.
     *
     * <p>
     * Token yang sah menandai pengguna sebagai terverifikasi lalu dihapus agar
     * tidak bisa dipakai lagi; token basi atau tak dikenal ditolak.
     *
     * @return {@code true} bila berhasil, {@code false} bila token salah atau
     *         kedaluwarsa
     */
    @Transactional
    public boolean verifikasiEmail(String token) {
        return tokenRepository.findByToken(token)
                .filter(t -> !t.sudahKadaluarsa())
                .map(t -> {
                    t.getUser().setEmailTerverifikasi(true);
                    tokenRepository.delete(t);
                    return true;
                })
                .orElse(false);
    }

    private HasilVerifikasi terbitkanTautanVerifikasi(User user) {
        String token = UUID.randomUUID().toString();
        TokenVerifikasi catatan = new TokenVerifikasi();
        catatan.setToken(token);
        catatan.setUser(user);
        catatan.setKadaluarsa(Instant.now().plusSeconds(BERLAKU_JAM * 3600L));
        tokenRepository.save(catatan);

        String tautan = baseUrl + "/verifikasi-email?token=" + token;
        boolean terkirim = emailService.kirimTautanVerifikasi(user.getEmail(), user.getUsername(), tautan);
        return new HasilVerifikasi(terkirim, terkirim ? null : tautan);
    }

    public User findByUsername(String username) {
        return userRepository.findByUsername(username).orElse(null);
    }

    /** Pengguna yang sedang login. */
    public User penggunaSaatIni() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new UsernameNotFoundException("Tidak ada pengguna yang sedang login.");
        }
        return userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new UsernameNotFoundException("Pengguna tidak ditemukan."));
    }

    /**
     * Pemilik teknis data pembukuan bersama. Aplikasi ini merupakan pemasangan
     * satu perusahaan: pengguna pertama menjadi manajer sekaligus pemilik data,
     * sedangkan staf mencatat ke bagan akun dan buku yang sama.
     */
    public User pemilikPembukuan(User pengguna) {
        return userRepository.findFirstByRoleOrderByIdAsc(Role.MANAJER)
                .orElse(pengguna);
    }

    /** Pembukuan perusahaan untuk permintaan yang sedang aktif. */
    public User pembukuanSaatIni() {
        return pemilikPembukuan(penggunaSaatIni());
    }

    public boolean adalahManajer() {
        return penggunaSaatIni().isManajer();
    }
}
