package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.FakturForm;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.ItemFaktur;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.FakturPenjualanRepository;
import com.projekan.akuntansi.repository.JurnalUmumRepository;
import com.projekan.akuntansi.repository.PelangganRepository;
import com.projekan.akuntansi.repository.ProdukRepository;
import com.projekan.akuntansi.util.Uang;

/**
 * Siklus pendapatan: faktur penjualan yang menjurnal dirinya sendiri.
 *
 * <p>
 * Inilah bagian yang membuat aplikasi ini menjadi sistem informasi akuntansi,
 * bukan sekadar pencatat jurnal. Pengguna memasukkan transaksi dalam bahasa
 * bisnis — pelanggan, barang, kuantitas — dan sistem menurunkan jurnalnya
 * sendiri. Karena akun dipilih oleh aturan, bukan oleh pengguna, tidak ada lagi
 * peluang salah pilih akun pada transaksi rutin.
 *
 * <p>
 * Produk dibedakan menurut cara persediaannya berkurang:
 * <ul>
 * <li>barang fisik mengurangi stok per unit dan akun Persediaan;</li>
 * <li>produk elektrik (pulsa, paket data, token) memotong akun Saldo Deposit
 * sebesar harga modalnya;</li>
 * <li>jasa tidak punya stok maupun harga modal.</li>
 * </ul>
 */
@Service
public class PenjualanService {

    public static final ZoneId ZONA = ZoneId.of("Asia/Jakarta");
    public static final String KODE_PELANGGAN_UMUM = "UMUM";
    public static final int BATAS_STOK_MENIPIS = 5;

    private final FakturPenjualanRepository fakturRepository;
    private final PelangganRepository pelangganRepository;
    private final ProdukRepository produkRepository;
    private final JurnalUmumRepository jurnalUmumRepository;
    private final AccountService accountService;
    private final JurnalService jurnalService;
    private final PeriodeService periodeService;
    private final KasbonService kasbonService;
    private final KunciPembukuan kunciPembukuan;

    public PenjualanService(FakturPenjualanRepository fakturRepository,
            PelangganRepository pelangganRepository, ProdukRepository produkRepository,
            JurnalUmumRepository jurnalUmumRepository, AccountService accountService,
            JurnalService jurnalService, PeriodeService periodeService, KasbonService kasbonService,
            KunciPembukuan kunciPembukuan) {
        this.fakturRepository = fakturRepository;
        this.pelangganRepository = pelangganRepository;
        this.produkRepository = produkRepository;
        this.jurnalUmumRepository = jurnalUmumRepository;
        this.accountService = accountService;
        this.jurnalService = jurnalService;
        this.periodeService = periodeService;
        this.kasbonService = kasbonService;
        this.kunciPembukuan = kunciPembukuan;
    }

    public static LocalDate hariIni() {
        return LocalDate.now(ZONA);
    }

    // ------------------------------------------------------------------ master

    @Transactional(readOnly = true)
    public List<Pelanggan> daftarPelanggan(User user) {
        return pelangganRepository.findByUserOrderByKodeAsc(user);
    }

    @Transactional(readOnly = true)
    public List<Produk> daftarProduk(User user) {
        return produkRepository.findByUserOrderByKodeAsc(user);
    }

    @Transactional
    public void simpanPelanggan(User user, Pelanggan pelanggan) {
        if (pelangganRepository.existsByUserAndKode(user, pelanggan.getKode())) {
            throw new KodeMasterException("Kode pelanggan " + pelanggan.getKode() + " sudah dipakai.");
        }
        pelanggan.setUser(user);
        pelangganRepository.save(pelanggan);
    }

    /** Memperbaiki data pelanggan. Transaksi dan kasbonnya tetap melekat karena ditautkan lewat id. */
    @Transactional
    public Pelanggan ubahPelanggan(User user, Long id, Pelanggan data) {
        Pelanggan pelanggan = ambilPelanggan(user, id);
        if (adalahPelangganUmum(pelanggan)) {
            throw new AkuntansiException("Pelanggan Umum dipakai untuk pembeli tanpa nama, jadi tidak bisa diubah. "
                    + "Tambahkan pelanggan baru.");
        }
        String kode = data.getKode().trim();
        if (!pelanggan.getKode().equals(kode) && (KODE_PELANGGAN_UMUM.equalsIgnoreCase(kode)
                || pelangganRepository.existsByUserAndKode(user, kode))) {
            throw new KodeMasterException("Kode pelanggan " + kode + " sudah dipakai.");
        }
        pelanggan.setKode(kode);
        pelanggan.setNama(data.getNama().trim());
        pelanggan.setTelepon(bersihkan(data.getTelepon(), 30));
        pelanggan.setAlamat(bersihkan(data.getAlamat(), 200));
        return pelangganRepository.save(pelanggan);
    }

    @Transactional(readOnly = true)
    public Pelanggan ambilPelanggan(User user, Long id) {
        return pelangganRepository.findById(id)
                .filter(p -> p.getUser() != null && p.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new AkuntansiException("Pelanggan tidak ditemukan."));
    }

    /**
     * Pelanggan bawaan untuk pembeli yang tidak perlu dicatat namanya. Dibuat
     * otomatis saat pertama kali dibutuhkan.
     */
    @Transactional
    public Pelanggan pelangganUmum(User user) {
        return pelangganRepository.findByUserAndKode(user, KODE_PELANGGAN_UMUM).orElseGet(() -> {
            Pelanggan p = new Pelanggan();
            p.setKode(KODE_PELANGGAN_UMUM);
            p.setNama("Pelanggan Umum");
            p.setUser(user);
            return pelangganRepository.save(p);
        });
    }

    public static boolean adalahPelangganUmum(Pelanggan pelanggan) {
        return pelanggan != null && KODE_PELANGGAN_UMUM.equalsIgnoreCase(pelanggan.getKode());
    }

    @Transactional(readOnly = true)
    public Produk ambilProduk(User user, Long id) {
        return produkRepository.findById(id)
                .filter(p -> p.getUser() != null && p.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new AkuntansiException("Produk tidak ditemukan."));
    }

    @Transactional
    public void simpanProduk(User user, Produk produk) {
        tambahProduk(user, produk, hariIni());
    }

    /**
     * Menambah produk baru. Stok awal barang fisik dicatat sebagai persediaan
     * yang berasal dari modal pemilik, sehingga akun Persediaan selalu sama
     * dengan nilai stok yang ada.
     */
    @Transactional
    public Produk tambahProduk(User user, Produk produk, LocalDate tanggal) {
        kunciPembukuan.ambil(user);
        if (produkRepository.existsByUserAndKode(user, produk.getKode())) {
            throw new KodeMasterException("Kode produk " + produk.getKode() + " sudah dipakai.");
        }
        if (produk.getJenis() == null) {
            produk.setJenis(JenisProduk.FISIK);
        }
        rapikanMenurutJenis(produk);
        produk.setAktif(true);
        produk.setUser(user);
        Produk tersimpan = produkRepository.save(produk);

        BigDecimal nilaiAwal = Uang.kali(produk.getHargaPokok(), BigDecimal.valueOf(produk.getStok()));
        if (produk.isBerstok() && produk.getStok() > 0 && Uang.lebihDariNol(nilaiAwal)) {
            catatJurnal(user, tanggal,
                    "Stok awal " + produk.getLabel() + " sebanyak " + produk.getStok() + " " + satuan(produk),
                    accountService.akunBaku(user, BaganAkunStandar.PERSEDIAAN),
                    accountService.akunBaku(user, BaganAkunStandar.MODAL), nilaiAwal);
        }
        return tersimpan;
    }

    /**
     * Mengubah data produk. Stok tidak diubah di sini melainkan lewat
     * {@link #tambahStok}, agar setiap tambahan stok tercatat di jurnal.
     */
    @Transactional
    public Produk ubahProduk(User user, Long id, Produk data) {
        kunciPembukuan.ambil(user);
        Produk produk = ambilProduk(user, id);
        String kode = data.getKode().trim();
        if (!produk.getKode().equalsIgnoreCase(kode) && produkRepository.existsByUserAndKode(user, kode)) {
            throw new KodeMasterException("Kode produk " + kode + " sudah dipakai.");
        }

        JenisProduk jenisBaru = data.getJenis() == null ? produk.getJenis() : data.getJenis();
        if (jenisBaru != produk.getJenis() && produk.getStok() > 0) {
            throw new AkuntansiException("Produk ini masih punya stok " + produk.getStok()
                    + ". Jenis produk hanya bisa diganti saat stoknya kosong.");
        }
        boolean hargaModalBerubah = data.getHargaPokok() != null
                && Uang.normal(data.getHargaPokok()).compareTo(Uang.normal(produk.getHargaPokok())) != 0;
        if (hargaModalBerubah && produk.isBerstok() && produk.getStok() > 0) {
            throw new AkuntansiException("Harga modal barang yang masih punya stok tidak bisa diubah langsung, "
                    + "karena nilainya sudah tercatat di persediaan. Gunakan Tambah stok: "
                    + "harga modal baru dirata-rata otomatis dengan stok lama.");
        }

        produk.setKode(kode);
        produk.setNama(data.getNama().trim());
        produk.setSatuan(data.getSatuan() == null || data.getSatuan().isBlank() ? "pcs" : data.getSatuan().trim());
        produk.setKategori(data.getKategori() == null || data.getKategori().isBlank() ? null : data.getKategori().trim());
        produk.setHargaJual(Uang.normal(data.getHargaJual()));
        produk.setHargaPokok(Uang.normal(data.getHargaPokok()));
        produk.setJenis(jenisBaru);
        produk.setAktif(data.isAktif());
        rapikanMenurutJenis(produk);
        return produkRepository.save(produk);
    }

    /** Produk elektrik dan jasa tidak punya stok; jasa juga tidak punya harga modal. */
    private static void rapikanMenurutJenis(Produk produk) {
        if (!produk.isBerstok()) {
            produk.setStok(0);
        }
        if (produk.getJenis() == JenisProduk.JASA) {
            produk.setHargaPokok(Uang.NOL);
        }
    }

    /**
     * Menambah stok barang fisik, misalnya saat kulakan perdana atau voucher.
     * Persediaan bertambah dari sumber dana yang dipilih, dan harga modal
     * produk menjadi rata-rata tertimbang antara stok lama dan stok baru.
     */
    @Transactional
    public Produk tambahStok(User user, Long produkId, LocalDate tanggal, int kuantitas, BigDecimal hargaModal,
            SumberDana sumber, String catatan) {
        kunciPembukuan.ambil(user);
        Produk produk = ambilProduk(user, produkId);
        if (!produk.isBerstok()) {
            throw new AkuntansiException(produk.getJenis() == JenisProduk.ELEKTRIK
                    ? "Produk elektrik tidak punya stok per unit. Isi saldo deposit untuk menambah persediaannya."
                    : "Produk jasa tidak punya stok.");
        }
        if (kuantitas <= 0) {
            throw new AkuntansiException("Jumlah stok yang ditambah minimal 1.");
        }
        if (hargaModal == null || Uang.negatif(hargaModal)) {
            throw new AkuntansiException("Harga modal tidak boleh negatif.");
        }

        BigDecimal nilai = Uang.kali(hargaModal, BigDecimal.valueOf(kuantitas));
        if (Uang.lebihDariNol(nilai)) {
            catatJurnal(user, tanggal,
                    "Tambah stok " + produk.getLabel() + " sebanyak " + kuantitas + " " + satuan(produk)
                            + tambahanCatatan(catatan),
                    accountService.akunBaku(user, BaganAkunStandar.PERSEDIAAN), akunSumber(user, sumber), nilai);
        } else {
            periodeService.pastikanTerbuka(user, tanggal);
        }

        produk.setHargaPokok(hargaPokokRataRata(produk.getStok(), produk.getHargaPokok(), kuantitas, hargaModal));
        produk.setStok(produk.getStok() + kuantitas);
        return produkRepository.save(produk);
    }

    /**
     * Harga modal rata-rata tertimbang setelah stok bertambah, dibulatkan ke
     * rupiah penuh agar laba penjualan tidak memuat pecahan sen. Akibatnya
     * stok × harga modal bisa berselisih beberapa rupiah dari saldo akun
     * Persediaan, yang tetap mencatat harga beli sebenarnya.
     */
    public static BigDecimal hargaPokokRataRata(int stokLama, BigDecimal hargaLama, int tambahan,
            BigDecimal hargaBaru) {
        if (stokLama <= 0 || hargaLama == null) {
            return Uang.normal(hargaBaru);
        }
        BigDecimal nilaiLama = hargaLama.multiply(BigDecimal.valueOf(stokLama));
        BigDecimal nilaiBaru = hargaBaru.multiply(BigDecimal.valueOf(tambahan));
        return nilaiLama.add(nilaiBaru)
                .divide(BigDecimal.valueOf((long) stokLama + tambahan), 0, RoundingMode.HALF_UP)
                .setScale(2);
    }

    public static class KodeMasterException extends AkuntansiException {
        public KodeMasterException(String message) {
            super(message);
        }
    }

    // ---------------------------------------------------------- saldo deposit

    /** Satu mutasi saldo deposit, terbaru lebih dulu. */
    public record MutasiDeposit(LocalDate tanggal, Long jurnalId, String noBukti, String keterangan,
            BigDecimal masuk, BigDecimal keluar, BigDecimal saldo) {
    }

    /** Mengisi saldo deposit di server pulsa dari kas, utang, atau uang pribadi pemilik. */
    @Transactional
    public Jurnal isiDeposit(User user, LocalDate tanggal, BigDecimal jumlah, SumberDana sumber, String catatan) {
        if (jumlah == null || !Uang.lebihDariNol(jumlah)) {
            throw new AkuntansiException("Jumlah isi saldo harus lebih dari nol.");
        }
        kunciPembukuan.ambil(user);
        Account deposit = accountService.pastikanAkunBaku(user, BaganAkunStandar.SALDO_DEPOSIT);
        return catatJurnal(user, tanggal, "Isi saldo deposit" + tambahanCatatan(catatan), deposit,
                akunSumber(user, sumber), jumlah);
    }

    /** Saldo deposit saat ini dari seluruh jurnal yang sudah diposting. */
    @Transactional(readOnly = true)
    public BigDecimal saldoDeposit(User user) {
        return accountService.cariAkunBakuMenurutNama(user, BaganAkunStandar.SALDO_DEPOSIT)
                .map(akun -> saldoAkun(user, akun))
                .orElse(Uang.NOL);
    }

    @Transactional(readOnly = true)
    public List<MutasiDeposit> riwayatDeposit(User user, int batas) {
        Optional<Account> akun = accountService.cariAkunBakuMenurutNama(user, BaganAkunStandar.SALDO_DEPOSIT);
        if (akun.isEmpty()) {
            return List.of();
        }
        // Dihitung mundur dari saldo sekarang, sehingga cukup memuat mutasi yang ditampilkan.
        List<JurnalUmum> baris = jurnalUmumRepository.barisTerbaru(user.getId(), akun.get().getId(),
                StatusJurnal.POSTED, PageRequest.of(0, batas));
        List<MutasiDeposit> hasil = new ArrayList<>();
        BigDecimal saldo = saldoAkun(user, akun.get());
        for (JurnalUmum b : baris) {
            BigDecimal masuk = b.isDebit() ? Uang.normal(b.getNominal()) : Uang.NOL;
            BigDecimal keluar = b.isDebit() ? Uang.NOL : Uang.normal(b.getNominal());
            Jurnal j = b.getJurnal();
            hasil.add(new MutasiDeposit(j.getTanggal(), j.getId(), j.getNoBukti(), j.getKeterangan(),
                    masuk, keluar, saldo));
            saldo = Uang.kurang(Uang.tambah(saldo, keluar), masuk);
        }
        return hasil;
    }

    private BigDecimal saldoAkun(User user, Account akun) {
        return Uang.normal(jurnalUmumRepository.saldoDebitAkun(user.getId(), akun.getId(), StatusJurnal.POSTED));
    }

    // ------------------------------------------------------------------ faktur

    @Transactional(readOnly = true)
    public List<FakturPenjualan> daftarFaktur(User user) {
        return fakturRepository.daftarMilikPengguna(user.getId());
    }

    @Transactional(readOnly = true)
    public List<FakturPenjualan> daftarFaktur(User user, LocalDate dari, LocalDate sampai) {
        return fakturRepository.daftarRentang(user.getId(), dari, sampai);
    }

    /**
     * Mencari transaksi di semua tanggal menurut nomor faktur, nomor tujuan,
     * nama pelanggan, atau nama produk; terbaru lebih dulu.
     */
    @Transactional(readOnly = true)
    public List<FakturPenjualan> cariFaktur(User user, String kata, int batas) {
        if (kata == null || kata.isBlank()) {
            return List.of();
        }
        // Pencarian dikerjakan basis data; yang dimuat hanya faktur yang cocok.
        String dicari = kata.trim().toLowerCase(java.util.Locale.ROOT);
        String lolos = dicari.replace("!", "!!").replace("%", "!%").replace("_", "!_");
        String angka = dicari.replaceAll("[^0-9]", "");
        List<Long> id = fakturRepository.cariId(user.getId(), "%" + lolos + "%",
                angka.length() >= 3 ? "%" + angka + "%" : "", PageRequest.of(0, batas));
        return id.isEmpty() ? List.of() : fakturRepository.daftarMenurutId(id);
    }

    /** Apakah faktur memuat kata (huruf kecil) pada nomor, nomor tujuan, pelanggan, atau produknya. */
    public static boolean cocok(FakturPenjualan f, String kata) {
        java.util.function.Predicate<String> memuat = t -> t != null
                && t.toLowerCase(java.util.Locale.ROOT).contains(kata);
        // Nomor HP juga dicocokkan tanpa spasi atau tanda hubung.
        String angkaDicari = kata.replaceAll("[^0-9]", "");
        boolean nomorCocok = f.getNomorTujuan() != null && angkaDicari.length() >= 3
                && f.getNomorTujuan().replaceAll("[^0-9]", "").contains(angkaDicari);
        return memuat.test(f.getNomor()) || memuat.test(f.getNomorTujuan()) || nomorCocok
                || memuat.test(f.getPelanggan().getNama())
                || f.getItems().stream().anyMatch(i -> memuat.test(i.getProduk().getNama()));
    }

    @Transactional(readOnly = true)
    public FakturPenjualan ambilFaktur(User user, Long id) {
        return fakturRepository.cariMilikPengguna(id, user.getId())
                .orElseThrow(() -> new AkuntansiException("Faktur tidak ditemukan."));
    }

    /**
     * Menyimpan faktur sekaligus membangkitkan jurnalnya.
     *
     * <p>
     * Keduanya berada dalam satu transaksi. Bila jurnal gagal dibuat — misalnya
     * karena periodenya sudah ditutup, akun bakunya belum ada, atau saldo
     * deposit tidak cukup — fakturnya pun tidak tersimpan, sehingga tidak
     * pernah ada faktur yang menggantung tanpa catatan akuntansi.
     */
    @Transactional
    public FakturPenjualan simpanFaktur(User user, FakturForm form) {
        List<FakturForm.ItemForm> terisi = form.getItemsTerisi();

        for (FakturForm.ItemForm item : terisi) {
            if (item.isTidakLengkap()) {
                throw new AkuntansiException(
                        "Ada baris barang yang belum lengkap. Pilih produk dan isi kuantitas minimal 1.");
            }
        }
        if (terisi.isEmpty()) {
            throw new AkuntansiException("Faktur harus berisi minimal satu barang.");
        }

        kunciPembukuan.ambil(user);

        periodeService.pastikanTerbuka(user, form.getTanggal());

        Pelanggan pelanggan = form.getPelangganId() == null
                ? pelangganUmum(user)
                : ambilPelanggan(user, form.getPelangganId());
        if (form.getCaraBayar() == CaraBayar.KREDIT && adalahPelangganUmum(pelanggan)) {
            throw new AkuntansiException("Kasbon harus atas nama pelanggan. Pilih atau tambahkan pelanggan dulu.");
        }

        FakturPenjualan faktur = new FakturPenjualan();
        faktur.setUser(user);
        faktur.setTanggal(form.getTanggal());
        faktur.setPelanggan(pelanggan);
        faktur.setCaraBayar(form.getCaraBayar());
        faktur.setNomorTujuan(bersihkan(form.getNomorTujuan(), 30));
        faktur.setCatatan(bersihkan(form.getCatatan(), 200));

        BigDecimal pokokElektrik = Uang.NOL;
        for (FakturForm.ItemForm baris : terisi) {
            Produk produk = produkRepository.findById(baris.getProdukId())
                    .filter(p -> p.getUser() != null && p.getUser().getId().equals(user.getId()))
                    .orElseThrow(() -> new AkuntansiException("Produk tidak ditemukan."));

            if (!produk.isAktif()) {
                throw new AkuntansiException("Produk " + produk.getNama() + " sedang nonaktif dan tidak bisa dijual.");
            }
            if (produk.isBerstok() && produk.getStok() < baris.getKuantitas()) {
                throw new AkuntansiException(String.format(
                        "Stok %s tinggal %d, tidak cukup untuk penjualan %d unit.",
                        produk.getNama(), produk.getStok(), baris.getKuantitas()));
            }

            ItemFaktur item = new ItemFaktur();
            item.setProduk(produk);
            item.setKuantitas(baris.getKuantitas());
            item.setHargaJual(Uang.normal(produk.getHargaJual()));
            item.setHargaPokok(Uang.normal(produk.getHargaPokok()));
            faktur.tambahItem(item);

            if (produk.isElektrik()) {
                pokokElektrik = Uang.tambah(pokokElektrik, item.getSubtotalPokok());
            }
            if (produk.isBerstok()) {
                produk.setStok(produk.getStok() - baris.getKuantitas());
                produkRepository.save(produk);
            }
        }

        if (Uang.lebihDariNol(pokokElektrik)) {
            BigDecimal saldo = saldoDeposit(user);
            if (saldo.compareTo(pokokElektrik) < 0) {
                throw new AkuntansiException("Saldo deposit tidak cukup. Sisa " + Uang.rupiahRinci(saldo)
                        + ", dibutuhkan " + Uang.rupiahRinci(pokokElektrik)
                        + " untuk transaksi ini. Isi saldo deposit dulu.");
            }
        }

        faktur.setNomor(nomorFakturBerikutnya(user, form.getTanggal()));
        FakturPenjualan tersimpan = fakturRepository.save(faktur);

        Jurnal jurnal = buatJurnalPenjualan(user, tersimpan);
        tersimpan.setJurnal(jurnal);
        return fakturRepository.save(tersimpan);
    }

    /**
     * Membatalkan faktur, misalnya pulsa gagal masuk atau salah nomor.
     *
     * <p>
     * Faktur tidak dihapus. Jurnalnya dibalik dengan jurnal pembalik bertanggal
     * hari ini — yang sekaligus mengembalikan saldo deposit untuk produk
     * elektrik — dan stok barang fisik dikembalikan. Staf hanya boleh
     * membatalkan transaksi buatannya sendiri pada hari yang sama.
     */
    @Transactional
    public FakturPenjualan batalkanFaktur(User user, User pengguna, Long id, String alasan) {
        kunciPembukuan.ambil(user);
        FakturPenjualan faktur = ambilFaktur(user, id);
        LocalDate hariIni = hariIni();
        if (faktur.isDibatalkan()) {
            throw new AkuntansiException("Transaksi " + faktur.getNomor() + " sudah dibatalkan.");
        }
        if (!pengguna.isManajer() && (!pengguna.getUsername().equals(faktur.getDibuatOleh())
                || !hariIni.equals(faktur.getTanggal()))) {
            throw new AkuntansiException("Staf hanya dapat membatalkan transaksi buatannya sendiri pada hari "
                    + "yang sama. Minta manajer untuk membatalkan transaksi ini.");
        }
        if (faktur.getCaraBayar() == CaraBayar.KREDIT) {
            BigDecimal sisa = kasbonService.sisa(user, faktur.getPelanggan().getId());
            if (sisa.compareTo(faktur.getTotal()) < 0) {
                throw new AkuntansiException("Kasbon " + faktur.getPelanggan().getNama()
                        + " sudah dibayar sebagian atau lunas, sehingga transaksi ini tidak bisa dibatalkan. "
                        + "Kalau pembayarannya salah catat, batalkan pembayaran itu dulu dari rincian kasbon.");
            }
        }

        String bersih = bersihkan(alasan, 150);
        Jurnal pembalik = null;
        if (faktur.getJurnal() != null) {
            pembalik = jurnalService.balikSekali(user, faktur.getJurnal().getId(), hariIni,
                    "batal " + faktur.getNomor() + (bersih == null ? "" : ": " + bersih));
        }
        for (ItemFaktur item : faktur.getItems()) {
            Produk produk = item.getProduk();
            if (produk.isBerstok()) {
                produk.setStok(produk.getStok() + item.getKuantitas());
                produkRepository.save(produk);
            }
        }

        faktur.setDibatalkan(true);
        faktur.setDibatalkanPada(LocalDateTime.now(ZONA));
        faktur.setDibatalkanOleh(pengguna.getUsername());
        faktur.setAlasanBatal(bersih);
        faktur.setJurnalBatal(pembalik);
        return fakturRepository.save(faktur);
    }

    /**
     * Menurunkan jurnal dari sebuah faktur.
     *
     * <p>
     * Penjualan tunai mendebit Kas, penjualan kredit mendebit Piutang Usaha.
     * Harga pokok barang fisik mengurangi Persediaan, sedangkan harga pokok
     * produk elektrik mengurangi Saldo Deposit. Jasa tidak punya harga pokok.
     */
    private Jurnal buatJurnalPenjualan(User user, FakturPenjualan faktur) {
        Account akunDebit = faktur.getCaraBayar() == CaraBayar.TUNAI
                ? accountService.akunBaku(user, BaganAkunStandar.KAS)
                : accountService.akunBaku(user, BaganAkunStandar.PIUTANG_USAHA);
        Account akunPenjualan = accountService.akunBaku(user, BaganAkunStandar.PENJUALAN);

        BigDecimal total = faktur.getTotal();
        BigDecimal pokokFisik = Uang.NOL;
        BigDecimal pokokElektrik = Uang.NOL;
        for (ItemFaktur item : faktur.getItems()) {
            if (item.getProduk().isElektrik()) {
                pokokElektrik = Uang.tambah(pokokElektrik, item.getSubtotalPokok());
            } else {
                pokokFisik = Uang.tambah(pokokFisik, item.getSubtotalPokok());
            }
        }

        List<JurnalUmum> baris = new ArrayList<>();
        baris.add(baris(akunDebit, JenisSaldo.DEBIT, total));
        baris.add(baris(akunPenjualan, JenisSaldo.KREDIT, total));

        BigDecimal totalPokok = Uang.tambah(pokokFisik, pokokElektrik);
        if (Uang.lebihDariNol(totalPokok)) {
            baris.add(baris(accountService.akunBaku(user, BaganAkunStandar.HARGA_POKOK_PENJUALAN),
                    JenisSaldo.DEBIT, totalPokok));
            if (Uang.lebihDariNol(pokokFisik)) {
                baris.add(baris(accountService.akunBaku(user, BaganAkunStandar.PERSEDIAAN),
                        JenisSaldo.KREDIT, pokokFisik));
            }
            if (Uang.lebihDariNol(pokokElektrik)) {
                baris.add(baris(accountService.pastikanAkunBaku(user, BaganAkunStandar.SALDO_DEPOSIT),
                        JenisSaldo.KREDIT, pokokElektrik));
            }
        }

        String keterangan = String.format("Penjualan %s kepada %s (%s)%s",
                faktur.getNomor(), faktur.getPelanggan().getNama(),
                faktur.getCaraBayar().getLabel().toLowerCase(),
                faktur.getNomorTujuan() == null ? "" : " ke " + faktur.getNomorTujuan());

        return jurnalService.simpanJurnalSistem(user, faktur.getTanggal(), KasbonService.potong(keterangan, 200),
                TipeJurnal.UMUM, baris, true);
    }

    // ------------------------------------------------------------------ bantuan

    /** Jurnal dua baris yang langsung diposting: satu akun didebit, satu dikredit. */
    private Jurnal catatJurnal(User user, LocalDate tanggal, String keterangan, Account debit, Account kredit,
            BigDecimal nominal) {
        List<JurnalUmum> baris = new ArrayList<>();
        baris.add(baris(debit, JenisSaldo.DEBIT, nominal));
        baris.add(baris(kredit, JenisSaldo.KREDIT, nominal));
        return jurnalService.simpanJurnalSistem(user, tanggal, KasbonService.potong(keterangan, 200),
                TipeJurnal.UMUM, baris, true);
    }

    private Account akunSumber(User user, SumberDana sumber) {
        return accountService.akunBaku(user, (sumber == null ? SumberDana.KAS : sumber).getNoReff());
    }

    private JurnalUmum baris(Account account, JenisSaldo sisi, BigDecimal nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setAccount(account);
        b.setJenisSaldo(sisi);
        b.setNominal(Uang.normal(nominal));
        return b;
    }

    private static String satuan(Produk produk) {
        return produk.getSatuan() == null || produk.getSatuan().isBlank() ? "pcs" : produk.getSatuan();
    }

    private static String tambahanCatatan(String catatan) {
        return catatan == null || catatan.isBlank() ? "" : " — " + catatan.trim();
    }

    private static String bersihkan(String teks, int maks) {
        if (teks == null || teks.isBlank()) {
            return null;
        }
        return KasbonService.potong(teks.trim(), maks);
    }

    private String nomorFakturBerikutnya(User user, LocalDate tanggal) {
        String awalan = String.format("FJ-%04d-%02d-", tanggal.getYear(), tanggal.getMonthValue());
        String terakhir = fakturRepository.nomorTerakhir(user.getId(), awalan);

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
