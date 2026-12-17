package com.projekan.akuntansi.api;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Component;

import com.projekan.akuntansi.api.ApiDto.PeriodeDto;
import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.models.StatusPeriode;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.PeriodeService;

/**
 * Penentu periode untuk permintaan API.
 *
 * <p>
 * Seluruh endpoint laporan menerima parameter {@code tahun} dan {@code bulan}
 * yang boleh dikosongkan. Bila kosong, periode yang dipakai sama dengan
 * bawaan halaman web: periode terbaru yang sudah punya jurnal, atau bulan
 * berjalan bila pembukuan masih kosong.
 */
@Component
public class ApiPeriode {

    static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

    private final JurnalService jurnalService;
    private final PeriodeService periodeService;

    public ApiPeriode(JurnalService jurnalService, PeriodeService periodeService) {
        this.jurnalService = jurnalService;
        this.periodeService = periodeService;
    }

    public YearMonth pilih(User user, Integer tahun, Integer bulan) {
        if (tahun == null || bulan == null) {
            List<PeriodeOption> arsip = jurnalService.daftarPeriode(user);
            return arsip.isEmpty() ? YearMonth.now(JAKARTA)
                    : YearMonth.of(arsip.get(0).getTahun(), arsip.get(0).getBulan());
        }
        if (tahun < 1 || tahun > 9999) {
            throw new IllegalArgumentException("tahun harus antara 1 dan 9999.");
        }
        if (bulan < 1 || bulan > 12) {
            throw new IllegalArgumentException("bulan harus antara 1 dan 12.");
        }
        return YearMonth.of(tahun, bulan);
    }

    /** Ringkasan satu periode beserta status buku dan jumlah jurnalnya. */
    public PeriodeDto ringkas(User user, YearMonth periode) {
        return jurnalService.daftarPeriode(user).stream()
                .filter(p -> p.getTahun() == periode.getYear() && p.getBulan() == periode.getMonthValue())
                .findFirst()
                .map(PeriodeDto::dari)
                .orElseGet(() -> PeriodeDto.dari(periode,
                        periodeService.status(user, periode.getYear(), periode.getMonthValue())));
    }

    /**
     * Seluruh periode yang dikenal: yang punya jurnal, yang tercatat di buku
     * periode, ditambah bulan berjalan — terurut dari yang terbaru.
     */
    public List<PeriodeDto> semua(User user) {
        Map<YearMonth, PeriodeDto> hasil = new TreeMap<>(Comparator.reverseOrder());
        periodeService.daftar(user).forEach(buku -> {
            YearMonth bulan = YearMonth.of(buku.getTahun(), buku.getBulan());
            hasil.put(bulan, PeriodeDto.dari(bulan, buku.getStatus()));
        });
        jurnalService.daftarPeriode(user)
                .forEach(p -> hasil.put(YearMonth.of(p.getTahun(), p.getBulan()), PeriodeDto.dari(p)));
        hasil.putIfAbsent(YearMonth.now(JAKARTA), PeriodeDto.dari(YearMonth.now(JAKARTA), StatusPeriode.TERBUKA));
        return List.copyOf(hasil.values());
    }
}
