package com.projekan.akuntansi.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.NeracaSaldoService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

@Controller
public class NeracaSaldoController {

    private final NeracaSaldoService neracaSaldoService;
    private final PeriodeService periodeService;
    private final JurnalService jurnalService;
    private final UserService userService;
    private final KonteksPeriode konteksPeriode;

    public NeracaSaldoController(NeracaSaldoService neracaSaldoService, PeriodeService periodeService,
            JurnalService jurnalService, UserService userService, KonteksPeriode konteksPeriode) {
        this.neracaSaldoService = neracaSaldoService;
        this.periodeService = periodeService;
        this.jurnalService = jurnalService;
        this.userService = userService;
        this.konteksPeriode = konteksPeriode;
    }

    @GetMapping("/neraca/show")
    public String arsip(Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("user", user);
        konteksPeriode.isi(model, user, null, null);
        return "neraca-show";
    }

    /**
     * Neraca saldo pada salah satu dari tiga tahapnya.
     *
     * <p>
     * Ketiganya dihitung dari data yang sama dan hanya dibedakan oleh jenis
     * jurnal yang ikut dijumlahkan, sehingga tahap 4, 6, dan 9 dari siklus
     * akuntansi tersedia tanpa tabel tambahan.
     */
    @GetMapping("/neraca/{tahun}/{bulan}")
    public String neracaSaldo(@PathVariable int tahun, @PathVariable int bulan,
            @RequestParam(value = "tahap", required = false) String tahapSlug, Model model) {

        User user = userService.pembukuanSaatIni();
        TahapNeracaSaldo tahap = tahapSlug == null
                ? TahapNeracaSaldo.SEBELUM_PENYESUAIAN
                : TahapNeracaSaldo.dariSlug(tahapSlug);

        model.addAttribute("neracaSaldo", neracaSaldoService.neracaSaldo(user, tahun, bulan, tahap));
        model.addAttribute("tahap", tahap);
        model.addAttribute("tahapList", TahapNeracaSaldo.values());
        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        model.addAttribute("periodeTertutup", periodeService.tertutup(user, tahun, bulan));
        // Dipakai halaman untuk menjelaskan mengapa ketiga tahap bisa tampil sama.
        model.addAttribute("adaPenyesuaian",
                jurnalService.adaJurnalBertipe(user, tahun, bulan, TipeJurnal.PENYESUAIAN));
        model.addAttribute("adaPenutup",
                jurnalService.adaJurnalBertipe(user, tahun, bulan, TipeJurnal.PENUTUP));
        konteksPeriode.isi(model, user, tahun, bulan);

        return "show-neraca-saldo";
    }
}
