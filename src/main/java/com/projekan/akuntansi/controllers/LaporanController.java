package com.projekan.akuntansi.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;

import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

/**
 * Laporan keuangan.
 *
 * <p>
 * Sebelumnya hanya laba rugi yang tersedia, dan menu Laporan Keuangan di
 * sidebar menunjuk ke {@code /laporan/show} yang tidak dipetakan controller mana
 * pun sehingga selalu berujung galat. Sekarang keempat laporan tersedia dan
 * saling terhubung: laba rugi menentukan laba, laporan perubahan modal
 * memindahkannya ke ekuitas, dan neraca menampilkan posisinya.
 */
@Controller
@RequestMapping("/laporan")
public class LaporanController {

    private final LaporanKeuanganService laporanService;
    private final PeriodeService periodeService;
    private final UserService userService;
    private final KonteksPeriode konteksPeriode;

    public LaporanController(LaporanKeuanganService laporanService, PeriodeService periodeService,
            UserService userService, KonteksPeriode konteksPeriode) {
        this.laporanService = laporanService;
        this.periodeService = periodeService;
        this.userService = userService;
        this.konteksPeriode = konteksPeriode;
    }

    @GetMapping("/show")
    public String daftarLaporan(Model model) {
        User user = userService.pembukuanSaatIni();
        int[] bawaan = konteksPeriode.periodeBawaan(user);
        model.addAttribute("user", user);
        model.addAttribute("tahunBawaan", bawaan[0]);
        model.addAttribute("bulanBawaan", bawaan[1]);
        konteksPeriode.isi(model, user, null, null);
        return "laporan";
    }

    @GetMapping("/laba-rugi/{tahun}/{bulan}")
    public String labaRugi(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("labaRugi", laporanService.labaRugi(user, tahun, bulan));
        isiKonteks(model, user, tahun, bulan);
        return "laba-rugi";
    }

    @GetMapping("/perubahan-modal/{tahun}/{bulan}")
    public String perubahanModal(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("perubahanModal", laporanService.perubahanModal(user, tahun, bulan));
        isiKonteks(model, user, tahun, bulan);
        return "perubahan-modal";
    }

    @GetMapping("/neraca/{tahun}/{bulan}")
    public String neraca(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("neraca", laporanService.neraca(user, tahun, bulan));
        isiKonteks(model, user, tahun, bulan);
        return "neraca";
    }

    private void isiKonteks(Model model, User user, int tahun, int bulan) {
        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        model.addAttribute("periodeTertutup", periodeService.tertutup(user, tahun, bulan));
        konteksPeriode.isi(model, user, tahun, bulan);
    }
}
