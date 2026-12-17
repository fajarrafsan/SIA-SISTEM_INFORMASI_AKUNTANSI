package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.dto.Neraca;
import com.projekan.akuntansi.dto.PerubahanModal;
import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.util.Uang;

/**
 * Penyusun laporan keuangan.
 *
 * <p>
 * Perbedaan perlakuan antara akun nominal dan akun riil ditegakkan di sini.
 * Laba rugi hanya menjumlahkan mutasi <em>dalam</em> periode, karena pendapatan
 * dan beban selalu bicara tentang satu rentang waktu. Neraca menjumlahkan
 * seluruh mutasi <em>sampai dengan</em> akhir periode, karena aset, kewajiban,
 * dan ekuitas bersifat kumulatif.
 */
@Service
public class LaporanKeuanganService {

    private final SaldoService saldoService;
    private final AccountService accountService;
    private final PeriodeService periodeService;

    public LaporanKeuanganService(SaldoService saldoService, AccountService accountService,
            PeriodeService periodeService) {
        this.saldoService = saldoService;
        this.accountService = accountService;
        this.periodeService = periodeService;
    }

    // --------------------------------------------------------------- laba rugi

    /**
     * Laporan laba rugi satu periode.
     *
     * <p>
     * Jurnal penutup sengaja tidak diikutkan; bila diikutkan, seluruh akun
     * nominal akan bernilai nol dan laporan menjadi kosong.
     */
    @Transactional(readOnly = true)
    public LabaRugi labaRugi(User user, int tahun, int bulan) {
        Map<Long, SaldoAkun> mutasi = saldoService.saldoRentang(user,
                PeriodeService.awalBulan(tahun, bulan),
                PeriodeService.akhirBulan(tahun, bulan),
                TahapNeracaSaldo.SETELAH_PENYESUAIAN.getTipeJurnal());

        List<SaldoAkun> pendapatan = bertipe(mutasi, TipeAkun.PENDAPATAN);
        List<SaldoAkun> beban = bertipe(mutasi, TipeAkun.BEBAN);

        return new LabaRugi(tahun, bulan, pendapatan, beban);
    }

    // -------------------------------------------------------- perubahan modal

    /**
     * Perubahan modal pemilik selama satu periode.
     *
     * <p>
     * Modal awal adalah total ekuitas pada neraca akhir periode sebelumnya,
     * termasuk laba yang belum ditutup, bukan saldo akun Modal saja. Setoran
     * adalah mutasi akun ekuitas selain prive. Dengan begitu modal akhir selalu
     * bertemu dengan total ekuitas pada {@link #neraca}, baik periodenya sudah
     * ditutup maupun belum.
     */
    @Transactional(readOnly = true)
    public PerubahanModal perubahanModal(User user, int tahun, int bulan) {
        LocalDate awal = PeriodeService.awalBulan(tahun, bulan);
        LocalDate akhir = PeriodeService.akhirBulan(tahun, bulan);
        Collection<TipeJurnal> semua = TahapNeracaSaldo.SETELAH_PENUTUPAN.getTipeJurnal();

        Map<Long, SaldoAkun> saldoAwal = saldoService.saldoSampai(user, awal.minusDays(1), semua);
        BigDecimal modalAwal = Uang.tambah(
                totalKontribusi(bertipe(saldoAwal, TipeAkun.EKUITAS)), labaBelumDitutup(saldoAwal));

        BigDecimal labaBersih = labaRugi(user, tahun, bulan).getLabaBersih();

        Map<Long, SaldoAkun> mutasiPeriode = saldoService.saldoRentang(user, awal, akhir,
                TahapNeracaSaldo.SETELAH_PENYESUAIAN.getTipeJurnal());
        // Bukan nilai mutlak: pembatalan prive periode lalu justru menambah modal.
        BigDecimal prive = kontribusiAkun(user, BaganAkunStandar.PRIVE, mutasiPeriode).negate();
        BigDecimal setoranModal = Uang.tambah(
                totalKontribusi(bertipe(mutasiPeriode, TipeAkun.EKUITAS)), prive);

        return new PerubahanModal(tahun, bulan, modalAwal, setoranModal, labaBersih, prive);
    }

    // ------------------------------------------------------------------ neraca

    /**
     * Neraca per akhir periode.
     *
     * <p>
     * Jurnal penutup ikut dijumlahkan supaya laba periode yang sudah ditutup
     * terlihat sudah berpindah ke modal. Laba yang belum ditutup disajikan
     * sebagai komponen ekuitas tersendiri, tanpanya neraca tidak akan seimbang
     * sebelum penutupan dijalankan.
     */
    @Transactional(readOnly = true)
    public Neraca neraca(User user, int tahun, int bulan) {
        Collection<TipeJurnal> semua = TahapNeracaSaldo.SETELAH_PENUTUPAN.getTipeJurnal();
        Map<Long, SaldoAkun> saldo = saldoService.saldoSampai(user,
                PeriodeService.akhirBulan(tahun, bulan), semua);

        return new Neraca(tahun, bulan,
                bertipe(saldo, TipeAkun.ASET),
                bertipe(saldo, TipeAkun.KEWAJIBAN),
                bertipe(saldo, TipeAkun.EKUITAS),
                labaBelumDitutup(saldo),
                periodeService.tertutup(user, tahun, bulan));
    }

    // ----------------------------------------------------------------- bantuan

    private List<SaldoAkun> bertipe(Map<Long, SaldoAkun> saldo, TipeAkun tipe) {
        return saldo.values().stream()
                .filter(s -> s.getAccount().getTipeAkun() == tipe)
                .filter(s -> !s.isNol())
                .toList();
    }

    /** Laba yang masih tertinggal di akun nominal karena periodenya belum ditutup. */
    private BigDecimal labaBelumDitutup(Map<Long, SaldoAkun> saldo) {
        return Uang.kurang(
                totalKontribusi(bertipe(saldo, TipeAkun.PENDAPATAN)),
                totalKontribusi(bertipe(saldo, TipeAkun.BEBAN)));
    }

    private BigDecimal totalKontribusi(List<SaldoAkun> daftar) {
        return daftar.stream().map(SaldoAkun::getKontribusi).reduce(Uang.NOL, Uang::tambah);
    }

    private BigDecimal kontribusiAkun(User user, String noReff, Map<Long, SaldoAkun> saldo) {
        return accountService.cariAkunBaku(user, noReff)
                .map(Account::getId)
                .map(saldo::get)
                .map(SaldoAkun::getKontribusi)
                .orElse(Uang.NOL);
    }
}
