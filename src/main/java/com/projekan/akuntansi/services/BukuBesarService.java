package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.BarisBukuBesar;
import com.projekan.akuntansi.dto.BukuBesarAkun;
import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.JurnalUmumRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Penyusun buku besar.
 *
 * <p>
 * Dua hal yang sebelumnya salah diperbaiki di sini. Pertama, perhitungan saldo
 * berjalan dipindahkan dari JavaScript di halaman ke sisi server, sehingga bisa
 * diuji dan tidak dapat diubah dari peramban. Kedua, arah perhitungan diambil
 * dari saldo normal akun, bukan ditebak dari sisi transaksi pertama yang
 * kebetulan muncul di bulan itu.
 *
 * <p>
 * Saldo awal juga akhirnya diperhitungkan: buku besar sebuah bulan dimulai dari
 * akumulasi seluruh mutasi periode sebelumnya, bukan dari nol.
 */
@Service
public class BukuBesarService {

    private final JurnalUmumRepository jurnalUmumRepository;
    private final SaldoService saldoService;
    private final AccountService accountService;

    public BukuBesarService(JurnalUmumRepository jurnalUmumRepository, SaldoService saldoService,
            AccountService accountService) {
        this.jurnalUmumRepository = jurnalUmumRepository;
        this.saldoService = saldoService;
        this.accountService = accountService;
    }

    @Transactional(readOnly = true)
    public BukuBesarAkun bukuBesar(User user, Long accountId, int tahun, int bulan, TahapNeracaSaldo tahap) {
        Account account = accountService.akunMilik(user, accountId);
        Collection<com.projekan.akuntansi.models.TipeJurnal> tipeJurnal = tahap.getTipeJurnal();

        LocalDate awal = PeriodeService.awalBulan(tahun, bulan);
        LocalDate akhir = PeriodeService.akhirBulan(tahun, bulan);

        Map<Long, SaldoAkun> saldoSebelum = saldoService.saldoSampai(user, awal.minusDays(1), tipeJurnal);
        Map<Long, SaldoAkun> mutasi = saldoService.saldoRentang(user, awal, akhir, tipeJurnal);
        Map<Long, SaldoAkun> saldoAkhir = saldoService.saldoSampai(user, akhir, tipeJurnal);

        SaldoAkun awalAkun = saldoSebelum.getOrDefault(accountId, SaldoAkun.kosong(account));
        SaldoAkun mutasiAkun = mutasi.getOrDefault(accountId, SaldoAkun.kosong(account));
        SaldoAkun akhirAkun = saldoAkhir.getOrDefault(accountId, SaldoAkun.kosong(account));

        List<BarisBukuBesar> baris = susunBaris(user, account, awalAkun, awal, akhir, tipeJurnal);

        return new BukuBesarAkun(account, awalAkun, mutasiAkun, akhirAkun, baris);
    }

    /**
     * Saldo awal, mutasi, dan saldo akhir setiap akun yang dipakai pada periode
     * tersebut, tanpa baris mutasinya. Ketiga saldo dihitung satu kali untuk semua
     * akun; dulu dihitung ulang untuk setiap akun sehingga halamannya lambat.
     */
    @Transactional(readOnly = true)
    public List<BukuBesarAkun> ringkasanBukuBesar(User user, int tahun, int bulan, TahapNeracaSaldo tahap) {
        Collection<com.projekan.akuntansi.models.TipeJurnal> tipeJurnal = tahap.getTipeJurnal();
        LocalDate awal = PeriodeService.awalBulan(tahun, bulan);
        LocalDate akhir = PeriodeService.akhirBulan(tahun, bulan);
        Map<Long, SaldoAkun> saldoSebelum = saldoService.saldoSampai(user, awal.minusDays(1), tipeJurnal);
        Map<Long, SaldoAkun> mutasi = saldoService.saldoRentang(user, awal, akhir, tipeJurnal);
        Map<Long, SaldoAkun> saldoAkhir = saldoService.saldoSampai(user, akhir, tipeJurnal);

        List<BukuBesarAkun> hasil = new ArrayList<>();
        for (Account account : accountService.semuaAkun(user)) {
            BukuBesarAkun bb = new BukuBesarAkun(account,
                    saldoSebelum.getOrDefault(account.getId(), SaldoAkun.kosong(account)),
                    mutasi.getOrDefault(account.getId(), SaldoAkun.kosong(account)),
                    saldoAkhir.getOrDefault(account.getId(), SaldoAkun.kosong(account)), List.of());
            if (bb.isAdaMutasi() || bb.getSaldoAwal().isAdaMutasi()) {
                hasil.add(bb);
            }
        }
        return hasil;
    }

    /**
     * Menghitung saldo berjalan baris demi baris.
     *
     * <p>
     * Saldo dijaga dalam arah saldo normal akun: mutasi yang searah menambah,
     * mutasi yang berlawanan mengurangi. Bila hasilnya menjadi negatif, artinya
     * saldo akun berpindah ke sisi seberang — dan itu ditampilkan apa adanya,
     * bukan disembunyikan.
     */
    private List<BarisBukuBesar> susunBaris(User user, Account account, SaldoAkun saldoAwal,
            LocalDate awal, LocalDate akhir,
            Collection<com.projekan.akuntansi.models.TipeJurnal> tipeJurnal) {

        SaldoNormal normal = account.getSaldoNormal();
        List<BarisBukuBesar> hasil = new ArrayList<>();

        BigDecimal berjalan = saldoAwal.getSaldoNormalisasi();
        hasil.add(new BarisBukuBesar(awal, null, "—", "Saldo awal dibawa dari periode sebelumnya",
                Uang.NOL, Uang.NOL, Uang.mutlak(berjalan), sisiDari(berjalan, normal), true));

        List<JurnalUmum> mutasi = jurnalUmumRepository.barisBukuBesar(
                user.getId(), account.getId(), StatusJurnal.POSTED, tipeJurnal, awal, akhir);

        for (JurnalUmum b : mutasi) {
            BigDecimal searah = b.getJenisSaldo() == normal.asJenisSaldo()
                    ? Uang.normal(b.getNominal())
                    : Uang.normal(b.getNominal()).negate();
            berjalan = Uang.tambah(berjalan, searah);

            hasil.add(new BarisBukuBesar(
                    b.getJurnal().getTanggal(),
                    b.getJurnal().getId(),
                    b.getJurnal().getNoBukti(),
                    b.getJurnal().getKeterangan(),
                    b.getDebit(),
                    b.getKredit(),
                    Uang.mutlak(berjalan),
                    sisiDari(berjalan, normal),
                    false));
        }
        return hasil;
    }

    private SaldoNormal sisiDari(BigDecimal saldoNormalisasi, SaldoNormal normal) {
        return saldoNormalisasi.signum() < 0 ? normal.lawan() : normal;
    }
}
