package com.projekan.akuntansi.controllers;

import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AkuntansiException;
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
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public String daftar(Model model) {
        User user = userService.pembukuanSaatIni();
        Map<YearMonth, PeriodeOption> periode = new TreeMap<>(Comparator.reverseOrder());
        periodeService.daftar(user).forEach(buku -> periode.put(YearMonth.of(buku.getTahun(), buku.getBulan()),
                new PeriodeOption(buku.getTahun(), buku.getBulan(), 0, 0, buku.getStatus())));
        konteksPeriode.daftar(user)
                .forEach(p -> periode.put(YearMonth.of(p.getTahun(), p.getBulan()), p));

        model.addAttribute("user", user);
        model.addAttribute("daftarPeriode", List.copyOf(periode.values()));
        model.addAttribute("jumlahTertutup", periode.values().stream().filter(PeriodeOption::isTertutup).count());
        return "periode";
    }

    @GetMapping("/{tahun}/{bulan}")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public String pratinjau(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("pratinjau", penutupanService.pratinjau(user, tahun, bulan));
        model.addAttribute("buku", periodeService.cari(user, tahun, bulan).orElse(null));
        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        model.addAttribute("labelPeriode", KonteksPeriode.namaBulan(bulan) + " " + tahun);
        model.addAttribute("tanggalPenutupan", PeriodeService.akhirBulan(tahun, bulan));
        return "periode-detail";
    }

    @PostMapping("/{tahun}/{bulan}/tutup")
    @PreAuthorize("hasRole('MANAJER')")
    public String tutup(@PathVariable int tahun, @PathVariable int bulan, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        try {
            List<Jurnal> dibuat = penutupanService.tutup(user, tahun, bulan);
            redirect.addFlashAttribute("sukses",
                    "Periode ditutup. " + dibuat.size() + " jurnal penutup dibuat.");
        } catch (AkuntansiException e) {
            redirect.addFlashAttribute("galat", e.getMessage());
        }
        return "redirect:/periode/" + tahun + "/" + bulan;
    }

    @PostMapping("/{tahun}/{bulan}/buka")
    @PreAuthorize("hasRole('MANAJER')")
    public String buka(@PathVariable int tahun, @PathVariable int bulan, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        try {
            int dihapus = penutupanService.bukaKembali(user, tahun, bulan);
            redirect.addFlashAttribute("sukses",
                    "Periode dibuka kembali. " + dihapus + " jurnal penutup dihapus.");
        } catch (AkuntansiException e) {
            redirect.addFlashAttribute("galat", e.getMessage());
        }
        return "redirect:/periode/" + tahun + "/" + bulan;
    }
}
