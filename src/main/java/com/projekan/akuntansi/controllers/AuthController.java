package com.projekan.akuntansi.controllers;

import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;

import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.dto.NeracaSaldo;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.NeracaSaldoService;
import com.projekan.akuntansi.services.UserService;

import jakarta.validation.Valid;

@Controller
public class AuthController {

    private final UserService userService;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final NeracaSaldoService neracaSaldoService;
    private final LaporanKeuanganService laporanService;
    private final KonteksPeriode konteksPeriode;

    public AuthController(UserService userService, AccountService accountService,
            JurnalService jurnalService, NeracaSaldoService neracaSaldoService,
            LaporanKeuanganService laporanService, KonteksPeriode konteksPeriode) {
        this.userService = userService;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.neracaSaldoService = neracaSaldoService;
        this.laporanService = laporanService;
        this.konteksPeriode = konteksPeriode;
    }

    @GetMapping("/register")
    public String formDaftar(Model model) {
        model.addAttribute("user", new User());
        return "register";
    }

    @PostMapping("/register")
    public String prosesDaftar(@Valid @ModelAttribute("user") User user, BindingResult result, Model model) {
        if (result.hasErrors()) {
            return "register";
        }
        try {
            userService.daftar(user);
            return "redirect:/login?daftar";
        } catch (AkuntansiException e) {
            model.addAttribute("error", e.getMessage());
            return "register";
        }
    }

    @GetMapping("/login")
    public String formLogin() {
        return "login";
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
        User user = userService.penggunaSaatIni();
        int[] periode = konteksPeriode.periodeBawaan(user);
        int tahun = periode[0];
        int bulan = periode[1];

        List<Account> akun = accountService.semuaAkun(user);
        NeracaSaldo neraca = neracaSaldoService.neracaSaldo(user, tahun, bulan,
                TahapNeracaSaldo.SETELAH_PENYESUAIAN);
        LabaRugi labaRugi = laporanService.labaRugi(user, tahun, bulan);

        model.addAttribute("user", user);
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
