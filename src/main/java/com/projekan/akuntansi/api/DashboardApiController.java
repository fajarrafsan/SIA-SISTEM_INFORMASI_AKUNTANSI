package com.projekan.akuntansi.api;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.DashboardDto;
import com.projekan.akuntansi.api.ApiDto.JurnalRingkasDto;
import com.projekan.akuntansi.api.ApiDto.TrenDto;
import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.dto.NeracaSaldo;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.NeracaSaldoService;
import com.projekan.akuntansi.services.UserService;

/** Ringkasan beranda aplikasi mobile; isinya sejalan dengan halaman dashboard web. */
@RestController
@RequestMapping("/api/dashboard")
public class DashboardApiController {

    private static final int JUMLAH_BULAN_TREN = 6;

    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final LaporanKeuanganService laporanService;
    private final NeracaSaldoService neracaSaldoService;
    private final UserService userService;
    private final ApiPeriode apiPeriode;

    public DashboardApiController(AccountService accountService, JurnalService jurnalService,
            LaporanKeuanganService laporanService, NeracaSaldoService neracaSaldoService,
            UserService userService, ApiPeriode apiPeriode) {
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.laporanService = laporanService;
        this.neracaSaldoService = neracaSaldoService;
        this.userService = userService;
        this.apiPeriode = apiPeriode;
    }

    @GetMapping
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public DashboardDto ringkasan(@RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan) {
        User user = userService.pembukuanSaatIni();
        YearMonth aktif = apiPeriode.pilih(user, tahun, bulan);
        int t = aktif.getYear();
        int b = aktif.getMonthValue();

        LabaRugi labaRugi = laporanService.labaRugi(user, t, b);
        BigDecimal pendapatan = labaRugi.getTotalPendapatan();
        BigDecimal laba = labaRugi.getLabaBersih();
        Integer margin = pendapatan.signum() > 0
                ? laba.movePointRight(2).divide(pendapatan, 0, RoundingMode.HALF_UP).intValue()
                : null;
        NeracaSaldo neracaSaldo = neracaSaldoService.neracaSaldo(user, t, b, TahapNeracaSaldo.SETELAH_PENYESUAIAN);
        List<Account> akun = accountService.semuaAkun(user);
        List<JurnalRingkasDto> terbaru = jurnalService.jurnalTerbaru(user, t, b, 5).stream()
                .map(JurnalRingkasDto::dari)
                .toList();

        return new DashboardDto(apiPeriode.ringkas(user, aktif), pendapatan, labaRugi.getTotalBeban(), laba,
                margin, jurnalService.jumlahDraft(user), jurnalService.jumlahDraft(user, t, b), terbaru,
                neracaSaldo.getTotalDebit(), neracaSaldo.getTotalKredit(), neracaSaldo.isSeimbang(),
                tren(user, aktif, labaRugi), akun.size(), akun.stream().filter(Account::isAktif).count());
    }

    /** Pendapatan dan beban enam bulan terakhir hingga periode aktif. */
    private List<TrenDto> tren(User user, YearMonth aktif, LabaRugi laporanAktif) {
        Set<YearMonth> berjurnal = jurnalService.daftarPeriode(user).stream()
                .map(p -> YearMonth.of(p.getTahun(), p.getBulan()))
                .collect(Collectors.toSet());
        List<TrenDto> hasil = new ArrayList<>(JUMLAH_BULAN_TREN);
        for (int selisih = JUMLAH_BULAN_TREN - 1; selisih >= 0; selisih--) {
            YearMonth periode = aktif.minusMonths(selisih);
            LabaRugi laporan;
            if (selisih == 0) {
                laporan = laporanAktif;
            } else if (berjurnal.contains(periode)) {
                laporan = laporanService.labaRugi(user, periode.getYear(), periode.getMonthValue());
            } else {
                laporan = new LabaRugi(periode.getYear(), periode.getMonthValue(), List.of(), List.of());
            }
            hasil.add(new TrenDto(periode.toString(), ApiDto.namaPeriode(periode), laporan.getTotalPendapatan(),
                    laporan.getTotalBeban()));
        }
        return hasil;
    }
}
