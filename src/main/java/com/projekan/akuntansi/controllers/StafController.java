package com.projekan.akuntansi.controllers;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.services.SandiService;
import com.projekan.akuntansi.services.StafService;

/** Halaman web persetujuan akun staf; hanya untuk manajer. */
@Controller
@RequestMapping("/staf")
@PreAuthorize("hasRole('MANAJER')")
public class StafController {

    private final StafService stafService;
    private final SandiService sandiService;

    public StafController(StafService stafService, SandiService sandiService) {
        this.stafService = stafService;
        this.sandiService = sandiService;
    }

    @GetMapping
    public String daftar(Model model) {
        model.addAttribute("stafList", stafService.daftar());
        return "staf";
    }

    @PostMapping("/{id}/setujui")
    public String setujui(@PathVariable Long id, RedirectAttributes redirect) {
        redirect.addFlashAttribute("sukses", stafService.setujui(id).getUsername() + " sekarang bisa masuk.");
        return "redirect:/staf";
    }

    @PostMapping("/{id}/cabut")
    public String cabut(@PathVariable Long id, RedirectAttributes redirect) {
        redirect.addFlashAttribute("sukses", "Akses " + stafService.cabut(id).getUsername() + " dicabut.");
        return "redirect:/staf";
    }

    /** Password barunya hanya ditampilkan sekali, di halaman yang terbuka setelah ini. */
    @PostMapping("/{id}/password")
    public String passwordBaru(@PathVariable Long id, RedirectAttributes redirect) {
        redirect.addFlashAttribute("sandiBaru", sandiService.buatkanUntukStaf(id));
        return "redirect:/staf";
    }

    @PostMapping("/{id}/tolak")
    public String tolak(@PathVariable Long id, RedirectAttributes redirect) {
        redirect.addFlashAttribute("sukses", "Pendaftaran " + stafService.tolak(id) + " ditolak.");
        return "redirect:/staf";
    }
}
