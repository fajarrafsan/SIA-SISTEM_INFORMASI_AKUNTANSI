package com.projekan.akuntansi.api;

import java.time.YearMonth;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.JurnalDto;
import com.projekan.akuntansi.api.ApiDto.PeriodeDto;
import com.projekan.akuntansi.api.ApiDto.PratinjauPenutupanDto;
import com.projekan.akuntansi.api.ApiDto.Pesan;
import com.projekan.akuntansi.dto.PratinjauPenutupan;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.PeriodeAkuntansi;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.PenutupanService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.UserService;

/** Daftar periode, pratinjau penutupan buku, serta tutup dan buka kembali periode. */
@RestController
@RequestMapping("/api/periode")
public class PeriodeApiController {

    private final PeriodeService periodeService;
    private final PenutupanService penutupanService;
    private final UserService userService;
    private final ApiPeriode apiPeriode;

    public PeriodeApiController(PeriodeService periodeService, PenutupanService penutupanService,
            UserService userService, ApiPeriode apiPeriode) {
        this.periodeService = periodeService;
        this.penutupanService = penutupanService;
        this.userService = userService;
        this.apiPeriode = apiPeriode;
    }

    @GetMapping
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public List<PeriodeDto> daftar() {
        return apiPeriode.semua(userService.pembukuanSaatIni());
    }

    @GetMapping("/{tahun}/{bulan}")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PratinjauPenutupanDto pratinjau(@PathVariable int tahun, @PathVariable int bulan) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        PratinjauPenutupan p = penutupanService.pratinjau(user, tahun, bulan);
        PeriodeAkuntansi buku = periodeService.cari(user, tahun, bulan).orElse(null);
        return new PratinjauPenutupanDto(apiPeriode.ringkas(user, periode), PeriodeService.akhirBulan(tahun, bulan),
                p.isSudahTertutup(), p.getJumlahDraft(), p.isBisaDitutup(), p.getPenghalang(),
                p.getLabaRugi().getTotalPendapatan(), p.getLabaRugi().getTotalBeban(),
                p.getLabaRugi().getLabaBersih(), p.getPrive(), p.getNeracaSaldo().isSeimbang(),
                p.getJurnalPenutup().stream().map(JurnalDto::dari).toList(),
                buku == null ? null : buku.getDitutupPada(), buku == null ? null : buku.getDitutupOleh());
    }

    @PostMapping("/{tahun}/{bulan}/tutup")
    @PreAuthorize("hasRole('MANAJER')")
    public Pesan tutup(@PathVariable int tahun, @PathVariable int bulan) {
        User user = userService.pembukuanSaatIni();
        apiPeriode.pilih(user, tahun, bulan);
        List<Jurnal> dibuat = penutupanService.tutup(user, tahun, bulan);
        return new Pesan("Periode ditutup. " + dibuat.size() + " jurnal penutup dibuat.");
    }

    @PostMapping("/{tahun}/{bulan}/buka")
    @PreAuthorize("hasRole('MANAJER')")
    public Pesan buka(@PathVariable int tahun, @PathVariable int bulan) {
        User user = userService.pembukuanSaatIni();
        apiPeriode.pilih(user, tahun, bulan);
        int dihapus = penutupanService.bukaKembali(user, tahun, bulan);
        return new Pesan("Periode dibuka kembali. " + dihapus + " jurnal penutup dihapus.");
    }
}
