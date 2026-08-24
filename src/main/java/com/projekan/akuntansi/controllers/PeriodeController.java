package com.projekan.akuntansi.controllers;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.PenutupanService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

/**
 * Penutupan buku dan pengelolaan periode.
 *
 * <p>
 * Menutup periode adalah tindakan yang mengubah pembukuan secara luas, jadi
 * wewenangnya dibatasi pada manajer dan selalu didahului halaman pratinjau yang
 * menunjukkan apa yang akan terjadi.
 */
@Controller
@RequestMapping("/periode")
public class PeriodeController {

    private final PeriodeService periodeService;
    private final PenutupanService penutupanService;
    private final UserService userService;
    private final KonteksPeriode konteksPeriode;

    public PeriodeController(PeriodeService periodeService, PenutupanService penutupanService,
            UserService userService, KonteksPeriode konteksPeriode) {
        this.periodeService = periodeService;
        this.penutupanService = penutupanService;
        this.userService = userService;
        this.konteksPeriode = konteksPeriode;
    }

    @GetMapping
    public String daftar(Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("user", user);
        model.addAttribute("periodeTercatat", periodeService.daftar(user));
        konteksPeriode.isi(model, user, null, null);
        return "periode";
    }

    @GetMapping("/{tahun}/{bulan}")
    public String pratinjau(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("pratinjau", penutupanService.pratinjau(user, tahun, bulan));
        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        konteksPeriode.isi(model, user, tahun, bulan);
        return "periode-detail";
    }

    @PostMapping("/{tahun}/{bulan}/tutup")
    @PreAuthorize("hasRole('MANAJER')")
    public String tutup(@PathVariable int tahun, @PathVariable int bulan, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        List<Jurnal> dibuat = penutupanService.tutup(user, tahun, bulan);

        redirect.addFlashAttribute("sukses", String.format(
                "Periode berhasil ditutup. %d jurnal penutup dibuat, dan laba periode ini "
                        + "sudah berpindah ke Modal.",
                dibuat.size()));
        return "redirect:/periode/" + tahun + "/" + bulan;
    }

    @PostMapping("/{tahun}/{bulan}/buka")
    @PreAuthorize("hasRole('MANAJER')")
    public String buka(@PathVariable int tahun, @PathVariable int bulan, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        int dihapus = penutupanService.bukaKembali(user, tahun, bulan);

        redirect.addFlashAttribute("sukses", String.format(
                "Periode dibuka kembali dan %d jurnal penutupnya dihapus, "
                        + "supaya penutupan berikutnya tidak menggandakan pemindahan laba.",
                dihapus));
        return "redirect:/periode/" + tahun + "/" + bulan;
    }
}
