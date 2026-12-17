package com.projekan.akuntansi.controllers;

import java.util.List;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.akuntansi.dto.BukuBesarAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.BukuBesarService;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.UserService;

@Controller
public class BukuBesarController {

    private final BukuBesarService bukuBesarService;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final UserService userService;
    private final KonteksPeriode konteksPeriode;

    public BukuBesarController(BukuBesarService bukuBesarService, AccountService accountService,
            JurnalService jurnalService, UserService userService, KonteksPeriode konteksPeriode) {
        this.bukuBesarService = bukuBesarService;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.userService = userService;
        this.konteksPeriode = konteksPeriode;
    }

    @GetMapping("/buku-besar/show")
    public String arsip(Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("user", user);
        konteksPeriode.isi(model, user, null, null);
        return "buku-besar";
    }

    /**
     * Buku besar satu periode.
     *
     * <p>
     * Seluruh perhitungan dilakukan di server. Sebelumnya saldo berjalan dihitung
     * di JavaScript pada halaman, sehingga tidak bisa diuji, tidak bisa dipakai
     * ulang oleh neraca saldo, dan bisa diubah siapa saja dari peramban.
     */
    @GetMapping("/buku-besar/{tahun}/{bulan}")
    public String bukuBesarPeriode(@PathVariable int tahun, @PathVariable int bulan,
            @RequestParam(value = "akun", required = false) Long akunId,
            @RequestParam(value = "tahap", required = false) String tahapSlug,
            Model model) {

        User user = userService.pembukuanSaatIni();
        TahapNeracaSaldo tahap = tahapSlug == null
                ? TahapNeracaSaldo.SETELAH_PENYESUAIAN
                : TahapNeracaSaldo.dariSlug(tahapSlug);

        List<Account> semuaAkun = accountService.semuaAkun(user);
        List<BukuBesarAkun> ringkasan = bukuBesarService.ringkasanBukuBesar(user, tahun, bulan, tahap);

        Long terpilih = akunId;
        if (terpilih == null && !ringkasan.isEmpty()) {
            terpilih = ringkasan.get(0).getAccount().getId();
        }

        model.addAttribute("accounts", semuaAkun);
        model.addAttribute("ringkasan", ringkasan);
        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        model.addAttribute("tahap", tahap);
        model.addAttribute("tahapList", TahapNeracaSaldo.values());
        model.addAttribute("akunTerpilih", terpilih);

        if (terpilih != null) {
            model.addAttribute("bukuBesar",
                    bukuBesarService.bukuBesar(user, terpilih, tahun, bulan, tahap));
        }
        // Dipakai halaman untuk menjelaskan mengapa ketiga tahap bisa tampil sama.
        model.addAttribute("adaPenyesuaian",
                jurnalService.adaJurnalBertipe(user, tahun, bulan, TipeJurnal.PENYESUAIAN));
        model.addAttribute("adaPenutup",
                jurnalService.adaJurnalBertipe(user, tahun, bulan, TipeJurnal.PENUTUP));
        konteksPeriode.isi(model, user, tahun, bulan);

        return "buku-besar-detail";
    }
}
