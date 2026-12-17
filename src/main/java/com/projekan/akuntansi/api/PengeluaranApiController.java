package com.projekan.akuntansi.api;

import static com.projekan.akuntansi.api.ApiPermintaan.KUNCI_PERMINTAAN;

import java.time.YearMonth;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.DaftarPengeluaranDto;
import com.projekan.akuntansi.api.ApiDto.HasilPengeluaranDto;
import com.projekan.akuntansi.api.ApiDto.KategoriPengeluaranDto;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.PengeluaranService;
import com.projekan.akuntansi.services.PeriodeService;
import com.projekan.akuntansi.services.PermintaanSekaliService;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.util.Uang;

import jakarta.validation.Valid;

/** Pengeluaran operasional warung: listrik, sewa, gaji jaga, dan sebagainya. */
@RestController
@RequestMapping("/api/penjualan/pengeluaran")
public class PengeluaranApiController {

    private final PengeluaranService pengeluaranService;
    private final UserService userService;
    private final ApiPeriode apiPeriode;
    private final JurnalService jurnalService;
    private final PermintaanSekaliService permintaanSekali;

    public PengeluaranApiController(PengeluaranService pengeluaranService, UserService userService,
            ApiPeriode apiPeriode, JurnalService jurnalService, PermintaanSekaliService permintaanSekali) {
        this.pengeluaranService = pengeluaranService;
        this.userService = userService;
        this.apiPeriode = apiPeriode;
        this.jurnalService = jurnalService;
        this.permintaanSekali = permintaanSekali;
    }

    /** Pengeluaran satu bulan (bawaan: periode terbaru), beserta total per jenisnya. */
    @GetMapping
    public DaftarPengeluaranDto daftar(@RequestParam(required = false) Integer tahun,
            @RequestParam(required = false) Integer bulan) {
        User user = userService.pembukuanSaatIni();
        YearMonth periode = apiPeriode.pilih(user, tahun, bulan);
        return DaftarPengeluaranDto.dari(apiPeriode.ringkas(user, periode),
                pengeluaranService.ringkasan(user, PeriodeService.awalBulan(periode.getYear(), periode.getMonthValue()),
                        PeriodeService.akhirBulan(periode.getYear(), periode.getMonthValue())));
    }

    @GetMapping("/kategori")
    public List<KategoriPengeluaranDto> kategori() {
        return pengeluaranService.kategori(userService.pembukuanSaatIni()).stream()
                .map(KategoriPengeluaranDto::dari)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HasilPengeluaranDto catat(@RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.Pengeluaran permintaan) {
        User user = userService.pembukuanSaatIni();
        Long id = permintaanSekali.jalankan(user, kunci, "PENGELUARAN", permintaan,
                () -> pengeluaranService.catat(user, permintaan.tanggal(), permintaan.akunId(),
                        permintaan.jumlah(), permintaan.sumberDana(), permintaan.catatan()).getId());
        Jurnal jurnal = jurnalService.ambilMilik(user, id);
        return new HasilPengeluaranDto(jurnal.getId(), jurnal.getNoBukti(),
                "Pengeluaran " + Uang.rupiahRinci(permintaan.jumlah()) + " tersimpan.");
    }

    /** Membatalkan pengeluaran yang salah catat dengan jurnal pembalik. */
    @PostMapping("/{jurnalId}/batal")
    public HasilPengeluaranDto batalkan(@PathVariable Long jurnalId,
            @Valid @RequestBody(required = false) ApiPermintaan.BatalFaktur permintaan) {
        User pengguna = userService.penggunaSaatIni();
        User user = userService.pemilikPembukuan(pengguna);
        Jurnal pembalik = pengeluaranService.batalkan(user, pengguna, jurnalId,
                permintaan == null ? null : permintaan.alasan());
        return new HasilPengeluaranDto(pembalik.getId(), pembalik.getNoBukti(), "Pengeluaran dibatalkan.");
    }
}
