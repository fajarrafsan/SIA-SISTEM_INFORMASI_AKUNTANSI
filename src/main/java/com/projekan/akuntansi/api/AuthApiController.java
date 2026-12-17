package com.projekan.akuntansi.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.HasilDaftar;
import com.projekan.akuntansi.api.ApiDto.HasilMasuk;
import com.projekan.akuntansi.api.ApiDto.PenggunaDto;
import com.projekan.akuntansi.api.ApiDto.Pesan;
import com.projekan.akuntansi.api.ApiDto.Status;
import com.projekan.akuntansi.config.AlamatKlien;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JwtService;
import com.projekan.akuntansi.services.MasukService;
import com.projekan.akuntansi.services.SandiService;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.services.UserService.HasilPendaftaran;
import com.projekan.akuntansi.services.UserService.HasilVerifikasi;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

/**
 * Autentikasi aplikasi mobile.
 *
 * <p>
 * Aturannya sama dengan login web karena keduanya lewat {@link MasukService}:
 * percobaan dibatasi, dan akun yang emailnya belum diverifikasi atau belum
 * disetujui manajer ditolak. Bedanya, token JWT dikembalikan di badan respons untuk disimpan
 * aplikasi, bukan dipasang sebagai cookie.
 */
@RestController
@RequestMapping("/api")
public class AuthApiController {

    private final UserService userService;
    private final MasukService masukService;
    private final SandiService sandiService;
    private final JwtService jwtService;

    public AuthApiController(UserService userService, MasukService masukService, SandiService sandiService,
            JwtService jwtService) {
        this.userService = userService;
        this.masukService = masukService;
        this.sandiService = sandiService;
        this.jwtService = jwtService;
    }

    /** Pemeriksaan sederhana bahwa alamat server benar; dipakai layar pengaturan server. */
    @GetMapping("/status")
    public Status status() {
        return new Status("SIA-Net", 1);
    }

    @PostMapping("/auth/login")
    public HasilMasuk masuk(@Valid @RequestBody ApiPermintaan.Masuk permintaan, HttpServletRequest request) {
        return hasilMasuk(masukService.masuk(permintaan.username(), permintaan.password(),
                AlamatKlien.dari(request)));
    }

    /** Menukar token yang masih berlaku dengan yang baru, supaya HP yang rutin dipakai tidak perlu masuk lagi. */
    @PostMapping("/auth/perpanjang")
    public HasilMasuk perpanjang() {
        return hasilMasuk(userService.penggunaSaatIni());
    }

    /** Mengganti password sendiri. Perangkat lain langsung keluar; perangkat ini memakai token di jawabannya. */
    @PostMapping("/auth/password")
    public HasilMasuk gantiPassword(@Valid @RequestBody ApiPermintaan.GantiPassword permintaan) {
        return hasilMasuk(sandiService.ganti(userService.penggunaSaatIni().getId(), permintaan.passwordLama(),
                permintaan.passwordBaru()));
    }

    /** Meminta tautan pembuatan password baru lewat email. Jawabannya sama, ada atau tidak akunnya. */
    @PostMapping("/auth/lupa-password")
    public Pesan lupaPassword(@Valid @RequestBody ApiPermintaan.KirimUlang permintaan, HttpServletRequest request) {
        masukService.batasiLupaPassword(AlamatKlien.dari(request), permintaan.usernameAtauEmail());
        sandiService.mintaTautan(permintaan.usernameAtauEmail());
        return new Pesan(sandiService.keteranganLupa());
    }

    private HasilMasuk hasilMasuk(User user) {
        JwtService.TokenMasuk token = jwtService.tokenHp(user);
        return new HasilMasuk(token.nilai(), token.berlakuDetik(), PenggunaDto.dari(user));
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public HasilDaftar daftar(@Valid @RequestBody ApiPermintaan.Daftar permintaan, HttpServletRequest request) {
        masukService.batasiPendaftaran(AlamatKlien.dari(request));
        HasilPendaftaran hasil = userService.daftar(permintaan.username(), permintaan.email(),
                permintaan.password());
        HasilVerifikasi verifikasi = hasil.verifikasi();
        String pesan = verifikasi.terkirim()
                ? "Akun berhasil dibuat. Buka email Anda dan klik tautan verifikasi sebelum masuk."
                : "Akun berhasil dibuat, tetapi email verifikasi gagal terkirim. "
                        + "Buka tautan aktivasi berikut untuk mengaktifkan akun.";
        return new HasilDaftar(pesan, verifikasi.terkirim(), verifikasi.tautanAktivasi(),
                hasil.user().getStatusAkses() == StatusAkses.MENUNGGU);
    }

    @PostMapping("/auth/kirim-ulang-verifikasi")
    public HasilDaftar kirimUlang(@Valid @RequestBody ApiPermintaan.KirimUlang permintaan,
            HttpServletRequest request) {
        masukService.batasiKirimUlang(AlamatKlien.dari(request), permintaan.usernameAtauEmail());
        HasilVerifikasi hasil = userService.kirimUlangVerifikasi(permintaan.usernameAtauEmail().trim());
        String pesan = hasil.terkirim()
                ? "Tautan verifikasi baru sudah dikirim ke email Anda."
                : "Email gagal terkirim. Buka tautan aktivasi berikut untuk mengaktifkan akun.";
        return new HasilDaftar(pesan, hasil.terkirim(), hasil.tautanAktivasi(), false);
    }

    @GetMapping("/auth/saya")
    public PenggunaDto saya() {
        return PenggunaDto.dari(userService.penggunaSaatIni());
    }

    /**
     * JWT bersifat stateless sehingga tidak ada sesi server yang perlu dihapus;
     * endpoint ini disediakan agar klien punya titik keluar yang jelas.
     */
    @PostMapping("/auth/logout")
    public Pesan keluar() {
        return new Pesan("Berhasil keluar.");
    }
}
