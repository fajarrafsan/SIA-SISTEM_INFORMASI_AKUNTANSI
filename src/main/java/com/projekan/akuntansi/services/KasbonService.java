package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.PembayaranPiutang;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.FakturPenjualanRepository;
import com.projekan.akuntansi.repository.PelangganRepository;
import com.projekan.akuntansi.repository.PembayaranPiutangRepository;
import com.projekan.akuntansi.repository.TotalPelangganRow;
import com.projekan.akuntansi.util.Uang;

/**
 * Kasbon: penjualan kredit dan pelunasannya, dihitung per pelanggan.
 *
 * <p>
 * Sisa kasbon seorang pelanggan = total faktur kreditnya yang tidak dibatalkan
 * dikurangi seluruh pembayarannya. Pembayaran tidak dialokasikan ke faktur
 * tertentu, karena pelanggan warung lazimnya mencicil total utangnya.
 */
@Service
public class KasbonService {

    private final FakturPenjualanRepository fakturRepository;
    private final PembayaranPiutangRepository pembayaranRepository;
    private final PelangganRepository pelangganRepository;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final KunciPembukuan kunciPembukuan;

    public KasbonService(FakturPenjualanRepository fakturRepository,
            PembayaranPiutangRepository pembayaranRepository, PelangganRepository pelangganRepository,
            AccountService accountService, JurnalService jurnalService, KunciPembukuan kunciPembukuan) {
        this.fakturRepository = fakturRepository;
        this.pembayaranRepository = pembayaranRepository;
        this.pelangganRepository = pelangganRepository;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.kunciPembukuan = kunciPembukuan;
    }

    /** Ringkasan kasbon satu pelanggan. */
    public record Ringkasan(Pelanggan pelanggan, BigDecimal totalKasbon, BigDecimal totalBayar,
            BigDecimal sisa, LocalDate terakhir) {
    }

    /** Satu baris riwayat kasbon: utang baru (faktur kredit) atau pembayaran. */
    public record Entri(String jenis, LocalDate tanggal, LocalDateTime waktu, String keterangan,
            BigDecimal jumlah, Long fakturId, Long jurnalId, Long pembayaranId, String dibuatOleh,
            boolean dibatalkan, String alasanBatal) {

        public static final String KASBON = "KASBON";
        public static final String BAYAR = "BAYAR";
    }

    public record Rincian(Ringkasan ringkasan, List<Entri> riwayat) {
    }

    // ---------------------------------------------------------------- pembacaan

    /** Semua pelanggan yang pernah kasbon, yang masih berutang paling atas. */
    @Transactional(readOnly = true)
    public List<Ringkasan> daftar(User user) {
        // Dijumlahkan oleh basis data: memuat seluruh faktur kredit sejak awal
        // hanya untuk menjumlahkannya membuat halaman ini makin lambat tiap bulan.
        Map<Long, BigDecimal> kasbon = new HashMap<>();
        Map<Long, BigDecimal> dibayar = new HashMap<>();
        Map<Long, LocalDate> terakhir = new HashMap<>();
        for (TotalPelangganRow r : fakturRepository.totalKreditPerPelanggan(user.getId())) {
            kasbon.put(r.getPelangganId(), r.getTotal());
            terakhir.merge(r.getPelangganId(), r.getTerakhir(), KasbonService::terbaru);
        }
        for (TotalPelangganRow r : pembayaranRepository.totalBayarPerPelanggan(user.getId())) {
            dibayar.put(r.getPelangganId(), r.getTotal());
            terakhir.merge(r.getPelangganId(), r.getTerakhir(), KasbonService::terbaru);
        }
        if (terakhir.isEmpty()) {
            return List.of();
        }
        return susun(pelangganRepository.findAllById(terakhir.keySet()), kasbon, dibayar, terakhir);
    }

    @Transactional(readOnly = true)
    public BigDecimal sisa(User user, Long pelangganId) {
        return Uang.kurang(fakturRepository.totalKreditPelanggan(user.getId(), pelangganId),
                pembayaranRepository.totalBayarPelanggan(user.getId(), pelangganId));
    }

    @Transactional(readOnly = true)
    public BigDecimal totalSisa(User user) {
        return daftar(user).stream().map(Ringkasan::sisa).reduce(Uang.NOL, Uang::tambah);
    }

    @Transactional(readOnly = true)
    public Rincian rincian(User user, Long pelangganId) {
        Pelanggan pelanggan = ambilPelanggan(user, pelangganId);
        List<FakturPenjualan> kredit = fakturRepository.daftarKreditPelanggan(user.getId(), pelangganId);
        List<PembayaranPiutang> bayar = pembayaranRepository.daftarPelanggan(user.getId(), pelangganId);

        List<Entri> riwayat = new ArrayList<>();
        for (FakturPenjualan f : kredit) {
            String ket = f.getNomor() + (f.getNomorTujuan() == null ? "" : " · " + f.getNomorTujuan());
            riwayat.add(new Entri(Entri.KASBON, f.getTanggal(), f.getDibuatPada(), ket, f.getTotal(),
                    f.getId(), f.getJurnal() == null ? null : f.getJurnal().getId(), null, f.getDibuatOleh(),
                    false, null));
        }
        for (PembayaranPiutang p : bayar) {
            riwayat.add(new Entri(Entri.BAYAR, p.getTanggal(), p.getDibuatPada(),
                    p.getCatatan() == null || p.getCatatan().isBlank() ? "Pembayaran kasbon" : p.getCatatan(),
                    p.getJumlah(), null, p.getJurnal() == null ? null : p.getJurnal().getId(), p.getId(),
                    p.getDibuatOleh(), p.isDibatalkan(), p.getAlasanBatal()));
        }
        riwayat.sort(Comparator.comparing(Entri::tanggal)
                .thenComparing(Entri::waktu, Comparator.nullsFirst(Comparator.naturalOrder()))
                .reversed());

        Ringkasan ringkasan = ringkas(kredit, bayar).stream().findFirst()
                .orElse(new Ringkasan(pelanggan, Uang.NOL, Uang.NOL, Uang.NOL, null));
        return new Rincian(ringkasan, riwayat);
    }

    /**
     * Menggabungkan faktur kredit dan pembayaran menjadi ringkasan per
     * pelanggan. Murni perhitungan, sehingga mudah diuji tanpa basis data.
     */
    public static List<Ringkasan> ringkas(List<FakturPenjualan> kredit, List<PembayaranPiutang> bayar) {
        Map<Long, Pelanggan> pelanggan = new HashMap<>();
        Map<Long, BigDecimal> kasbon = new HashMap<>();
        Map<Long, BigDecimal> dibayar = new HashMap<>();
        Map<Long, LocalDate> terakhir = new HashMap<>();

        for (FakturPenjualan f : kredit) {
            if (f.isDibatalkan()) {
                continue;
            }
            Long id = f.getPelanggan().getId();
            pelanggan.putIfAbsent(id, f.getPelanggan());
            kasbon.merge(id, f.getTotal(), Uang::tambah);
            terakhir.merge(id, f.getTanggal(), KasbonService::terbaru);
        }
        for (PembayaranPiutang p : bayar) {
            if (p.isDibatalkan()) {
                continue;
            }
            Long id = p.getPelanggan().getId();
            pelanggan.putIfAbsent(id, p.getPelanggan());
            dibayar.merge(id, p.getJumlah(), Uang::tambah);
            terakhir.merge(id, p.getTanggal(), KasbonService::terbaru);
        }
        return susun(pelanggan.values(), kasbon, dibayar, terakhir);
    }

    private static LocalDate terbaru(LocalDate a, LocalDate b) {
        return a.isAfter(b) ? a : b;
    }

    private static List<Ringkasan> susun(Collection<Pelanggan> pelanggan, Map<Long, BigDecimal> kasbon,
            Map<Long, BigDecimal> dibayar, Map<Long, LocalDate> terakhir) {
        List<Ringkasan> hasil = new ArrayList<>();
        for (Pelanggan p : pelanggan) {
            BigDecimal total = kasbon.getOrDefault(p.getId(), Uang.NOL);
            BigDecimal bayarTotal = dibayar.getOrDefault(p.getId(), Uang.NOL);
            hasil.add(new Ringkasan(p, Uang.normal(total), Uang.normal(bayarTotal),
                    Uang.kurang(total, bayarTotal), terakhir.get(p.getId())));
        }
        hasil.sort(Comparator.comparing(Ringkasan::sisa).reversed()
                .thenComparing(r -> r.pelanggan().getNama(), String.CASE_INSENSITIVE_ORDER));
        return hasil;
    }

    // ---------------------------------------------------------------- pencatatan

    /**
     * Mencatat pembayaran kasbon: Kas bertambah, Piutang Usaha berkurang.
     * Pembayaran tidak boleh melebihi sisa kasbon pelanggan.
     */
    @Transactional
    public PembayaranPiutang bayar(User user, Long pelangganId, LocalDate tanggal, BigDecimal jumlah,
            String catatan) {
        kunciPembukuan.ambil(user);
        Pelanggan pelanggan = ambilPelanggan(user, pelangganId);
        if (jumlah == null || !Uang.lebihDariNol(jumlah)) {
            throw new AkuntansiException("Jumlah pembayaran harus lebih dari nol.");
        }
        BigDecimal sisa = sisa(user, pelangganId);
        if (!Uang.lebihDariNol(sisa)) {
            throw new AkuntansiException(pelanggan.getNama() + " tidak punya kasbon yang belum lunas.");
        }
        if (Uang.normal(jumlah).compareTo(sisa) > 0) {
            throw new AkuntansiException("Pembayaran " + Uang.rupiahRinci(jumlah) + " melebihi sisa kasbon "
                    + pelanggan.getNama() + " sebesar " + Uang.rupiahRinci(sisa) + ".");
        }

        String bersih = catatan == null || catatan.isBlank() ? null : catatan.trim();
        String keterangan = "Pembayaran kasbon " + pelanggan.getNama() + (bersih == null ? "" : " — " + bersih);

        List<JurnalUmum> baris = new ArrayList<>();
        baris.add(baris(accountService.akunBaku(user, BaganAkunStandar.KAS), JenisSaldo.DEBIT, jumlah));
        baris.add(baris(accountService.akunBaku(user, BaganAkunStandar.PIUTANG_USAHA), JenisSaldo.KREDIT, jumlah));
        Jurnal jurnal = jurnalService.simpanJurnalSistem(user, tanggal, potong(keterangan, 200),
                TipeJurnal.UMUM, baris, true);

        PembayaranPiutang p = new PembayaranPiutang();
        p.setUser(user);
        p.setPelanggan(pelanggan);
        p.setTanggal(tanggal);
        p.setJumlah(Uang.normal(jumlah));
        p.setCatatan(bersih == null ? null : potong(bersih, 150));
        p.setJurnal(jurnal);
        return pembayaranRepository.save(p);
    }

    /**
     * Membatalkan pembayaran kasbon yang salah catat: jurnalnya dibalik dan sisa
     * kasbon pelanggan naik lagi. Staf hanya boleh membatalkan pembayaran yang
     * dicatatnya sendiri pada hari yang sama, sama seperti transaksi penjualan.
     */
    @Transactional
    public PembayaranPiutang batalkanBayar(User user, User pengguna, Long pelangganId, Long pembayaranId,
            String alasan) {
        kunciPembukuan.ambil(user);
        PembayaranPiutang p = pembayaranRepository.cariMilikPengguna(pembayaranId, user.getId())
                .filter(x -> x.getPelanggan().getId().equals(pelangganId))
                .orElseThrow(() -> new AkuntansiException("Pembayaran tidak ditemukan."));
        if (p.isDibatalkan()) {
            throw new AkuntansiException("Pembayaran ini sudah dibatalkan.");
        }
        LocalDate hariIni = PenjualanService.hariIni();
        if (!pengguna.isManajer() && (!pengguna.getUsername().equals(p.getDibuatOleh())
                || !hariIni.equals(p.getTanggal()))) {
            throw new AkuntansiException("Staf hanya dapat membatalkan pembayaran yang dicatatnya sendiri pada "
                    + "hari yang sama. Minta manajer untuk membatalkannya.");
        }

        String bersih = alasan == null || alasan.isBlank() ? null : potong(alasan.trim(), 150);
        if (p.getJurnal() != null) {
            String keterangan = "batal bayar kasbon " + p.getPelanggan().getNama()
                    + (bersih == null ? "" : ": " + bersih);
            p.setJurnalBatal(jurnalService.balikSekali(user, p.getJurnal().getId(), hariIni,
                    potong(keterangan, 160)));
        }
        p.setDibatalkan(true);
        p.setDibatalkanPada(LocalDateTime.now(PenjualanService.ZONA));
        p.setDibatalkanOleh(pengguna.getUsername());
        p.setAlasanBatal(bersih);
        return pembayaranRepository.save(p);
    }

    @Transactional(readOnly = true)
    public List<PembayaranPiutang> pembayaranRentang(User user, LocalDate dari, LocalDate sampai) {
        return pembayaranRepository.daftarRentang(user.getId(), dari, sampai);
    }

    private Pelanggan ambilPelanggan(User user, Long id) {
        return pelangganRepository.findById(id)
                .filter(p -> p.getUser() != null && p.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new AkuntansiException("Pelanggan tidak ditemukan."));
    }

    private static JurnalUmum baris(com.projekan.akuntansi.models.Account akun, JenisSaldo sisi,
            BigDecimal nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setAccount(akun);
        b.setJenisSaldo(sisi);
        b.setNominal(Uang.normal(nominal));
        return b;
    }

    static String potong(String teks, int maks) {
        return teks.length() <= maks ? teks : teks.substring(0, maks - 1) + "…";
    }
}
