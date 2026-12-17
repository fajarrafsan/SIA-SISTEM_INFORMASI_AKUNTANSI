package com.projekan.akuntansi.controllers;

import java.security.Principal;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.config.AlamatKlien;
import com.projekan.akuntansi.config.CookieMasuk;
import com.projekan.akuntansi.dto.FormDaftar;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.GagalMasukException;
import com.projekan.akuntansi.services.JwtService;
import com.projekan.akuntansi.services.MasukService;
import com.projekan.akuntansi.services.TerlaluSeringException;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.services.UserService.HasilPendaftaran;
import com.projekan.akuntansi.services.UserService.HasilVerifikasi;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

@Controller
public class AuthController {

    private final UserService userService;
    private final MasukService masukService;
    private final JwtService jwtService;

    public AuthController(UserService userService, MasukService masukService, JwtService jwtService) {
        this.userService = userService;
        this.masukService = masukService;
        this.jwtService = jwtService;
    }

    @GetMapping("/")
    public String beranda() {
        // Pengunjung tanpa sesi valid akan ditendang ke /login oleh
        // securityConfig; yang sudah login langsung masuk dashboard.
        return "redirect:/dashboard";
    }

    @GetMapping("/register")
    public String formDaftar(Model model) {
        model.addAttribute("user", new FormDaftar());
        return "register";
    }

    @PostMapping("/register")
    public String prosesDaftar(@Valid @ModelAttribute("user") FormDaftar form, BindingResult result, Model model,
            RedirectAttributes redirect, HttpServletRequest request) {
        if (result.hasErrors()) {
            return "register";
        }
        try {
            masukService.batasiPendaftaran(AlamatKlien.dari(request));
            HasilPendaftaran hasil = userService.daftar(form.getUsername(), form.getEmail(), form.getPassword());
            String persetujuan = hasil.user().getStatusAkses() == StatusAkses.MENUNGGU ? "&persetujuan" : "";
            if (!hasil.verifikasi().terkirim()) {
                // Email gagal terkirim — jangan biarkan akunnya terkunci menunggu
                // sesuatu yang tidak akan pernah datang. Tautannya ditampilkan
                // langsung di halaman masuk sebagai jalan cadangan.
                redirect.addFlashAttribute("tautanAktivasi", hasil.verifikasi().tautanAktivasi());
                return "redirect:/login?daftar&email-gagal" + persetujuan;
            }
            return "redirect:/login?daftar" + persetujuan;
        } catch (AkuntansiException e) {
            model.addAttribute("error", e.getMessage());
            return "register";
        }
    }

    /**
     * Kirim ulang tautan verifikasi bagi akun yang belum aktif.
     *
     * <p>
     * Jalan keluar untuk kebuntuan: bila pengiriman pertama gagal, pengguna
     * tidak bisa mendaftar ulang (email sudah dipakai) dan tidak bisa masuk
     * (belum terverifikasi). Tanpa jalur ini akunnya terkunci permanen.
     */
    @PostMapping("/kirim-ulang-verifikasi")
    public String kirimUlangVerifikasi(@RequestParam String usernameAtauEmail, RedirectAttributes redirect) {
        try {
            HasilVerifikasi hasil = userService.kirimUlangVerifikasi(usernameAtauEmail);
            if (hasil.terkirim()) {
                redirect.addFlashAttribute("sukses", "Tautan verifikasi baru sudah dikirim ke email Anda.");
            } else {
                redirect.addFlashAttribute("tautanAktivasi", hasil.tautanAktivasi());
            }
        } catch (AkuntansiException e) {
            redirect.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/login";
    }

    @GetMapping("/login")
    public String formLogin(Principal principal, Model model) {
        model.addAttribute("bisaKirimUlang", principal != null);
        return "login";
    }

    /**
     * Login manual lewat {@link MasukService}, lalu menerbitkan token JWT yang
     * disimpan pada cookie HttpOnly sebagai pengganti sesi server.
     */
    @PostMapping("/login")
    public String prosesLogin(@RequestParam String username, @RequestParam String password,
            HttpServletRequest request, HttpServletResponse response, RedirectAttributes redirect) {
        User user;
        try {
            user = masukService.masuk(username, password, AlamatKlien.dari(request));
        } catch (GagalMasukException e) {
            return switch (e.getAlasan()) {
                case SALAH -> "redirect:/login?error";
                case BELUM_VERIFIKASI -> "redirect:/login?belum-verifikasi";
                case MENUNGGU, DICABUT -> {
                    redirect.addFlashAttribute("ditolak", e.getMessage());
                    yield "redirect:/login";
                }
            };
        } catch (TerlaluSeringException e) {
            redirect.addFlashAttribute("ditolak", e.getMessage());
            return "redirect:/login";
        }

        CookieMasuk.pasang(request, response, jwtService.tokenWeb(user));
        return "redirect:/dashboard";
    }

    /**
     * Tautan dari email aktivasi: menandai pemilik akun sebagai terverifikasi.
     */
    @GetMapping("/verifikasi-email")
    public String verifikasiEmail(@RequestParam(required = false) String token) {
        boolean berhasil = token != null && userService.verifikasiEmail(token);
        return "redirect:/login?" + (berhasil ? "terverifikasi" : "verifikasi-gagal");
    }
}
