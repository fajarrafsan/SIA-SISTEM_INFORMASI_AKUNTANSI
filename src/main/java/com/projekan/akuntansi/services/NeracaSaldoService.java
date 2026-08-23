package com.projekan.akuntansi.services;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.NeracaSaldo;
import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.User;

/**
 * Penyusun neraca saldo untuk ketiga tahapnya.
 *
 * <p>
 * Penempatan kolom kini ditentukan oleh saldo normal akun, bukan oleh tanda
 * hasil pengurangan. Akun yang saldonya berlawanan dengan saldo normalnya tetap
 * ditampilkan pada sisi sebenarnya, tetapi ditandai sebagai anomali supaya
 * kesalahan pencatatan terlihat, bukan tersamar.
 */
@Service
public class NeracaSaldoService {

    private final SaldoService saldoService;

    public NeracaSaldoService(SaldoService saldoService) {
        this.saldoService = saldoService;
    }

    @Transactional(readOnly = true)
    public NeracaSaldo neracaSaldo(User user, int tahun, int bulan, TahapNeracaSaldo tahap) {
        List<SaldoAkun> saldo = saldoService
                .daftarSaldoSampai(user, PeriodeService.akhirBulan(tahun, bulan), tahap.getTipeJurnal())
                .stream()
                .filter(s -> !s.isNol())
                .toList();

        return new NeracaSaldo(tahap.getJudul(), tahun, bulan, saldo);
    }
}
