package com.projekan.akuntansi.services;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.BarisJurnalForm;
import com.projekan.akuntansi.dto.JurnalForm;
import com.projekan.akuntansi.dto.JurnalRingkas;
import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.PeriodeAkuntansi;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.StatusPeriode;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.FakturPenjualanRepository;
import com.projekan.akuntansi.repository.JurnalRepository;
import com.projekan.akuntansi.repository.KoreksiStokRepository;
import com.projekan.akuntansi.repository.PembayaranPiutangRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Pencatatan jurnal.
 *
 * <p>
 * Seluruh aturan pencatatan berpasangan ditegakkan di sini, di dalam satu
 * method bertransaksi, sebelum apa pun tersimpan. Sebelumnya form hanya
 * mengirim satu baris per submit dan pemeriksaan keseimbangan tidak pernah
 * dipanggil, sehingga jurnal yang tidak seimbang bisa tersimpan permanen.
 */
@Service
public class JurnalService {

    private static final Collection<TipeJurnal> SEMUA_TIPE = EnumSet.allOf(TipeJurnal.class);

    private final JurnalRepository jurnalRepository;
    private final AccountService accountService;
    private final PeriodeService periodeService;

    private final KunciPembukuan kunciPembukuan;
    private final FakturPenjualanRepository fakturRepository;
    private final PembayaranPiutangRepository pembayaranRepository;
    private final KoreksiStokRepository koreksiRepository;

    public JurnalService(JurnalRepository jurnalRepository, AccountService accountService,
            PeriodeService periodeService, KunciPembukuan kunciPembukuan,
            FakturPenjualanRepository fakturRepository, PembayaranPiutangRepository pembayaranRepository,
            KoreksiStokRepository koreksiRepository) {
        this.jurnalRepository = jurnalRepository;
        this.accountService = accountService;
        this.periodeService = periodeService;
        this.kunciPembukuan = kunciPembukuan;
        this.fakturRepository = fakturRepository;
        this.pembayaranRepository = pembayaranRepository;
        this.koreksiRepository = koreksiRepository;
    }

    /** Catatan lain yang menurunkan sebuah jurnal, misalnya satu transaksi penjualan. */
    public record Sumber(String jenis, Long id, String nama) {

        public static final String FAKTUR = "FAKTUR";
        public static final String KASBON = "KASBON";
        public static final String STOK = "STOK";
    }

    // ----------------------------------------------------------------- menyimpan

    /**
     * Menyimpan satu transaksi utuh beserta seluruh barisnya.
     *
     * <p>
     * Validasi keseimbangan dijalankan sebelum {@code save}, di dalam transaksi
     * yang sama, sehingga jurnal yang tidak seimbang tidak pernah menyentuh basis
     * data — bukan sekadar ditandai di layar setelah tersimpan.
     */
    @Transactional
    public Jurnal simpan(User user, JurnalForm form, boolean langsungPosting) {
        List<BarisJurnalForm> terisi = form.getBarisTerisi();

        for (BarisJurnalForm b : terisi) {
            if (b.isTidakLengkap()) {
                throw new AkuntansiException(
                        "Ada baris yang belum lengkap. Setiap baris harus punya akun, posisi debit/kredit, "
                                + "dan nominal lebih besar dari nol.");
            }
        }
        if (terisi.size() < 2) {
            throw new AkuntansiException(
                    "Satu transaksi minimal terdiri dari dua baris: satu di debit dan satu di kredit.");
        }

        kunciPembukuan.ambil(user);
        periodeService.pastikanTerbuka(user, form.getTanggal());

        Jurnal jurnal = new Jurnal();
        jurnal.setUser(user);
        jurnal.setTanggal(form.getTanggal());
        jurnal.setKeterangan(form.getKeterangan());
        jurnal.setTipe(form.getTipe() == null ? TipeJurnal.UMUM : form.getTipe());

        for (BarisJurnalForm b : terisi) {
            Account account = accountService.akunMilik(user, b.getAccountId());
            if (!account.isAktif()) {
                throw new AkuntansiException("Akun " + account.getLabel()
                        + " sudah tidak aktif dan tidak bisa dipakai untuk jurnal baru.");
            }
            JurnalUmum baris = new JurnalUmum();
            baris.setAccount(account);
            baris.setJenisSaldo(b.getJenisSaldo());
            baris.setNominal(Uang.normal(b.getNominal()));
            jurnal.tambahBaris(baris);
        }

        validasiSeimbang(jurnal);

        jurnal.setNoBukti(nomorBuktiBerikutnya(user, jurnal.getTanggal(), jurnal.getTipe()));
        jurnal.setStatus(langsungPosting ? StatusJurnal.POSTED : StatusJurnal.DRAFT);

        return jurnalRepository.save(jurnal);
    }

    /**
     * Menyimpan jurnal yang dibangkitkan sistem — dari faktur penjualan maupun
     * dari proses penutupan buku. Aturan validasinya persis sama dengan jurnal
     * yang diketik manual.
     */
    @Transactional
    public Jurnal simpanJurnalSistem(User user, LocalDate tanggal, String keterangan,
            TipeJurnal tipe, List<JurnalUmum> baris, boolean langsungPosting) {
        kunciPembukuan.ambil(user);
        periodeService.pastikanTerbuka(user, tanggal);

        Jurnal jurnal = new Jurnal();
        jurnal.setUser(user);
        jurnal.setTanggal(tanggal);
        jurnal.setKeterangan(keterangan);
        jurnal.setTipe(tipe);
        baris.forEach(jurnal::tambahBaris);

        validasiSeimbang(jurnal);

        jurnal.setNoBukti(nomorBuktiBerikutnya(user, tanggal, tipe));
        jurnal.setStatus(langsungPosting ? StatusJurnal.POSTED : StatusJurnal.DRAFT);

        return jurnalRepository.save(jurnal);
    }

    /**
     * Aturan pencatatan berpasangan: total sisi debit harus sama persis dengan
     * total sisi kredit, dan kedua sisi harus benar-benar terisi.
     */
    public void validasiSeimbang(Jurnal jurnal) {
        boolean adaDebit = jurnal.getBaris().stream().anyMatch(b -> b.getJenisSaldo() == JenisSaldo.DEBIT);
        boolean adaKredit = jurnal.getBaris().stream().anyMatch(b -> b.getJenisSaldo() == JenisSaldo.KREDIT);

        if (!adaDebit || !adaKredit) {
            throw new AkuntansiException(
                    "Jurnal harus punya minimal satu baris debit dan satu baris kredit.");
        }
        if (!jurnal.isSeimbang()) {
            throw new AkuntansiException(String.format(
                    "Jurnal tidak seimbang. Total debit %s, total kredit %s, selisih %s. "
                            + "Perbaiki dulu sebelum disimpan.",
                    Uang.rupiahRinci(jurnal.getTotalDebit()),
                    Uang.rupiahRinci(jurnal.getTotalKredit()),
                    Uang.rupiahRinci(Uang.mutlak(jurnal.getSelisih()))));
        }
    }

    // ------------------------------------------------------------------ posting

    /**
     * Memposting jurnal draft sehingga mulai diperhitungkan di buku besar dan
     * laporan. Wewenang ini dipisahkan dari wewenang mencatat, sebagai bentuk
     * pemisahan tugas.
     */
    @Transactional
    public Jurnal posting(User user, Long id) {
        kunciPembukuan.ambil(user);
        Jurnal jurnal = ambilMilik(user, id);
        if (jurnal.isPosted()) {
            throw new AkuntansiException("Jurnal " + jurnal.getNoBukti() + " sudah diposting.");
        }
        periodeService.pastikanTerbuka(user, jurnal.getTanggal());
        validasiSeimbang(jurnal);
        jurnal.setStatus(StatusJurnal.POSTED);
        return jurnalRepository.save(jurnal);
    }

    /**
     * Membuat jurnal pembalik dari jurnal yang sudah diposting.
     *
     * <p>
     * Jurnal yang sudah diposting tidak diubah maupun dihapus. Koreksi dilakukan
     * dengan mencatat entri berlawanan yang menunjuk ke jurnal asal, sehingga
     * kesalahan dan perbaikannya sama-sama tetap terlihat di pembukuan. Satu
     * jurnal hanya bisa dibalik satu kali.
     */
    @Transactional
    public Jurnal buatPembalik(User user, Long id, LocalDate tanggalPembalik, String alasan) {
        kunciPembukuan.ambil(user);
        Jurnal asal = ambilMilik(user, id);
        if (!asal.isPosted()) {
            throw new AkuntansiException(
                    "Jurnal yang masih draft cukup dihapus, tidak perlu dibalik.");
        }
        jurnalRepository.pembalikDari(id).ifPresent(lama -> {
            throw new AkuntansiException("Jurnal " + asal.getNoBukti() + " sudah dibalik dengan "
                    + lama.getNoBukti() + ".");
        });

        LocalDate tanggal = tanggalPembalik == null ? LocalDate.now() : tanggalPembalik;
        periodeService.pastikanTerbuka(user, tanggal);

        Jurnal pembalik = new Jurnal();
        pembalik.setUser(user);
        pembalik.setTanggal(tanggal);
        pembalik.setTipe(asal.getTipe());
        pembalik.setJurnalAsal(asal);
        pembalik.setKeterangan("Pembalik " + asal.getNoBukti()
                + (alasan == null || alasan.isBlank() ? "" : " — " + alasan.trim()));

        for (JurnalUmum b : asal.getBaris()) {
            JurnalUmum balik = new JurnalUmum();
            balik.setAccount(b.getAccount());
            balik.setNominal(b.getNominal());
            balik.setJenisSaldo(b.isDebit() ? JenisSaldo.KREDIT : JenisSaldo.DEBIT);
            pembalik.tambahBaris(balik);
        }

        validasiSeimbang(pembalik);
        pembalik.setNoBukti(nomorBuktiBerikutnya(user, tanggal, pembalik.getTipe()));
        pembalik.setStatus(StatusJurnal.POSTED);

        return jurnalRepository.save(pembalik);
    }

    /**
     * Membalik jurnal atas permintaan manajer dari halaman jurnal.
     *
     * <p>
     * Jurnal milik transaksi, pembayaran kasbon, atau koreksi stok ditolak: membalik
     * jurnalnya saja tidak mengembalikan stok, dan sisa kasbon pelanggan tidak
     * ikut berubah, sehingga pembukuan dan catatan warungnya berselisih.
     */
    @Transactional
    public Jurnal balikManual(User user, Long id, LocalDate tanggalPembalik, String alasan) {
        kunciPembukuan.ambil(user);
        Jurnal asal = ambilMilik(user, id);
        if (asal.isPembalik()) {
            throw new AkuntansiException("Jurnal pembalik tidak bisa dibalik lagi. "
                    + "Kalau pembalikannya keliru, catat transaksinya sekali lagi sebagai jurnal baru.");
        }
        if (asal.getTipe() == TipeJurnal.PENUTUP) {
            throw new AkuntansiException("Jurnal penutup tidak dibalik satu per satu. "
                    + "Buka kembali periodenya bila ada yang perlu diperbaiki.");
        }
        if (jurnalRepository.pembalikDari(id).isEmpty()) {
            sumber(user, id).ifPresent(s -> {
                throw new AkuntansiException(switch (s.jenis()) {
                    case Sumber.FAKTUR -> "Jurnal ini milik transaksi " + s.nama() + ". Batalkan transaksinya dari "
                            + "rincian transaksi di aplikasi HP, supaya stok dan kasbonnya ikut kembali.";
                    case Sumber.STOK -> "Jurnal ini milik koreksi stok " + s.nama() + ". Kalau koreksinya keliru, "
                            + "koreksi lagi stoknya, supaya jumlah barangnya ikut kembali.";
                    default -> "Jurnal ini milik pembayaran kasbon " + s.nama() + ". Batalkan pembayarannya dari "
                            + "rincian kasbon di aplikasi HP, supaya sisa kasbonnya ikut kembali.";
                });
            });
        }
        return buatPembalik(user, id, tanggalPembalik, alasan);
    }

    /**
     * Pembalik untuk pembatalan transaksi atau pembayaran. Dulu jurnalnya bisa
     * dibalik langsung dari halaman jurnal; bila itu sudah terjadi, pembalik yang
     * ada dipakai lagi supaya angkanya tidak dibalik dua kali.
     */
    @Transactional
    public Jurnal balikSekali(User user, Long id, LocalDate tanggalPembalik, String alasan) {
        kunciPembukuan.ambil(user);
        return jurnalRepository.pembalikDari(ambilMilik(user, id).getId())
                .orElseGet(() -> buatPembalik(user, id, tanggalPembalik, alasan));
    }

    @Transactional(readOnly = true)
    public Optional<Jurnal> pembalik(User user, Long id) {
        return jurnalRepository.pembalikDari(id)
                .filter(j -> j.getUser() != null && j.getUser().getId().equals(user.getId()));
    }

    /** Transaksi, pembayaran kasbon, atau koreksi stok pemilik jurnal ini, bila ada. */
    @Transactional(readOnly = true)
    public Optional<Sumber> sumber(User user, Long jurnalId) {
        return fakturRepository.pemilikJurnal(user.getId(), jurnalId)
                .map(f -> new Sumber(Sumber.FAKTUR, f.getId(), f.getNama()))
                .or(() -> pembayaranRepository.pemilikJurnal(user.getId(), jurnalId)
                        .map(p -> new Sumber(Sumber.KASBON, p.getId(), p.getNama())))
                .or(() -> koreksiRepository.pemilikJurnal(user.getId(), jurnalId)
                        .map(k -> new Sumber(Sumber.STOK, k.getId(), k.getNama())));
    }

    /** Jurnal draft boleh dihapus; jurnal yang sudah diposting tidak. */
    @Transactional
    public void hapusDraft(User user, Long id) {
        kunciPembukuan.ambil(user);
        Jurnal jurnal = ambilMilik(user, id);
        if (jurnal.isPosted()) {
            throw new AkuntansiException("Jurnal " + jurnal.getNoBukti()
                    + " sudah diposting sehingga tidak boleh dihapus. Gunakan jurnal pembalik untuk mengoreksinya.");
        }
        periodeService.pastikanTerbuka(user, jurnal.getTanggal());
        jurnalRepository.delete(jurnal);
    }

    // ---------------------------------------------------------------- pembacaan

    @Transactional(readOnly = true)
    public Jurnal ambilMilik(User user, Long id) {
        return jurnalRepository.cariMilikPengguna(id, user.getId())
                .orElseThrow(() -> new AkuntansiException("Jurnal tidak ditemukan."));
    }

    @Transactional(readOnly = true)
    public List<Jurnal> jurnalPeriode(User user, int tahun, int bulan, Collection<TipeJurnal> tipeJurnal) {
        return jurnalRepository.cariPeriode(user.getId(),
                PeriodeService.awalBulan(tahun, bulan),
                PeriodeService.akhirBulan(tahun, bulan),
                tipeJurnal);
    }

    @Transactional(readOnly = true)
    public List<Jurnal> jurnalPeriode(User user, int tahun, int bulan) {
        return jurnalPeriode(user, tahun, bulan, SEMUA_TIPE);
    }

    /** Daftar periode yang sudah punya jurnal, untuk dropdown dan halaman arsip. */
    @Transactional(readOnly = true)
    public List<PeriodeOption> daftarPeriode(User user) {
        Map<YearMonth, StatusPeriode> status = periodeService.daftar(user).stream().collect(Collectors.toMap(
                p -> YearMonth.of(p.getTahun(), p.getBulan()), PeriodeAkuntansi::getStatus));
        List<PeriodeOption> hasil = new ArrayList<>();
        for (Object[] row : jurnalRepository.ringkasPeriode(user.getId())) {
            int tahun = ((Number) row[0]).intValue();
            int bulan = ((Number) row[1]).intValue();
            long jumlah = ((Number) row[2]).longValue();
            long draf = ((Number) row[3]).longValue();
            StatusPeriode statusBulan = status.getOrDefault(YearMonth.of(tahun, bulan), StatusPeriode.TERBUKA);
            hasil.add(new PeriodeOption(tahun, bulan, jumlah, draf, statusBulan));
        }
        return hasil;
    }

    @Transactional(readOnly = true)
    public long jumlahDraft(User user) {
        return jurnalRepository.countByUserAndStatus(user, StatusJurnal.DRAFT);
    }

    @Transactional(readOnly = true)
    public long jumlahDraft(User user, int tahun, int bulan) {
        return jurnalRepository.countByUserAndStatusAndTanggalBetween(user, StatusJurnal.DRAFT,
                PeriodeService.awalBulan(tahun, bulan), PeriodeService.akhirBulan(tahun, bulan));
    }

    @Transactional(readOnly = true)
    public List<JurnalRingkas> jurnalTerbaru(User user, int tahun, int bulan, int batas) {
        return jurnalRepository.ringkasanJurnalTerbaru(user,
                PeriodeService.awalBulan(tahun, bulan), PeriodeService.akhirBulan(tahun, bulan),
                PageRequest.of(0, batas));
    }

    /**
     * Apakah periode ini sudah punya jurnal bertipe tertentu.
     *
     * <p>
     * Dipakai halaman neraca saldo dan buku besar untuk menjelaskan mengapa
     * ketiga tahap menampilkan angka yang sama. Selama belum ada jurnal
     * penyesuaian maupun penutup, ketiganya memang identik — dan pengguna perlu
     * diberi tahu, bukan dibiarkan menduga halamannya rusak.
     */
    @Transactional(readOnly = true)
    public boolean adaJurnalBertipe(User user, int tahun, int bulan, TipeJurnal tipe) {
        return jurnalRepository.existsByUserAndTanggalBetweenAndTipe(user,
                PeriodeService.awalBulan(tahun, bulan),
                PeriodeService.akhirBulan(tahun, bulan),
                tipe);
    }

    // ------------------------------------------------------------- nomor bukti

    /**
     * Nomor bukti berurut per bulan dan per jenis jurnal, contoh
     * {@code JU-2026-08-0001}. Nomor inilah yang menghubungkan catatan dengan
     * dokumen sumbernya, syarat dasar penelusuran audit.
     */
    @Transactional(readOnly = true)
    public String nomorBuktiBerikutnya(User user, LocalDate tanggal, TipeJurnal tipe) {
        String awalan = String.format("%s-%04d-%02d-", tipe.getKodeBukti(), tanggal.getYear(),
                tanggal.getMonthValue());
        String terakhir = jurnalRepository.noBuktiTerakhir(user.getId(), awalan);

        int urutan = 1;
        if (terakhir != null && terakhir.length() > awalan.length()) {
            try {
                urutan = Integer.parseInt(terakhir.substring(awalan.length())) + 1;
            } catch (NumberFormatException diabaikan) {
                urutan = 1;
            }
        }
        return awalan + String.format("%04d", urutan);
    }

}
