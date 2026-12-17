package com.projekan.akuntansi.services;

import java.time.Duration;
import java.util.Locale;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.GagalMasukException.Alasan;

/**
 * Satu pintu login untuk halaman web dan aplikasi HP, termasuk pembatas
 * percobaannya.
 */
@Service
public class MasukService {

    private static final Duration JENDELA_MASUK = Duration.ofMinutes(15);
    /** Password salah untuk satu akun dari satu alamat. */
    private static final int BATAS_AKUN_DI_ALAMAT = 5;
    /** Semua akun dari satu alamat. Longgar karena satu toko biasanya memakai satu alamat internet. */
    private static final int BATAS_ALAMAT = 40;
    /** Satu akun dari semua alamat, untuk tebakan yang disebar ke banyak alamat. */
    private static final int BATAS_AKUN = 100;

    private static final Duration JENDELA_DAFTAR = Duration.ofHours(1);
    private static final int BATAS_DAFTAR = 10;
    private static final int BATAS_KIRIM_ULANG = 3;

    private final AuthenticationManager authenticationManager;
    private final PasswordEncoder passwordEncoder;
    private final UserService userService;
    private final PembatasPercobaan pembatas;

    public MasukService(AuthenticationManager authenticationManager, PasswordEncoder passwordEncoder,
            UserService userService, PembatasPercobaan pembatas) {
        this.authenticationManager = authenticationManager;
        this.passwordEncoder = passwordEncoder;
        this.userService = userService;
        this.pembatas = pembatas;
    }

    /**
     * Memeriksa username dan password.
     *
     * @param alamat alamat jaringan pemanggil, dari {@code AlamatKlien}
     * @throws GagalMasukException    bila ditolak. Status akun hanya disebut
     *                                kepada yang tahu passwordnya
     * @throws TerlaluSeringException bila terlalu banyak percobaan salah
     */
    public User masuk(String username, String password, String alamat) {
        String akun = kunciAkun(username);
        String kunciPasangan = "masuk|" + alamat + "|" + akun;
        String kunciAkun = "masuk-akun|" + akun;
        String kunciAlamat = "masuk-alamat|" + alamat;
        pembatas.coba(kunciPasangan, BATAS_AKUN_DI_ALAMAT, JENDELA_MASUK);
        pembatas.coba(kunciAkun, BATAS_AKUN, JENDELA_MASUK);
        pembatas.coba(kunciAlamat, BATAS_ALAMAT, JENDELA_MASUK);

        User user = periksaPassword(username, password);

        pembatas.lupakan(kunciPasangan);
        pembatas.kembalikan(kunciAkun);
        pembatas.kembalikan(kunciAlamat);

        if (!user.isEmailTerverifikasi()) {
            throw new GagalMasukException(Alasan.BELUM_VERIFIKASI);
        }
        if (user.getStatusAkses() == StatusAkses.MENUNGGU) {
            throw new GagalMasukException(Alasan.MENUNGGU);
        }
        if (user.getStatusAkses() != StatusAkses.AKTIF) {
            throw new GagalMasukException(Alasan.DICABUT);
        }
        return user;
    }

    private User periksaPassword(String username, String password) {
        try {
            authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, password));
        } catch (DisabledException e) {
            // Spring menolak akun nonaktif sebelum memeriksa passwordnya. Status
            // akun baru boleh disebut kalau passwordnya memang benar.
            User user = userService.findByUsername(username);
            if (user == null || !passwordEncoder.matches(password, user.getPassword())) {
                throw new GagalMasukException(Alasan.SALAH);
            }
            return user;
        } catch (AuthenticationException e) {
            throw new GagalMasukException(Alasan.SALAH);
        }
        User user = userService.findByUsername(username);
        if (user == null) {
            throw new GagalMasukException(Alasan.SALAH);
        }
        return user;
    }

    /** Membatasi pendaftaran dari satu alamat. */
    public void batasiPendaftaran(String alamat) {
        pembatas.coba("daftar|" + alamat, BATAS_DAFTAR, JENDELA_DAFTAR);
    }

    /** Membatasi kirim ulang email, agar kotak masuk orang lain tidak bisa dibanjiri. */
    public void batasiKirimUlang(String alamat, String usernameAtauEmail) {
        pembatas.coba("kirim-ulang|" + kunciAkun(usernameAtauEmail), BATAS_KIRIM_ULANG, JENDELA_DAFTAR);
        pembatas.coba("kirim-ulang-alamat|" + alamat, BATAS_DAFTAR, JENDELA_DAFTAR);
    }

    /** Permintaan lupa password dibatasi seperti kirim ulang email, dengan hitungan sendiri. */
    public void batasiLupaPassword(String alamat, String usernameAtauEmail) {
        pembatas.coba("lupa|" + kunciAkun(usernameAtauEmail), BATAS_KIRIM_ULANG, JENDELA_DAFTAR);
        pembatas.coba("lupa-alamat|" + alamat, BATAS_DAFTAR, JENDELA_DAFTAR);
    }

    /** Menghambat tebakan password lama dari perangkat yang tertinggal dalam keadaan masuk. */
    void batasiGantiPassword(Long penggunaId) {
        pembatas.coba("ganti|" + penggunaId, BATAS_AKUN_DI_ALAMAT, JENDELA_MASUK);
    }

    /** Password lamanya benar, jadi percobaan tadi bukan tebakan. */
    void lupakanGantiPassword(Long penggunaId) {
        pembatas.lupakan("ganti|" + penggunaId);
    }

    /** Setelah passwordnya diganti, pemilik akun tidak perlu menunggu blokir tebakan lama habis. */
    void lupakanPercobaan(User user) {
        String akun = kunciAkun(user.getUsername());
        pembatas.lupakan("masuk-akun|" + akun);
        pembatas.lupakanYang(kunci -> kunci.startsWith("masuk|") && kunci.endsWith("|" + akun));
    }

    private static String kunciAkun(String username) {
        String rapi = username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
        return rapi.length() > 120 ? rapi.substring(0, 120) : rapi;
    }
}
