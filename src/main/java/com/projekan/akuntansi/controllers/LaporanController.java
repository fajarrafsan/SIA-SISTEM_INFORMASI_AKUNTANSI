package com.projekan.akuntansi.controllers;

import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.models.StatusPeriode;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

@Controller
@RequestMapping("/laporan")
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class LaporanController {

    private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");
    private static final DateTimeFormatter TANGGAL = DateTimeFormatter.ofPattern("d MMMM uuuu",
            Locale.forLanguageTag("id-ID"));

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
    public String daftarLaporan(@RequestParam(name = "periode", required = false) String pilihan, Model model) {
        User user = userService.pembukuanSaatIni();
        List<PeriodeOption> arsip = konteksPeriode.daftar(user);
        YearMonth bawaan = arsip.isEmpty() ? YearMonth.now(JAKARTA)
                : YearMonth.of(arsip.get(0).getTahun(), arsip.get(0).getBulan());
        YearMonth aktif = pilihPeriode(pilihan, bawaan);
        int tahun = aktif.getYear();
        int bulan = aktif.getMonthValue();

        isiKonteks(model, user, aktif, arsip);
        model.addAttribute("labaRugi", laporanService.labaRugi(user, tahun, bulan));
        model.addAttribute("perubahanModal", laporanService.perubahanModal(user, tahun, bulan));
        model.addAttribute("neraca", laporanService.neraca(user, tahun, bulan));
        return "laporan";
    }

    @GetMapping("/laba-rugi/{tahun}/{bulan}")
    public String labaRugi(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("labaRugi", laporanService.labaRugi(user, tahun, bulan));
        isiKonteks(model, user, YearMonth.of(tahun, bulan), konteksPeriode.daftar(user));
        return "laba-rugi";
    }

    @GetMapping("/perubahan-modal/{tahun}/{bulan}")
    public String perubahanModal(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("perubahanModal", laporanService.perubahanModal(user, tahun, bulan));
        isiKonteks(model, user, YearMonth.of(tahun, bulan), konteksPeriode.daftar(user));
        return "perubahan-modal";
    }

    @GetMapping("/neraca/{tahun}/{bulan}")
    public String neraca(@PathVariable int tahun, @PathVariable int bulan, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("neraca", laporanService.neraca(user, tahun, bulan));
        isiKonteks(model, user, YearMonth.of(tahun, bulan), konteksPeriode.daftar(user));
        return "neraca";
    }

    private void isiKonteks(Model model, User user, YearMonth aktif, List<PeriodeOption> arsip) {
        Map<YearMonth, PeriodeOption> pilihan = new TreeMap<>(Comparator.reverseOrder());
        periodeService.daftar(user).forEach(buku -> pilihan.put(YearMonth.of(buku.getTahun(), buku.getBulan()),
                new PeriodeOption(buku.getTahun(), buku.getBulan(), 0, 0, buku.getStatus())));
        arsip.forEach(baris -> pilihan.put(YearMonth.of(baris.getTahun(), baris.getBulan()), baris));
        YearMonth sekarang = YearMonth.now(JAKARTA);
        pilihan.putIfAbsent(sekarang, periodeKosong(sekarang));
        PeriodeOption terpilih = pilihan.computeIfAbsent(aktif, this::periodeKosong);
        String tanggalAkhir = aktif.atEndOfMonth().format(TANGGAL);

        model.addAttribute("user", user);
        model.addAttribute("tahun", aktif.getYear());
        model.addAttribute("bulan", aktif.getMonthValue());
        model.addAttribute("periodeAktif", aktif);
        model.addAttribute("pilihanPeriodeLaporan", pilihan);
        model.addAttribute("periodeTerpilih", terpilih);
        model.addAttribute("labelPeriode", terpilih.getLabel());
        model.addAttribute("periodeTertutup", terpilih.isTertutup());
        model.addAttribute("tanggalAkhir", tanggalAkhir);
        model.addAttribute("rentangTanggal", "1–" + tanggalAkhir);
    }

    private PeriodeOption periodeKosong(YearMonth bulan) {
        return new PeriodeOption(bulan.getYear(), bulan.getMonthValue(), 0, 0, StatusPeriode.TERBUKA);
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
}
