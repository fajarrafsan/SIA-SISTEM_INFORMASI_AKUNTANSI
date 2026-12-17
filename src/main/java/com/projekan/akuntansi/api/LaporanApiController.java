package com.projekan.akuntansi.api;

import java.time.YearMonth;

import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.BarisBukuBesarDto;
import com.projekan.akuntansi.api.ApiDto.BukuBesarDto;
import com.projekan.akuntansi.api.ApiDto.DaftarBukuBesarDto;
import com.projekan.akuntansi.api.ApiDto.LabaRugiDto;
import com.projekan.akuntansi.api.ApiDto.LaporanDto;
import com.projekan.akuntansi.api.ApiDto.NeracaDto;
import com.projekan.akuntansi.api.ApiDto.NeracaSaldoDto;
import com.projekan.akuntansi.api.ApiDto.PerubahanModalDto;
import com.projekan.akuntansi.api.ApiDto.RingkasBukuBesarDto;
import com.projekan.akuntansi.api.ApiDto.SaldoAkunDto;
import com.projekan.akuntansi.api.ApiDto.TahapDto;
import com.projekan.akuntansi.dto.BukuBesarAkun;
import com.projekan.akuntansi.dto.NeracaSaldo;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.BukuBesarService;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.LaporanKeuanganService;
import com.projekan.akuntansi.services.NeracaSaldoService;
import com.projekan.akuntansi.services.UserService;

/**
 * Laporan baca-saja: laporan keuangan, neraca saldo, dan buku besar.
 *
 * <p>
 * Seluruh angka dihitung oleh service yang sama dengan halaman web, dalam satu
 * transaksi REPEATABLE READ, sehingga ketiga laporan pada satu respons tidak
 * pernah saling bertentangan karena jurnal yang masuk di tengah perhitungan.
 */
@RestController
@RequestMapping("/api")
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class LaporanApiController {

    private final LaporanKeuanganService laporanService;
    private final NeracaSaldoService neracaSaldoService;
    private final BukuBesarService bukuBesarService;
    private final JurnalService jurnalService;
    private final UserService userService;
    private final ApiPeriode apiPeriode;

    public LaporanApiController(LaporanKeuanganService laporanService, NeracaSaldoService neracaSaldoService,
            BukuBesarService bukuBesarService, JurnalService jurnalService, UserService userService,
            ApiPeriode apiPeriode) {
        this.laporanService = laporanService;
        this.neracaSaldoService = neracaSaldoService;
        this.bukuBesarService = bukuBesarService;
        this.jurnalService = jurnalService;
        this.userService = userService;
        this.apiPeriode = apiPeriode;
    }

    /** Laba rugi, perubahan modal, dan neraca untuk satu periode sekaligus. */
    @GetMapping("/laporan")
    public LaporanDto laporan(@RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        int t = periode.getYear();
        int b = periode.getMonthValue();
        return new LaporanDto(apiPeriode.ringkas(user, periode),
                LabaRugiDto.dari(laporanService.labaRugi(user, t, b)),
                NeracaDto.dari(laporanService.neraca(user, t, b)),
                PerubahanModalDto.dari(laporanService.perubahanModal(user, t, b)));
    }

    @GetMapping("/neraca-saldo")
    public NeracaSaldoDto neracaSaldo(@RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan,
            @RequestParam(required = false) String tahap) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        int t = periode.getYear();
        int b = periode.getMonthValue();
        TahapNeracaSaldo tahapDipilih = tahap == null
                ? TahapNeracaSaldo.SEBELUM_PENYESUAIAN
                : TahapNeracaSaldo.dariSlug(tahap);

        NeracaSaldo ns = neracaSaldoService.neracaSaldo(user, t, b, tahapDipilih);
        return new NeracaSaldoDto(apiPeriode.ringkas(user, periode), TahapDto.dari(tahapDipilih),
                TahapDto.semua(), ns.getJudul(), ns.getSaldoAkun().stream().map(SaldoAkunDto::dari).toList(),
                ns.getTotalDebit(), ns.getTotalKredit(), ns.isSeimbang(), ns.getSelisih(), ns.getAnomali().size(),
                jurnalService.adaJurnalBertipe(user, t, b, TipeJurnal.PENYESUAIAN),
                jurnalService.adaJurnalBertipe(user, t, b, TipeJurnal.PENUTUP));
    }

    /** Ringkasan buku besar setiap akun yang bersaldo atau bermutasi pada periode tersebut. */
    @GetMapping("/buku-besar")
    public DaftarBukuBesarDto bukuBesar(@RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan,
            @RequestParam(required = false) String tahap) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        TahapNeracaSaldo tahapDipilih = tahapBukuBesar(tahap);
        return new DaftarBukuBesarDto(apiPeriode.ringkas(user, periode), TahapDto.dari(tahapDipilih),
                TahapDto.semua(),
                bukuBesarService.ringkasanBukuBesar(user, periode.getYear(), periode.getMonthValue(), tahapDipilih)
                        .stream().map(RingkasBukuBesarDto::dari).toList());
    }

    /** Buku besar satu akun lengkap dengan saldo berjalannya. */
    @GetMapping("/buku-besar/{akunId}")
    public BukuBesarDto bukuBesarAkun(@PathVariable Long akunId,
            @RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan,
            @RequestParam(required = false) String tahap) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        TahapNeracaSaldo tahapDipilih = tahapBukuBesar(tahap);
        BukuBesarAkun bb = bukuBesarService.bukuBesar(user, akunId, periode.getYear(), periode.getMonthValue(),
                tahapDipilih);
        return new BukuBesarDto(apiPeriode.ringkas(user, periode), TahapDto.dari(tahapDipilih), TahapDto.semua(),
                RingkasBukuBesarDto.dari(bb), bb.getBaris().stream().map(BarisBukuBesarDto::dari).toList());
    }

    /** Buku besar bawaannya menampilkan saldo setelah penyesuaian, sama seperti halaman web. */
    private TahapNeracaSaldo tahapBukuBesar(String slug) {
        return slug == null ? TahapNeracaSaldo.SETELAH_PENYESUAIAN : TahapNeracaSaldo.dariSlug(slug);
    }
}
