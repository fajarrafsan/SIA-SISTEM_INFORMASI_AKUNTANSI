package com.projekan.akuntansi.api;

import static com.projekan.akuntansi.api.ApiPermintaan.KUNCI_PERMINTAAN;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.DaftarFakturDto;
import com.projekan.akuntansi.api.ApiDto.DaftarKasbonDto;
import com.projekan.akuntansi.api.ApiDto.DepositDto;
import com.projekan.akuntansi.api.ApiDto.FakturDto;
import com.projekan.akuntansi.api.ApiDto.KoreksiStokDto;
import com.projekan.akuntansi.api.ApiDto.MutasiDepositDto;
import com.projekan.akuntansi.api.ApiDto.PelangganDto;
import com.projekan.akuntansi.api.ApiDto.ProdukDto;
import com.projekan.akuntansi.api.ApiDto.RekapHarianDto;
import com.projekan.akuntansi.api.ApiDto.RincianKasbonDto;
import com.projekan.akuntansi.dto.FakturForm;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.KasbonService;
import com.projekan.akuntansi.services.KoreksiStokService;
import com.projekan.akuntansi.services.PenjualanService;
import com.projekan.akuntansi.services.PermintaanSekaliService;
import com.projekan.akuntansi.services.RekapPenjualanService;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.util.Uang;

import jakarta.validation.Valid;

/**
 * Siklus pendapatan untuk warung pulsa: transaksi penjualan, produk dan
 * stoknya, saldo deposit, kasbon pelanggan, serta rekap harian.
 */
@RestController
@RequestMapping("/api/penjualan")
public class PenjualanApiController {

    private static final int HARI_TREN = 7;
    private static final int BATAS_RIWAYAT_DEPOSIT = 50;
    private static final int BATAS_CARI = 50;
    private static final int BATAS_RIWAYAT_KOREKSI = 20;

    private final PenjualanService penjualanService;
    private final KasbonService kasbonService;
    private final RekapPenjualanService rekapService;
    private final KoreksiStokService koreksiStokService;
    private final JurnalService jurnalService;
    private final UserService userService;
    private final PermintaanSekaliService permintaanSekali;

    public PenjualanApiController(PenjualanService penjualanService, KasbonService kasbonService,
            RekapPenjualanService rekapService, KoreksiStokService koreksiStokService, JurnalService jurnalService,
            UserService userService, PermintaanSekaliService permintaanSekali) {
        this.penjualanService = penjualanService;
        this.kasbonService = kasbonService;
        this.rekapService = rekapService;
        this.koreksiStokService = koreksiStokService;
        this.jurnalService = jurnalService;
        this.userService = userService;
        this.permintaanSekali = permintaanSekali;
    }

    // ------------------------------------------------------------------- rekap

    /** Rekap harian: omzet, laba, uang masuk, produk terlaris, saldo deposit, kasbon, dan stok menipis. */
    @GetMapping("/rekap")
    public RekapHarianDto rekap(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate tanggal) {
        LocalDate hariIni = PenjualanService.hariIni();
        LocalDate dipilih = tanggal == null ? hariIni : tanggal;
        return RekapHarianDto.dari(rekapService.ringkasan(userService.pembukuanSaatIni(), dipilih, HARI_TREN),
                hariIni);
    }

    // ------------------------------------------------------------------ faktur

    /**
     * Transaksi pada satu tanggal (bawaan: hari ini). Parameter {@code cari}
     * menyaring nomor faktur, nomor tujuan, nama pelanggan, atau nama produk.
     */
    @GetMapping("/faktur")
    @Transactional(readOnly = true)
    public DaftarFakturDto daftarFaktur(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate tanggal,
            @RequestParam(required = false) String cari) {
        User user = userService.pembukuanSaatIni();
        LocalDate dipilih = tanggal == null ? PenjualanService.hariIni() : tanggal;
        List<FakturPenjualan> faktur = penjualanService.daftarFaktur(user, dipilih, dipilih);
        if (cari != null && !cari.isBlank()) {
            String kata = cari.trim().toLowerCase(Locale.ROOT);
            faktur = faktur.stream().filter(f -> PenjualanService.cocok(f, kata)).toList();
        }
        return DaftarFakturDto.dari(dipilih, faktur);
    }

    /** Mencari transaksi di semua tanggal; dipakai untuk menelusuri keluhan "pulsa belum masuk". */
    @GetMapping("/faktur/cari")
    @Transactional(readOnly = true)
    public List<ApiDto.RingkasFakturDto> cariFaktur(@RequestParam String q) {
        return penjualanService.cariFaktur(userService.pembukuanSaatIni(), q, BATAS_CARI).stream()
                .map(ApiDto.RingkasFakturDto::dari)
                .toList();
    }

    @GetMapping("/faktur/{id}")
    @Transactional(readOnly = true)
    public FakturDto rincianFaktur(@PathVariable Long id) {
        return rincian(userService.pembukuanSaatIni(), id);
    }

    /** Menyimpan transaksi; jurnal penjualannya dibuat otomatis dalam transaksi yang sama. */
    @PostMapping("/faktur")
    @ResponseStatus(HttpStatus.CREATED)
    public FakturDto simpanFaktur(@RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.Faktur permintaan) {
        User user = userService.pembukuanSaatIni();
        FakturForm form = new FakturForm();
        form.setTanggal(permintaan.tanggal());
        form.setPelangganId(permintaan.pelangganId());
        form.setCaraBayar(permintaan.caraBayar());
        form.setNomorTujuan(permintaan.nomorTujuan());
        form.setCatatan(permintaan.catatan());
        form.setItems(permintaan.items().stream().map(item -> {
            FakturForm.ItemForm baris = new FakturForm.ItemForm();
            baris.setProdukId(item.produkId());
            baris.setKuantitas(item.kuantitas());
            return baris;
        }).collect(Collectors.toCollection(ArrayList::new)));

        Long id = permintaanSekali.jalankan(user, kunci, "FAKTUR", permintaan,
                () -> penjualanService.simpanFaktur(user, form).getId());
        return rincian(user, id);
    }

    /** Membatalkan transaksi: jurnal dibalik, stok dan saldo deposit kembali. */
    @PostMapping("/faktur/{id}/batal")
    public FakturDto batalkanFaktur(@PathVariable Long id,
            @Valid @RequestBody(required = false) ApiPermintaan.BatalFaktur permintaan) {
        User pengguna = userService.penggunaSaatIni();
        User user = userService.pemilikPembukuan(pengguna);
        penjualanService.batalkanFaktur(user, pengguna, id, permintaan == null ? null : permintaan.alasan());
        return rincian(user, id);
    }

    private FakturDto rincian(User user, Long id) {
        FakturPenjualan faktur = penjualanService.ambilFaktur(user, id);
        Jurnal jurnal = faktur.isSudahDijurnal() ? jurnalService.ambilMilik(user, faktur.getJurnal().getId()) : null;
        return FakturDto.dari(faktur, jurnal);
    }

    // --------------------------------------------------------------- pelanggan

    @GetMapping("/pelanggan")
    public List<PelangganDto> daftarPelanggan() {
        return penjualanService.daftarPelanggan(userService.pembukuanSaatIni()).stream()
                .map(PelangganDto::dari)
                .toList();
    }

    @PostMapping("/pelanggan")
    @ResponseStatus(HttpStatus.CREATED)
    public PelangganDto tambahPelanggan(@Valid @RequestBody ApiPermintaan.Pelanggan permintaan) {
        Pelanggan pelanggan = keEntitas(permintaan);
        penjualanService.simpanPelanggan(userService.pembukuanSaatIni(), pelanggan);
        return PelangganDto.dari(pelanggan);
    }

    @PutMapping("/pelanggan/{id}")
    public PelangganDto ubahPelanggan(@PathVariable Long id, @Valid @RequestBody ApiPermintaan.Pelanggan permintaan) {
        return PelangganDto.dari(penjualanService.ubahPelanggan(userService.pembukuanSaatIni(), id,
                keEntitas(permintaan)));
    }

    private static Pelanggan keEntitas(ApiPermintaan.Pelanggan permintaan) {
        Pelanggan pelanggan = new Pelanggan();
        pelanggan.setKode(permintaan.kode().trim());
        pelanggan.setNama(permintaan.nama().trim());
        pelanggan.setAlamat(kosongJadiNull(permintaan.alamat()));
        pelanggan.setTelepon(kosongJadiNull(permintaan.telepon()));
        return pelanggan;
    }

    // ------------------------------------------------------------------ produk

    @GetMapping("/produk")
    public List<ProdukDto> daftarProduk(@RequestParam(required = false) Boolean aktif) {
        return penjualanService.daftarProduk(userService.pembukuanSaatIni()).stream()
                .filter(p -> aktif == null || p.isAktif() == aktif)
                .map(ProdukDto::dari)
                .toList();
    }

    @GetMapping("/produk/{id}")
    public ProdukDto rincianProduk(@PathVariable Long id) {
        return ProdukDto.dari(penjualanService.ambilProduk(userService.pembukuanSaatIni(), id));
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/produk")
    @ResponseStatus(HttpStatus.CREATED)
    public ProdukDto tambahProduk(@Valid @RequestBody ApiPermintaan.Produk permintaan) {
        Produk produk = keEntitas(permintaan);
        produk.setStok(permintaan.stok() == null ? 0 : permintaan.stok());
        return ProdukDto.dari(penjualanService.tambahProduk(userService.pembukuanSaatIni(), produk,
                PenjualanService.hariIni()));
    }

    /** Mengubah data produk; stok berubah hanya lewat tambah stok, koreksi stok, dan penjualan. */
    @PreAuthorize("hasRole('MANAJER')")
    @PutMapping("/produk/{id}")
    public ProdukDto ubahProduk(@PathVariable Long id, @Valid @RequestBody ApiPermintaan.Produk permintaan) {
        Produk data = keEntitas(permintaan);
        data.setAktif(permintaan.aktif() == null || permintaan.aktif());
        return ProdukDto.dari(penjualanService.ubahProduk(userService.pembukuanSaatIni(), id, data));
    }

    @PostMapping("/produk/{id}/stok")
    public ProdukDto tambahStok(@PathVariable Long id,
            @RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.TambahStok permintaan) {
        User user = userService.pembukuanSaatIni();
        permintaanSekali.jalankan(user, kunci, "STOK", List.of(id, permintaan),
                () -> penjualanService.tambahStok(user, id, permintaan.tanggal(), permintaan.kuantitas(),
                        permintaan.hargaModal(), permintaan.sumberDana(), permintaan.catatan()).getId());
        return ProdukDto.dari(penjualanService.ambilProduk(user, id));
    }

    /** Menyamakan stok dengan barang yang sebenarnya ada: rusak, hilang, hitung ulang, atau salah catat. */
    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/produk/{id}/koreksi-stok")
    public ProdukDto koreksiStok(@PathVariable Long id,
            @RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.KoreksiStok permintaan) {
        User user = userService.pembukuanSaatIni();
        permintaanSekali.jalankan(user, kunci, "KOREKSI_STOK", List.of(id, permintaan),
                () -> koreksiStokService.koreksi(user, id, permintaan.stokTercatat(), permintaan.stokSebenarnya(),
                        permintaan.alasan(), permintaan.sumberDana(), permintaan.catatan()).getId());
        return ProdukDto.dari(penjualanService.ambilProduk(user, id));
    }

    @PreAuthorize("hasRole('MANAJER')")
    @GetMapping("/produk/{id}/koreksi-stok")
    public List<KoreksiStokDto> riwayatKoreksi(@PathVariable Long id) {
        return koreksiStokService.riwayat(userService.pembukuanSaatIni(), id, BATAS_RIWAYAT_KOREKSI).stream()
                .map(KoreksiStokDto::dari)
                .toList();
    }

    private static Produk keEntitas(ApiPermintaan.Produk permintaan) {
        Produk produk = new Produk();
        produk.setKode(permintaan.kode().trim());
        produk.setNama(permintaan.nama().trim());
        String satuan = kosongJadiNull(permintaan.satuan());
        produk.setSatuan(satuan == null ? "pcs" : satuan);
        produk.setHargaJual(Uang.normal(permintaan.hargaJual()));
        produk.setHargaPokok(Uang.normal(permintaan.hargaPokok()));
        produk.setJenis(permintaan.jenis() == null ? JenisProduk.FISIK : permintaan.jenis());
        produk.setKategori(kosongJadiNull(permintaan.kategori()));
        return produk;
    }

    // ----------------------------------------------------------------- deposit

    @GetMapping("/deposit")
    public DepositDto deposit() {
        User user = userService.pembukuanSaatIni();
        return new DepositDto(penjualanService.saldoDeposit(user),
                penjualanService.riwayatDeposit(user, BATAS_RIWAYAT_DEPOSIT).stream()
                        .map(MutasiDepositDto::dari).toList());
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/deposit")
    @ResponseStatus(HttpStatus.CREATED)
    public DepositDto isiDeposit(@RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.IsiDeposit permintaan) {
        User user = userService.pembukuanSaatIni();
        permintaanSekali.jalankan(user, kunci, "DEPOSIT", permintaan,
                () -> penjualanService.isiDeposit(user, permintaan.tanggal(), permintaan.jumlah(),
                        permintaan.sumberDana(), permintaan.catatan()).getId());
        return deposit();
    }

    // ------------------------------------------------------------------ kasbon

    @GetMapping("/kasbon")
    public DaftarKasbonDto daftarKasbon() {
        return DaftarKasbonDto.dari(kasbonService.daftar(userService.pembukuanSaatIni()));
    }

    @GetMapping("/kasbon/{pelangganId}")
    public RincianKasbonDto rincianKasbon(@PathVariable Long pelangganId) {
        return RincianKasbonDto.dari(kasbonService.rincian(userService.pembukuanSaatIni(), pelangganId));
    }

    @PostMapping("/kasbon/{pelangganId}/bayar")
    public RincianKasbonDto bayarKasbon(@PathVariable Long pelangganId,
            @RequestHeader(value = KUNCI_PERMINTAAN, required = false) String kunci,
            @Valid @RequestBody ApiPermintaan.BayarKasbon permintaan) {
        User user = userService.pembukuanSaatIni();
        permintaanSekali.jalankan(user, kunci, "KASBON", List.of(pelangganId, permintaan),
                () -> kasbonService.bayar(user, pelangganId, permintaan.tanggal(), permintaan.jumlah(),
                        permintaan.catatan()).getId());
        return RincianKasbonDto.dari(kasbonService.rincian(user, pelangganId));
    }

    /** Membatalkan pembayaran yang salah catat: jurnal dibalik dan sisa kasbon naik lagi. */
    @PostMapping("/kasbon/{pelangganId}/bayar/{pembayaranId}/batal")
    public RincianKasbonDto batalkanBayarKasbon(@PathVariable Long pelangganId, @PathVariable Long pembayaranId,
            @Valid @RequestBody(required = false) ApiPermintaan.BatalFaktur permintaan) {
        User pengguna = userService.penggunaSaatIni();
        User user = userService.pemilikPembukuan(pengguna);
        kasbonService.batalkanBayar(user, pengguna, pelangganId, pembayaranId,
                permintaan == null ? null : permintaan.alasan());
        return RincianKasbonDto.dari(kasbonService.rincian(user, pelangganId));
    }

    private static String kosongJadiNull(String nilai) {
        return nilai == null || nilai.isBlank() ? null : nilai.trim();
    }
}
