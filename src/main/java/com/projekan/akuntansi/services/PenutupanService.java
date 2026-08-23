package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.dto.NeracaSaldo;
import com.projekan.akuntansi.dto.PratinjauPenutupan;
import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.JurnalRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Penutupan buku akhir periode.
 *
 * <p>
 * Menjalankan tahap kedelapan siklus akuntansi yang sebelumnya tidak ada sama
 * sekali. Seluruh akun nominal dinolkan ke akun Ikhtisar Laba Rugi, hasilnya
 * dipindahkan ke Modal, dan Prive ikut ditutup ke Modal. Setelah itu laba
 * benar-benar terlihat berpindah ke ekuitas, dan akun pendapatan serta beban
 * memulai periode berikutnya dari nol.
 *
 * <p>
 * Jurnal penutup dibuat sebagai jurnal biasa bertipe {@link TipeJurnal#PENUTUP},
 * bukan sebagai perhitungan tersembunyi, sehingga dapat diperiksa dan dibalik
 * seperti jurnal lainnya.
 */
@Service
public class PenutupanService {

    private final JurnalService jurnalService;
    private final JurnalRepository jurnalRepository;
    private final SaldoService saldoService;
    private final AccountService accountService;
    private final PeriodeService periodeService;
    private final NeracaSaldoService neracaSaldoService;
    private final LaporanKeuanganService laporanService;

    public PenutupanService(JurnalService jurnalService, JurnalRepository jurnalRepository,
            SaldoService saldoService, AccountService accountService, PeriodeService periodeService,
            NeracaSaldoService neracaSaldoService, LaporanKeuanganService laporanService) {
        this.jurnalService = jurnalService;
        this.jurnalRepository = jurnalRepository;
        this.saldoService = saldoService;
        this.accountService = accountService;
        this.periodeService = periodeService;
        this.neracaSaldoService = neracaSaldoService;
        this.laporanService = laporanService;
    }

    // --------------------------------------------------------------- pratinjau

    @Transactional(readOnly = true)
    public PratinjauPenutupan pratinjau(User user, int tahun, int bulan) {
        boolean tertutup = periodeService.tertutup(user, tahun, bulan);
        long draft = hitungDraft(user, tahun, bulan);
        NeracaSaldo neraca = neracaSaldoService.neracaSaldo(user, tahun, bulan,
                TahapNeracaSaldo.SETELAH_PENYESUAIAN);
        LabaRugi labaRugi = laporanService.labaRugi(user, tahun, bulan);
        BigDecimal prive = saldoPrive(user, tahun, bulan);

        List<String> penghalang = new ArrayList<>();
        if (tertutup) {
            penghalang.add("Periode ini sudah ditutup.");
        }
        if (draft > 0) {
            penghalang.add("Masih ada " + draft + " jurnal berstatus draft. "
                    + "Posting atau hapus dulu sebelum menutup periode.");
        }
        if (!neraca.isSeimbang()) {
            penghalang.add("Neraca saldo setelah penyesuaian belum seimbang, selisih "
                    + Uang.rupiah(Uang.mutlak(neraca.getSelisih())) + ".");
        }
        if (accountService.cariAkunBaku(user, BaganAkunStandar.IKHTISAR_LABA_RUGI).isEmpty()) {
            penghalang.add("Akun 313 Ikhtisar Laba Rugi belum ada di bagan akun Anda.");
        }
        if (accountService.cariAkunBaku(user, BaganAkunStandar.MODAL).isEmpty()) {
            penghalang.add("Akun 311 Modal belum ada di bagan akun Anda.");
        }

        return new PratinjauPenutupan(tahun, bulan, tertutup, draft, neraca, labaRugi, prive, penghalang);
    }

    // ---------------------------------------------------------------- penutupan

    /**
     * Menutup periode dan membangkitkan jurnal penutupnya.
     *
     * <p>
     * Seluruh langkah berada dalam satu transaksi: bila salah satu jurnal penutup
     * gagal dibuat, tidak ada satu pun yang tersimpan dan periode tetap terbuka.
     */
    @Transactional
    public List<Jurnal> tutup(User user, int tahun, int bulan) {
        PratinjauPenutupan pratinjau = pratinjau(user, tahun, bulan);
        if (pratinjau.isAdaPenghalang()) {
            throw new AkuntansiException("Periode belum bisa ditutup. "
                    + String.join(" ", pratinjau.getPenghalang()));
        }

        LocalDate tanggal = PeriodeService.akhirBulan(tahun, bulan);
        Account ikhtisar = accountService.akunBaku(user, BaganAkunStandar.IKHTISAR_LABA_RUGI);
        Account modal = accountService.akunBaku(user, BaganAkunStandar.MODAL);

        Map<Long, SaldoAkun> mutasi = saldoService.saldoRentang(user,
                PeriodeService.awalBulan(tahun, bulan), tanggal,
                TahapNeracaSaldo.SETELAH_PENYESUAIAN.getTipeJurnal());

        List<Jurnal> dibuat = new ArrayList<>();

        Jurnal tutupPendapatan = buatJurnalPenutup(user, tanggal,
                "Menutup akun pendapatan ke Ikhtisar Laba Rugi",
                bertipe(mutasi, TipeAkun.PENDAPATAN), ikhtisar);
        if (tutupPendapatan != null) {
            dibuat.add(tutupPendapatan);
        }

        Jurnal tutupBeban = buatJurnalPenutup(user, tanggal,
                "Menutup akun beban ke Ikhtisar Laba Rugi",
                bertipe(mutasi, TipeAkun.BEBAN), ikhtisar);
        if (tutupBeban != null) {
            dibuat.add(tutupBeban);
        }

        Jurnal tutupIkhtisar = buatJurnalIkhtisarKeModal(user, tanggal, ikhtisar, modal,
                pratinjau.getLabaRugi().getLabaBersih());
        if (tutupIkhtisar != null) {
            dibuat.add(tutupIkhtisar);
        }

        Jurnal tutupPrive = buatJurnalPrive(user, tanggal, mutasi, modal);
        if (tutupPrive != null) {
            dibuat.add(tutupPrive);
        }

        periodeService.tandaiTertutup(user, tahun, bulan);
        return dibuat;
    }

    /**
     * Membuka kembali periode yang sudah ditutup, sekaligus menghapus jurnal
     * penutupnya. Tanpa penghapusan itu, penutupan berikutnya akan menutup buku
     * yang sudah tertutup dan menggandakan pemindahan laba ke modal.
     */
    @Transactional
    public int bukaKembali(User user, int tahun, int bulan) {
        List<Jurnal> jurnalPenutup = jurnalRepository
                .findByUserAndTanggalBetweenAndTipeOrderByTanggalAscIdAsc(user,
                        PeriodeService.awalBulan(tahun, bulan),
                        PeriodeService.akhirBulan(tahun, bulan),
                        TipeJurnal.PENUTUP);

        jurnalRepository.deleteAll(jurnalPenutup);
        periodeService.tandaiTerbuka(user, tahun, bulan);
        return jurnalPenutup.size();
    }

    // ----------------------------------------------------------------- bantuan

    /**
     * Menyusun jurnal yang menolkan sekumpulan akun, dengan selisihnya
     * dilemparkan ke akun penampung.
     *
     * <p>
     * Baris penyeimbang dihitung dari selisih total debit dan kredit baris-baris
     * sebelumnya, bukan dari rumus khusus per kelompok akun. Cara ini menangani
     * akun kontra dengan sendirinya: Retur Penjualan yang bersaldo debit ikut
     * ditutup dengan arah yang benar tanpa aturan tambahan.
     */
    private Jurnal buatJurnalPenutup(User user, LocalDate tanggal, String keterangan,
            List<SaldoAkun> daftar, Account penampung) {
        List<JurnalUmum> baris = new ArrayList<>();

        for (SaldoAkun saldo : daftar) {
            if (saldo.isNol()) {
                continue;
            }
            JenisSaldo lawan = saldo.getSisi() == SaldoNormal.DEBIT ? JenisSaldo.KREDIT : JenisSaldo.DEBIT;
            baris.add(baris(saldo.getAccount(), lawan, saldo.getSaldo()));
        }
        if (baris.isEmpty()) {
            return null;
        }

        tambahBarisPenyeimbang(baris, penampung);
        return jurnalService.simpanJurnalSistem(user, tanggal, keterangan, TipeJurnal.PENUTUP, baris, true);
    }

    private Jurnal buatJurnalIkhtisarKeModal(User user, LocalDate tanggal, Account ikhtisar,
            Account modal, BigDecimal labaBersih) {
        if (labaBersih.signum() == 0) {
            return null;
        }
        BigDecimal nilai = Uang.mutlak(labaBersih);
        List<JurnalUmum> baris = new ArrayList<>();

        if (labaBersih.signum() > 0) {
            baris.add(baris(ikhtisar, JenisSaldo.DEBIT, nilai));
            baris.add(baris(modal, JenisSaldo.KREDIT, nilai));
        } else {
            baris.add(baris(modal, JenisSaldo.DEBIT, nilai));
            baris.add(baris(ikhtisar, JenisSaldo.KREDIT, nilai));
        }

        String keterangan = labaBersih.signum() > 0
                ? "Memindahkan laba bersih ke Modal"
                : "Memindahkan rugi bersih ke Modal";
        return jurnalService.simpanJurnalSistem(user, tanggal, keterangan, TipeJurnal.PENUTUP, baris, true);
    }

    private Jurnal buatJurnalPrive(User user, LocalDate tanggal, Map<Long, SaldoAkun> mutasi, Account modal) {
        return accountService.cariAkunBaku(user, BaganAkunStandar.PRIVE)
                .map(Account::getId)
                .map(mutasi::get)
                .filter(saldo -> !saldo.isNol())
                .map(saldo -> {
                    JenisSaldo lawan = saldo.getSisi() == SaldoNormal.DEBIT
                            ? JenisSaldo.KREDIT
                            : JenisSaldo.DEBIT;
                    List<JurnalUmum> baris = new ArrayList<>();
                    baris.add(baris(saldo.getAccount(), lawan, saldo.getSaldo()));
                    tambahBarisPenyeimbang(baris, modal);
                    return jurnalService.simpanJurnalSistem(user, tanggal,
                            "Menutup Prive ke Modal", TipeJurnal.PENUTUP, baris, true);
                })
                .orElse(null);
    }

    private void tambahBarisPenyeimbang(List<JurnalUmum> baris, Account penampung) {
        BigDecimal totalDebit = baris.stream().map(JurnalUmum::getDebit).reduce(Uang.NOL, Uang::tambah);
        BigDecimal totalKredit = baris.stream().map(JurnalUmum::getKredit).reduce(Uang.NOL, Uang::tambah);
        BigDecimal selisih = Uang.kurang(totalDebit, totalKredit);

        if (selisih.signum() == 0) {
            return;
        }
        JenisSaldo sisi = selisih.signum() > 0 ? JenisSaldo.KREDIT : JenisSaldo.DEBIT;
        baris.add(baris(penampung, sisi, Uang.mutlak(selisih)));
    }

    private JurnalUmum baris(Account account, JenisSaldo sisi, BigDecimal nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setAccount(account);
        b.setJenisSaldo(sisi);
        b.setNominal(Uang.normal(nominal));
        return b;
    }

    private List<SaldoAkun> bertipe(Map<Long, SaldoAkun> saldo, TipeAkun tipe) {
        return saldo.values().stream()
                .filter(s -> s.getAccount().getTipeAkun() == tipe)
                .filter(s -> !s.isNol())
                .toList();
    }

    private BigDecimal saldoPrive(User user, int tahun, int bulan) {
        Map<Long, SaldoAkun> mutasi = saldoService.saldoRentang(user,
                PeriodeService.awalBulan(tahun, bulan),
                PeriodeService.akhirBulan(tahun, bulan),
                TahapNeracaSaldo.SETELAH_PENYESUAIAN.getTipeJurnal());
        return accountService.cariAkunBaku(user, BaganAkunStandar.PRIVE)
                .map(Account::getId)
                .map(mutasi::get)
                .map(SaldoAkun::getSaldo)
                .orElse(Uang.NOL);
    }

    private long hitungDraft(User user, int tahun, int bulan) {
        return jurnalService.jurnalPeriode(user, tahun, bulan).stream()
                .filter(j -> j.getStatus() == StatusJurnal.DRAFT)
                .count();
    }
}
