package com.projekan.akuntansi.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.config.AlamatKlien;
import com.projekan.akuntansi.config.CookieMasuk;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.JwtService;
import com.projekan.akuntansi.services.MasukService;
import com.projekan.akuntansi.services.SandiService;
import com.projekan.akuntansi.services.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** Halaman web untuk password yang lupa atau ingin diganti. */
@Controller
public class SandiController {

    private final SandiService sandiService;
    private final MasukService masukService;
    private final UserService userService;
    private final JwtService jwtService;

    public SandiController(SandiService sandiService, MasukService masukService, UserService userService,
            JwtService jwtService) {
        this.sandiService = sandiService;
        this.masukService = masukService;
        this.userService = userService;
        this.jwtService = jwtService;
    }

    @GetMapping("/lupa-password")
    public String formLupa() {
        return "lupa-password";
    }

    @PostMapping("/lupa-password")
    public String kirimTautan(@RequestParam String usernameAtauEmail, HttpServletRequest request,
            RedirectAttributes redirect) {
        try {
            masukService.batasiLupaPassword(AlamatKlien.dari(request), usernameAtauEmail);
            sandiService.mintaTautan(usernameAtauEmail);
            redirect.addFlashAttribute("keterangan", sandiService.keteranganLupa());
        } catch (AkuntansiException e) {
            redirect.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/lupa-password";
    }

    /** Membuka tautan tidak menghabiskannya, karena aplikasi email bisa membukanya lebih dulu untuk pratinjau. */
    @GetMapping("/atur-ulang-password")
    public String formAturUlang(@RequestParam(required = false) String token, Model model) {
        model.addAttribute("token", token);
        model.addAttribute("berlaku", sandiService.tautanBerlaku(token));
        return "atur-ulang-password";
    }

    @PostMapping("/atur-ulang-password")
    public String aturUlang(@RequestParam String token, @RequestParam String password, Model model,
            RedirectAttributes redirect) {
        try {
            User user = sandiService.aturUlang(token, password);
            redirect.addFlashAttribute("sukses", "Kata sandi " + user.getUsername()
                    + " sudah diganti. Silakan masuk di sini atau di aplikasi HP.");
            return "redirect:/login";
        } catch (AkuntansiException e) {
            model.addAttribute("error", e.getMessage());
            return formAturUlang(token, model);
        }
    }

    @GetMapping("/ganti-password")
    public String formGanti() {
        return "ganti-password";
    }

    @PostMapping("/ganti-password")
    public String ganti(@RequestParam String passwordLama, @RequestParam String passwordBaru,
            @RequestParam String ulangi, HttpServletRequest request, HttpServletResponse response,
            RedirectAttributes redirect) {
        try {
            if (!passwordBaru.equals(ulangi)) {
                throw new AkuntansiException("Ulangan kata sandi barunya tidak sama.");
            }
            User user = sandiService.ganti(userService.penggunaSaatIni().getId(), passwordLama, passwordBaru);
            CookieMasuk.pasang(request, response, jwtService.tokenWeb(user));
            redirect.addFlashAttribute("sukses", "Kata sandi sudah diganti.");
        } catch (AkuntansiException e) {
            redirect.addFlashAttribute("galat", e.getMessage());
        }
        return "redirect:/ganti-password";
    }
}
