package com.projekan.akuntansi.controllers;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TreeSet;

import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.akuntansi.dto.GrafikLabaRugi;
import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.NeracaSaldoService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

@Controller
public class DashboardController {

    private static final int JUMLAH_BULAN_TREN = 6;
    private static final DateTimeFormatter NAMA_PERIODE = DateTimeFormatter.ofPattern("MMMM uuuu",
            Locale.forLanguageTag("id-ID"));

    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final LaporanKeuanganService laporanService;
    private final NeracaSaldoService neracaSaldoService;
    private final PeriodeService periodeService;
    private final UserService userService;

    public DashboardController(AccountService accountService, JurnalService jurnalService,
            LaporanKeuanganService laporanService, NeracaSaldoService neracaSaldoService,
            PeriodeService periodeService, UserService userService) {
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.laporanService = laporanService;
        this.neracaSaldoService = neracaSaldoService;
        this.periodeService = periodeService;
        this.userService = userService;
    }

    @GetMapping("/dashboard")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public String dashboard(@RequestParam(name = "periode", required = false) String periode, Model model) {
        User user = userService.pembukuanSaatIni();
        LocalDate hariIni = LocalDate.now(ZoneId.of("Asia/Jakarta"));
        YearMonth bulanIni = YearMonth.from(hariIni);
        List<YearMonth> arsip = jurnalService.daftarPeriode(user).stream()
                .map(p -> YearMonth.of(p.getTahun(), p.getBulan()))
                .toList();
        YearMonth bawaan = arsip.isEmpty() ? bulanIni : arsip.get(0);
        YearMonth aktif = pilihPeriode(periode, bawaan);
        int tahun = aktif.getYear();
        int bulan = aktif.getMonthValue();

        LabaRugi labaRugi = laporanService.labaRugi(user, tahun, bulan);
        BigDecimal pendapatan = labaRugi.getTotalPendapatan();
        BigDecimal laba = labaRugi.getLabaBersih();
        List<Account> akun = accountService.semuaAkun(user);
        Set<YearMonth> pilihan = new TreeSet<>(Comparator.reverseOrder());
        pilihan.addAll(arsip);
        periodeService.daftar(user).forEach(p -> pilihan.add(YearMonth.of(p.getTahun(), p.getBulan())));
        pilihan.add(bulanIni);
        pilihan.add(aktif);

        model.addAttribute("tahun", tahun);
        model.addAttribute("bulan", bulan);
        model.addAttribute("periodeAktif", aktif);
        model.addAttribute("labelPeriode", aktif.format(NAMA_PERIODE));
        model.addAttribute("rentangTanggal", "1–" + aktif.lengthOfMonth() + " " + aktif.format(NAMA_PERIODE));
        model.addAttribute("tanggalForm", aktif.equals(bulanIni) ? hariIni : aktif.atDay(1));
        model.addAttribute("pilihanPeriode", pilihan.stream()
                .map(p -> new PilihanPeriode(p, p.format(NAMA_PERIODE)))
                .toList());
        model.addAttribute("statusPeriode", periodeService.status(user, tahun, bulan));
        model.addAttribute("jumlahDraft", jurnalService.jumlahDraft(user));
        model.addAttribute("jumlahDraftPeriode", jurnalService.jumlahDraft(user, tahun, bulan));
        model.addAttribute("jurnalTerbaru", jurnalService.jurnalTerbaru(user, tahun, bulan, 5));
        model.addAttribute("neracaSaldo", neracaSaldoService.neracaSaldo(user, tahun, bulan,
                TahapNeracaSaldo.SETELAH_PENYESUAIAN));
        model.addAttribute("labaRugi", labaRugi);
        model.addAttribute("margin", pendapatan.signum() > 0
                ? laba.movePointRight(2).divide(pendapatan, 0, RoundingMode.HALF_UP).toPlainString()
                : null);
        model.addAttribute("grafik", GrafikLabaRugi.dari(riwayat(user, aktif, arsip, labaRugi)));
        model.addAttribute("awalTren", aktif.minusMonths(JUMLAH_BULAN_TREN - 1).format(NAMA_PERIODE));
        model.addAttribute("jumlahAkun", akun.size());
        model.addAttribute("jumlahAkunAktif", akun.stream().filter(Account::isAktif).count());
        model.addAttribute("akunRingkas", akun.stream().limit(12).toList());
        return "dashboard";
    }

    private List<LabaRugi> riwayat(User user, YearMonth aktif, List<YearMonth> arsip, LabaRugi laporanAktif) {
        List<LabaRugi> laporan = new ArrayList<>(JUMLAH_BULAN_TREN);
        for (int selisih = JUMLAH_BULAN_TREN - 1; selisih > 0; selisih--) {
            YearMonth periode = aktif.minusMonths(selisih);
            int tahun = periode.getYear();
            int bulan = periode.getMonthValue();
            laporan.add(arsip.contains(periode) ? laporanService.labaRugi(user, tahun, bulan)
                    : new LabaRugi(tahun, bulan, List.of(), List.of()));
        }
        laporan.add(laporanAktif);
        return laporan;
    }

    private YearMonth pilihPeriode(String nilai, YearMonth bawaan) {
        if (nilai == null) {
            return bawaan;
        }
        try {
            YearMonth periode = YearMonth.parse(nilai);
            return periode.getYear() >= 1 && periode.getYear() <= 9999 ? periode : bawaan;
        } catch (DateTimeParseException e) {
            return bawaan;
        }
    }

    public record PilihanPeriode(YearMonth periode, String label) {
    }
}
