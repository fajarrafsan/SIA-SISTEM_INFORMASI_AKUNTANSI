package com.projekan.akuntansi.controllers;

import java.time.LocalDate;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.dto.NeracaSaldo;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.config.JwtAuthenticationFilter;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.JwtService;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.NeracaSaldoService;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.services.UserService.HasilPendaftaran;
import com.projekan.akuntansi.services.UserService.HasilVerifikasi;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

@Controller
public class AuthController {

    private final UserService userService;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final NeracaSaldoService neracaSaldoService;
    private final LaporanKeuanganService laporanService;
    private final KonteksPeriode konteksPeriode;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final int masaBerlakuJam;

    public AuthController(UserService userService, AccountService accountService,
            JurnalService jurnalService, NeracaSaldoService neracaSaldoService,
            LaporanKeuanganService laporanService, KonteksPeriode konteksPeriode,
            AuthenticationManager authenticationManager, JwtService jwtService,
            @Value("${app.jwt.expirasi-jam:24}") long masaBerlakuJam) {
        this.userService = userService;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.neracaSaldoService = neracaSaldoService;
        this.laporanService = laporanService;
        this.konteksPeriode = konteksPeriode;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.masaBerlakuJam = Math.toIntExact(masaBerlakuJam);
    }

    @GetMapping("/")
    public String beranda() {
        // Pengunjung tanpa sesi valid akan ditendang ke /login oleh
        // securityConfig; yang sudah login langsung masuk dashboard.
        return "redirect:/dashboard";
    }

    @GetMapping("/register")
    public String formDaftar(Model model) {
        model.addAttribute("user", new User());
        return "register";
    }

    @PostMapping("/register")
    public String prosesDaftar(@Valid @ModelAttribute("user") User user, BindingResult result, Model model,
            RedirectAttributes redirect) {
        if (result.hasErrors()) {
            return "register";
        }
        try {
            HasilPendaftaran hasil = userService.daftar(user);
            if (!hasil.verifikasi().terkirim()) {
                // Email gagal terkirim — jangan biarkan akunnya terkunci menunggu
                // sesuatu yang tidak akan pernah datang. Tautannya ditampilkan
                // langsung di halaman masuk sebagai jalan cadangan.
                redirect.addFlashAttribute("tautanAktivasi", hasil.verifikasi().tautanAktivasi());
                return "redirect:/login?daftar&email-gagal";
            }
            return "redirect:/login?daftar";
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
    public String formLogin() {
        return "login";
    }

    /**
     * Login manual: memeriksa kredensial lewat {@link AuthenticationManager},
     * menolak akun yang belum verifikasi email, lalu menerbitkan token JWT yang
     * disimpan pada cookie HttpOnly sebagai pengganti sesi server.
     */
    @PostMapping("/login")
    public String prosesLogin(@RequestParam String username, @RequestParam String password,
            HttpServletResponse response) {
        User user = userService.findByUsername(username);
        if (user == null) {
            return "redirect:/login?error";
        }
        try {
            authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, password));
        } catch (BadCredentialsException e) {
            return "redirect:/login?error";
        }
        if (!user.isEmailTerverifikasi()) {
            return "redirect:/login?belum-verifikasi";
        }

        String token = jwtService.buatToken(user.getUsername(), user.getRole().name());
        Cookie cookie = new Cookie(JwtAuthenticationFilter.NAMA_COOKIE, token);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(masaBerlakuJam * 3600);
        cookie.setAttribute("SameSite", "Lax");
        response.addCookie(cookie);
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

    /**
     * Dashboard: ringkasan keadaan pembukuan periode terbaru.
     *
     * <p>
     * Yang ditampilkan dipilih berdasarkan apa yang perlu segera ditindaklanjuti
     * — jurnal yang masih draft, neraca yang belum seimbang, akun yang saldonya
     * tidak wajar — bukan sekadar daftar akun.
     */
    @GetMapping("/dashboard")
    public String dashboard(Model model) {
        User pengguna = userService.penggunaSaatIni();
        User user = userService.pemilikPembukuan(pengguna);
        int[] periode = konteksPeriode.periodeBawaan(user);
        int tahun = periode[0];
        int bulan = periode[1];

        List<Account> akun = accountService.semuaAkun(user);
        NeracaSaldo neraca = neracaSaldoService.neracaSaldo(user, tahun, bulan,
                TahapNeracaSaldo.SETELAH_PENYESUAIAN);
        LabaRugi labaRugi = laporanService.labaRugi(user, tahun, bulan);

        model.addAttribute("user", pengguna);
        model.addAttribute("accounts", akun);
        model.addAttribute("jumlahAkun", akun.size());
        model.addAttribute("jumlahAkunAktif", akun.stream().filter(Account::isAktif).count());
        model.addAttribute("jumlahDraft", jurnalService.jumlahDraft(user));
        model.addAttribute("neracaSaldo", neraca);
        model.addAttribute("labaRugi", labaRugi);
        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        model.addAttribute("namaBulan", java.time.Month.of(bulan)
                .getDisplayName(java.time.format.TextStyle.FULL, new java.util.Locale("id", "ID")));
        model.addAttribute("hariIni", LocalDate.now());
        konteksPeriode.isi(model, user, tahun, bulan);

        return "dashboard";
    }
}
