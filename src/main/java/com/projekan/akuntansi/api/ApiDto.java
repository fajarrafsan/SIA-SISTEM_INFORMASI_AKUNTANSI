package com.projekan.akuntansi.api;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Month;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.projekan.akuntansi.dto.BarisBukuBesar;
import com.projekan.akuntansi.dto.BukuBesarAkun;
import com.projekan.akuntansi.dto.JurnalRingkas;
import com.projekan.akuntansi.dto.LabaRugi;
import com.projekan.akuntansi.dto.Neraca;
import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.dto.PerubahanModal;
import com.projekan.akuntansi.dto.SaldoAkun;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.AlasanKoreksi;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.ItemFaktur;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.KoreksiStok;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.StatusPeriode;
import com.projekan.akuntansi.models.TahapNeracaSaldo;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.KasbonService;
import com.projekan.akuntansi.services.PenjualanService;
import com.projekan.akuntansi.services.PengeluaranService;
import com.projekan.akuntansi.services.RekapPenjualanService;
import com.projekan.akuntansi.util.Uang;

/**
 * Bentuk data JSON yang dikirim REST API ke aplikasi mobile.
 *
 * <p>
 * Entitas JPA sengaja tidak diserialisasi langsung: entitas membawa relasi
 * malas (lazy) yang gagal dibaca setelah transaksi selesai, dan sebagian
 * memuat data yang tidak boleh keluar, seperti hash password pada
 * {@link User}. Setiap respons disusun ulang menjadi record sederhana di sini.
 */
public final class ApiDto {

    private static final Locale INDONESIA = Locale.forLanguageTag("id-ID");

    private ApiDto() {
    }

    // ------------------------------------------------------------------ umum

    /** Badan respons galat yang seragam untuk seluruh API. */
    public record Galat(int status, String pesan, Map<String, String> kolom) {
    }

    public record Pesan(String pesan) {
    }

    public record Status(String aplikasi, int versiApi) {
    }

    // ------------------------------------------------------------------ pengguna

    public record PenggunaDto(Long id, String username, String email, String role, String roleLabel,
            boolean manajer) {

        public static PenggunaDto dari(User user) {
            return new PenggunaDto(user.getId(), user.getUsername(), user.getEmail(), user.getRole().name(),
                    user.getRole().getLabel(), user.isManajer());
        }
    }

    public record HasilMasuk(String token, long berlakuDetik, PenggunaDto pengguna) {
    }

    public record HasilDaftar(String pesan, boolean emailTerkirim, String tautanAktivasi,
            boolean perluPersetujuan) {
    }

    public record StafDto(Long id, String username, String email, StatusAkses status, String statusLabel,
            boolean emailTerverifikasi) {

        public static StafDto dari(User user) {
            return new StafDto(user.getId(), user.getUsername(), user.getEmail(), user.getStatusAkses(),
                    user.getStatusAkses().getLabel(), user.isEmailTerverifikasi());
        }
    }

    // ------------------------------------------------------------------ periode

    public record PeriodeDto(int tahun, int bulan, String nilai, String label, StatusPeriode status,
            boolean tertutup, long jumlahJurnal, long jumlahDraf) {

        public static PeriodeDto dari(PeriodeOption p) {
            return new PeriodeDto(p.getTahun(), p.getBulan(), nilai(p.getTahun(), p.getBulan()), p.getLabel(),
                    p.getStatus(), p.isTertutup(), p.getJumlahJurnal(), p.getJumlahDraf());
        }

        public static PeriodeDto dari(YearMonth periode, StatusPeriode status) {
            return new PeriodeDto(periode.getYear(), periode.getMonthValue(),
                    nilai(periode.getYear(), periode.getMonthValue()), namaPeriode(periode), status,
                    status == StatusPeriode.TERTUTUP, 0, 0);
        }

        private static String nilai(int tahun, int bulan) {
            return String.format("%04d-%02d", tahun, bulan);
        }
    }

    public record TahapDto(String slug, String label, String keterangan) {

        public static TahapDto dari(TahapNeracaSaldo tahap) {
            return new TahapDto(tahap.getSlug(), tahap.getLabel(), tahap.getKeterangan());
        }

        public static List<TahapDto> semua() {
            return List.of(TahapNeracaSaldo.values()).stream().map(TahapDto::dari).toList();
        }
    }

    static String namaPeriode(YearMonth periode) {
        return Month.of(periode.getMonthValue()).getDisplayName(TextStyle.FULL, INDONESIA) + " "
                + periode.getYear();
    }

    // ------------------------------------------------------------------ akun

    public record AkunDto(Long id, String noReff, String namaReff, String keterangan, TipeAkun tipeAkun,
            String tipeAkunLabel, SaldoNormal saldoNormal, boolean aktif, boolean kontra) {

        public static AkunDto dari(Account a) {
            return new AkunDto(a.getId(), a.getNoReff(), a.getNamaReff(), a.getKeterangan(), a.getTipeAkun(),
                    a.getTipeAkun() == null ? null : a.getTipeAkun().getLabel(), a.getSaldoNormal(), a.isAktif(),
                    a.isKontra());
        }
    }

    // ------------------------------------------------------------------ jurnal

    public record BarisJurnalDto(Long id, Long accountId, String noReff, String namaAkun, JenisSaldo jenisSaldo,
            BigDecimal debit, BigDecimal kredit) {

        public static BarisJurnalDto dari(JurnalUmum b) {
            Account akun = b.getAccount();
            return new BarisJurnalDto(b.getId(), akun == null ? null : akun.getId(),
                    akun == null ? null : akun.getNoReff(), akun == null ? null : akun.getNamaReff(),
                    b.getJenisSaldo(), b.getDebit(), b.getKredit());
        }
    }

    public record JurnalDto(Long id, LocalDate tanggal, String noBukti, String keterangan, TipeJurnal tipe,
            String tipeLabel, StatusJurnal status, String statusLabel, BigDecimal totalDebit,
            BigDecimal totalKredit, boolean seimbang, Long jurnalAsalId, String jurnalAsalNoBukti,
            String dibuatOleh, LocalDateTime dibuatPada, List<BarisJurnalDto> baris,
            @JsonInclude(JsonInclude.Include.NON_NULL) Long pembalikId,
            @JsonInclude(JsonInclude.Include.NON_NULL) String pembalikNoBukti,
            @JsonInclude(JsonInclude.Include.NON_NULL) JurnalService.Sumber sumber) {

        public static JurnalDto dari(Jurnal j) {
            return rinci(j, null, null);
        }

        /**
         * Rincian satu jurnal beserta pembaliknya dan catatan yang menurunkannya.
         * Ketiga kolom terakhir tidak dikirim pada daftar, yang tidak memakainya.
         */
        public static JurnalDto rinci(Jurnal j, Jurnal pembalik, JurnalService.Sumber sumber) {
            // Baris debit ditampilkan lebih dulu, mengikuti kebiasaan penulisan jurnal.
            List<BarisJurnalDto> baris = j.getBaris().stream()
                    .sorted(Comparator.comparing((JurnalUmum b) -> b.isDebit() ? 0 : 1))
                    .map(BarisJurnalDto::dari)
                    .toList();
            Jurnal asal = j.getJurnalAsal();
            return new JurnalDto(j.getId(), j.getTanggal(), j.getNoBukti(), j.getKeterangan(), j.getTipe(),
                    j.getTipe() == null ? null : j.getTipe().getLabel(), j.getStatus(),
                    j.getStatus() == null ? null : j.getStatus().getLabel(), j.getTotalDebit(),
                    j.getTotalKredit(), j.isSeimbang(), asal == null ? null : asal.getId(),
                    asal == null ? null : asal.getNoBukti(), j.getDibuatOleh(), j.getDibuatPada(), baris,
                    pembalik == null ? null : pembalik.getId(), pembalik == null ? null : pembalik.getNoBukti(),
                    sumber);
        }
    }

    public record JurnalRingkasDto(Long id, LocalDate tanggal, String noBukti, String keterangan, TipeJurnal tipe,
            StatusJurnal status, BigDecimal total) {

        public static JurnalRingkasDto dari(JurnalRingkas j) {
            return new JurnalRingkasDto(j.id(), j.tanggal(), j.noBukti(), j.keterangan(), j.tipe(), j.status(),
                    j.totalDebit() == null ? BigDecimal.ZERO : j.totalDebit());
        }
    }

    public record DaftarJurnalDto(PeriodeDto periode, List<JurnalDto> jurnal, int jumlahJurnal, long jumlahDraft,
            BigDecimal totalDebitPosted, BigDecimal totalKreditPosted) {
    }

    // ------------------------------------------------------------------ saldo & laporan

    public record SaldoAkunDto(AkunDto akun, BigDecimal totalDebit, BigDecimal totalKredit, BigDecimal saldo,
            SaldoNormal sisi, BigDecimal nilaiDebit, BigDecimal nilaiKredit, boolean anomali) {

        public static SaldoAkunDto dari(SaldoAkun s) {
            return new SaldoAkunDto(AkunDto.dari(s.getAccount()), s.getTotalDebit(), s.getTotalKredit(),
                    s.getSaldo(), s.getSisi(), s.getNilaiDebit(), s.getNilaiKredit(), s.isAnomali());
        }
    }

    public record NeracaSaldoDto(PeriodeDto periode, TahapDto tahap, List<TahapDto> tahapList, String judul,
            List<SaldoAkunDto> baris, BigDecimal totalDebit, BigDecimal totalKredit, boolean seimbang,
            BigDecimal selisih, int jumlahAnomali, boolean adaPenyesuaian, boolean adaPenutup) {
    }

    /** Nilai satu akun pada laporan keuangan, sudah bertanda menurut arah tipenya. */
    public record NilaiAkunDto(Long accountId, String noReff, String namaReff, boolean kontra, BigDecimal nilai) {

        public static NilaiAkunDto dari(SaldoAkun s) {
            Account a = s.getAccount();
            return new NilaiAkunDto(a.getId(), a.getNoReff(), a.getNamaReff(), a.isKontra(), s.getKontribusi());
        }

        static List<NilaiAkunDto> daftar(List<SaldoAkun> saldo) {
            return saldo.stream()
                    .sorted(Comparator.comparing((SaldoAkun s) -> s.getAccount().getNoReff()))
                    .map(NilaiAkunDto::dari)
                    .toList();
        }
    }

    public record LabaRugiDto(List<NilaiAkunDto> pendapatan, List<NilaiAkunDto> beban, BigDecimal totalPendapatan,
            BigDecimal totalBeban, BigDecimal labaBersih, boolean laba, String istilahHasil, int persenMargin,
            boolean kosong) {

        public static LabaRugiDto dari(LabaRugi l) {
            return new LabaRugiDto(NilaiAkunDto.daftar(l.getPendapatan()), NilaiAkunDto.daftar(l.getBeban()),
                    l.getTotalPendapatan(), l.getTotalBeban(), l.getLabaBersih(), l.isLaba(), l.getIstilahHasil(),
                    l.getPersenMargin(), l.isKosong());
        }
    }

    public record NeracaDto(List<NilaiAkunDto> aset, List<NilaiAkunDto> kewajiban, List<NilaiAkunDto> ekuitas,
            BigDecimal labaBerjalan, boolean tampilkanLabaBerjalan, BigDecimal totalAset, BigDecimal totalKewajiban,
            BigDecimal totalEkuitas, BigDecimal totalKewajibanDanEkuitas, boolean seimbang, BigDecimal selisih) {

        public static NeracaDto dari(Neraca n) {
            return new NeracaDto(NilaiAkunDto.daftar(n.getAset()), NilaiAkunDto.daftar(n.getKewajiban()),
                    NilaiAkunDto.daftar(n.getEkuitas()), n.getLabaBerjalan(), n.isTampilkanLabaBerjalan(),
                    n.getTotalAset(), n.getTotalKewajiban(), n.getTotalEkuitas(), n.getTotalKewajibanDanEkuitas(),
                    n.isSeimbang(), n.getSelisih());
        }
    }

    public record PerubahanModalDto(BigDecimal modalAwal, BigDecimal setoranModal, BigDecimal labaBersih,
            BigDecimal prive, BigDecimal modalAkhir, boolean laba, String istilahHasil) {

        public static PerubahanModalDto dari(PerubahanModal p) {
            return new PerubahanModalDto(p.getModalAwal(), p.getSetoranModal(), p.getLabaBersih(), p.getPrive(),
                    p.getModalAkhir(), p.isLaba(), p.getIstilahHasil());
        }
    }

    public record LaporanDto(PeriodeDto periode, LabaRugiDto labaRugi, NeracaDto neraca,
            PerubahanModalDto perubahanModal) {
    }

    // ------------------------------------------------------------------ buku besar

    public record RingkasBukuBesarDto(AkunDto akun, BigDecimal saldoAwal, SaldoNormal sisiSaldoAwal,
            BigDecimal totalDebit, BigDecimal totalKredit, BigDecimal saldoAkhir, SaldoNormal sisiSaldoAkhir,
            boolean anomali) {

        public static RingkasBukuBesarDto dari(BukuBesarAkun b) {
            return new RingkasBukuBesarDto(AkunDto.dari(b.getAccount()), b.getSaldoAwal().getSaldo(),
                    b.getSaldoAwal().getSisi(), b.getTotalDebitPeriode(), b.getTotalKreditPeriode(),
                    b.getNilaiSaldoAkhir(), b.getSisiSaldoAkhir(), b.isAnomali());
        }
    }

    public record BarisBukuBesarDto(LocalDate tanggal, Long jurnalId, String noBukti, String keterangan,
            BigDecimal debit, BigDecimal kredit, BigDecimal saldo, SaldoNormal sisi, boolean saldoAwal) {

        public static BarisBukuBesarDto dari(BarisBukuBesar b) {
            return new BarisBukuBesarDto(b.getTanggal(), b.getJurnalId(), b.getNoBukti(), b.getKeterangan(),
                    b.getDebit(), b.getKredit(), b.getSaldoBerjalan(), b.getSisiSaldo(), b.isSaldoAwal());
        }
    }

    public record DaftarBukuBesarDto(PeriodeDto periode, TahapDto tahap, List<TahapDto> tahapList,
            List<RingkasBukuBesarDto> akun) {
    }

    public record BukuBesarDto(PeriodeDto periode, TahapDto tahap, List<TahapDto> tahapList,
            RingkasBukuBesarDto ringkasan, List<BarisBukuBesarDto> baris) {
    }

    // ------------------------------------------------------------------ dashboard

    public record TrenDto(String periode, String label, BigDecimal pendapatan, BigDecimal beban) {
    }

    public record DashboardDto(PeriodeDto periode, BigDecimal totalPendapatan, BigDecimal totalBeban,
            BigDecimal labaBersih, Integer margin, long jumlahDraft, long jumlahDraftPeriode,
            List<JurnalRingkasDto> jurnalTerbaru, BigDecimal neracaSaldoDebit, BigDecimal neracaSaldoKredit,
            boolean neracaSaldoSeimbang, List<TrenDto> tren, long jumlahAkun, long jumlahAkunAktif) {
    }

    // ------------------------------------------------------------------ periode

    public record PratinjauPenutupanDto(PeriodeDto periode, LocalDate tanggalPenutupan, boolean sudahTertutup,
            long jumlahDraft, boolean bisaDitutup, List<String> penghalang, BigDecimal totalPendapatan,
            BigDecimal totalBeban, BigDecimal labaBersih, BigDecimal prive, boolean neracaSaldoSeimbang,
            List<JurnalDto> jurnalPenutup, LocalDateTime ditutupPada, String ditutupOleh) {
    }

    // ------------------------------------------------------------------ penjualan

    public record PelangganDto(Long id, String kode, String nama, String alamat, String telepon) {

        public static PelangganDto dari(Pelanggan p) {
            return new PelangganDto(p.getId(), p.getKode(), p.getNama(), p.getAlamat(), p.getTelepon());
        }
    }

    public record ProdukDto(Long id, String kode, String nama, String satuan, BigDecimal hargaJual,
            BigDecimal hargaPokok, int stok, JenisProduk jenis, String jenisLabel, String kategori, boolean aktif,
            boolean berstok, BigDecimal laba) {

        public static ProdukDto dari(Produk p) {
            return new ProdukDto(p.getId(), p.getKode(), p.getNama(), p.getSatuan(), p.getHargaJual(),
                    p.getHargaPokok(), p.getStok(), p.getJenis(), p.getJenis().getLabel(), p.getKategori(),
                    p.isAktif(), p.isBerstok(), Uang.kurang(p.getHargaJual(), p.getHargaPokok()));
        }
    }

    /** {@code nilai} selalu positif; {@code selisih} negatif berarti stoknya berkurang. */
    public record KoreksiStokDto(Long id, LocalDate tanggal, int stokLama, int stokBaru, int selisih,
            AlasanKoreksi alasan, String alasanLabel, BigDecimal nilai, String catatan, String dibuatOleh,
            LocalDateTime dibuatPada) {

        public static KoreksiStokDto dari(KoreksiStok k) {
            return new KoreksiStokDto(k.getId(), k.getTanggal(), k.getStokLama(), k.getStokBaru(), k.getSelisih(),
                    k.getAlasan(), k.getAlasan().getLabel(), k.getNilai(), k.getCatatan(), k.getDibuatOleh(),
                    k.getDibuatPada());
        }
    }

    public record ItemFakturDto(Long id, Long produkId, String kodeProduk, String namaProduk, String satuan,
            JenisProduk jenis, int kuantitas, BigDecimal hargaJual, BigDecimal hargaPokok, BigDecimal subtotal) {

        public static ItemFakturDto dari(ItemFaktur i) {
            Produk p = i.getProduk();
            return new ItemFakturDto(i.getId(), p.getId(), p.getKode(), p.getNama(), p.getSatuan(), p.getJenis(),
                    i.getKuantitas(), i.getHargaJual(), i.getHargaPokok(), i.getSubtotal());
        }
    }

    public record RingkasFakturDto(Long id, String nomor, LocalDate tanggal, PelangganDto pelanggan,
            boolean pelangganUmum, CaraBayar caraBayar, String caraBayarLabel, BigDecimal total, BigDecimal laba,
            int jumlahItem, String ringkasanItem, String nomorTujuan, boolean dibatalkan, Long jurnalId,
            String jurnalNoBukti, LocalDateTime dibuatPada) {

        public static RingkasFakturDto dari(FakturPenjualan f) {
            Jurnal jurnal = f.getJurnal();
            String ringkasanItem = f.getItems().stream()
                    .map(i -> i.getKuantitas() > 1 ? i.getProduk().getNama() + " ×" + i.getKuantitas()
                            : i.getProduk().getNama())
                    .collect(java.util.stream.Collectors.joining(", "));
            return new RingkasFakturDto(f.getId(), f.getNomor(), f.getTanggal(), PelangganDto.dari(f.getPelanggan()),
                    PenjualanService.adalahPelangganUmum(f.getPelanggan()), f.getCaraBayar(),
                    f.getCaraBayar().getLabel(), f.getTotal(), f.getLabaKotor(), f.getItems().size(), ringkasanItem,
                    f.getNomorTujuan(), f.isDibatalkan(), jurnal == null ? null : jurnal.getId(),
                    jurnal == null ? null : jurnal.getNoBukti(), f.getDibuatPada());
        }
    }

    /** Daftar faktur; total dan hitungan hanya mencakup faktur yang tidak dibatalkan. */
    public record DaftarFakturDto(LocalDate tanggal, List<RingkasFakturDto> faktur, BigDecimal totalPenjualan,
            BigDecimal totalLaba, long jumlahTunai, long jumlahKredit, long jumlahDibatalkan) {

        public static DaftarFakturDto dari(LocalDate tanggal, List<FakturPenjualan> daftar) {
            List<FakturPenjualan> berlaku = daftar.stream().filter(f -> !f.isDibatalkan()).toList();
            return new DaftarFakturDto(tanggal, daftar.stream().map(RingkasFakturDto::dari).toList(),
                    berlaku.stream().map(FakturPenjualan::getTotal).reduce(Uang.NOL, Uang::tambah),
                    berlaku.stream().map(FakturPenjualan::getLabaKotor).reduce(Uang.NOL, Uang::tambah),
                    berlaku.stream().filter(f -> f.getCaraBayar() == CaraBayar.TUNAI).count(),
                    berlaku.stream().filter(f -> f.getCaraBayar() == CaraBayar.KREDIT).count(),
                    daftar.size() - berlaku.size());
        }
    }

    public record FakturDto(Long id, String nomor, LocalDate tanggal, PelangganDto pelanggan, boolean pelangganUmum,
            CaraBayar caraBayar, String caraBayarLabel, List<ItemFakturDto> items, BigDecimal total,
            BigDecimal totalPokok, BigDecimal labaKotor, String nomorTujuan, String catatan, String dibuatOleh,
            LocalDateTime dibuatPada, boolean dibatalkan, LocalDateTime dibatalkanPada, String dibatalkanOleh,
            String alasanBatal, Long jurnalBatalId, String jurnalBatalNoBukti, JurnalDto jurnal) {

        public static FakturDto dari(FakturPenjualan f, Jurnal jurnalLengkap) {
            Jurnal batal = f.getJurnalBatal();
            return new FakturDto(f.getId(), f.getNomor(), f.getTanggal(), PelangganDto.dari(f.getPelanggan()),
                    PenjualanService.adalahPelangganUmum(f.getPelanggan()), f.getCaraBayar(),
                    f.getCaraBayar().getLabel(), f.getItems().stream().map(ItemFakturDto::dari).toList(),
                    f.getTotal(), f.getTotalPokok(), f.getLabaKotor(), f.getNomorTujuan(), f.getCatatan(),
                    f.getDibuatOleh(), f.getDibuatPada(), f.isDibatalkan(), f.getDibatalkanPada(),
                    f.getDibatalkanOleh(), f.getAlasanBatal(), batal == null ? null : batal.getId(),
                    batal == null ? null : batal.getNoBukti(),
                    jurnalLengkap == null ? null : JurnalDto.dari(jurnalLengkap));
        }
    }

    // -------------------------------------------------------------- deposit

    public record MutasiDepositDto(LocalDate tanggal, Long jurnalId, String noBukti, String keterangan,
            BigDecimal masuk, BigDecimal keluar, BigDecimal saldo) {

        public static MutasiDepositDto dari(PenjualanService.MutasiDeposit m) {
            return new MutasiDepositDto(m.tanggal(), m.jurnalId(), m.noBukti(), m.keterangan(), m.masuk(),
                    m.keluar(), m.saldo());
        }
    }

    public record DepositDto(BigDecimal saldo, List<MutasiDepositDto> riwayat) {
    }

    // --------------------------------------------------------------- kasbon

    public record RingkasKasbonDto(PelangganDto pelanggan, BigDecimal totalKasbon, BigDecimal totalBayar,
            BigDecimal sisa, LocalDate terakhir) {

        public static RingkasKasbonDto dari(KasbonService.Ringkasan r) {
            return new RingkasKasbonDto(PelangganDto.dari(r.pelanggan()), r.totalKasbon(), r.totalBayar(), r.sisa(),
                    r.terakhir());
        }
    }

    public record DaftarKasbonDto(BigDecimal totalSisa, long jumlahBerutang, List<RingkasKasbonDto> pelanggan) {

        public static DaftarKasbonDto dari(List<KasbonService.Ringkasan> daftar) {
            return new DaftarKasbonDto(
                    daftar.stream().map(KasbonService.Ringkasan::sisa).reduce(Uang.NOL, Uang::tambah),
                    daftar.stream().filter(r -> Uang.lebihDariNol(r.sisa())).count(),
                    daftar.stream().map(RingkasKasbonDto::dari).toList());
        }
    }

    public record EntriKasbonDto(String jenis, LocalDate tanggal, LocalDateTime waktu, String keterangan,
            BigDecimal jumlah, Long fakturId, Long jurnalId, Long pembayaranId, String dibuatOleh,
            boolean dibatalkan, String alasanBatal) {

        public static EntriKasbonDto dari(KasbonService.Entri e) {
            return new EntriKasbonDto(e.jenis(), e.tanggal(), e.waktu(), e.keterangan(), e.jumlah(), e.fakturId(),
                    e.jurnalId(), e.pembayaranId(), e.dibuatOleh(), e.dibatalkan(), e.alasanBatal());
        }
    }

    public record RincianKasbonDto(RingkasKasbonDto ringkasan, List<EntriKasbonDto> riwayat) {

        public static RincianKasbonDto dari(KasbonService.Rincian r) {
            return new RincianKasbonDto(RingkasKasbonDto.dari(r.ringkasan()),
                    r.riwayat().stream().map(EntriKasbonDto::dari).toList());
        }
    }

    // ---------------------------------------------------------------- rekap

    public record RekapProdukDto(Long produkId, String kode, String nama, String kategori, String jenis,
            int kuantitas, BigDecimal omzet, BigDecimal laba) {

        public static RekapProdukDto dari(RekapPenjualanService.PerProduk p) {
            return new RekapProdukDto(p.produkId(), p.kode(), p.nama(), p.kategori(), p.jenis(), p.kuantitas(),
                    p.omzet(), p.laba());
        }
    }

    public record HariDto(LocalDate tanggal, BigDecimal omzet, BigDecimal laba, int jumlahTransaksi) {
    }

    public record RekapHarianDto(LocalDate tanggal, boolean hariIni, int jumlahTransaksi, int jumlahDibatalkan,
            BigDecimal omzet, BigDecimal modal, BigDecimal laba, BigDecimal pengeluaran, BigDecimal kerugianStok,
            BigDecimal labaBersih,
            BigDecimal penjualanTunai, BigDecimal kasbonBaru, BigDecimal kasbonDiterima, BigDecimal kasMasuk,
            List<RekapProdukDto> perProduk, BigDecimal saldoDeposit, BigDecimal totalKasbon,
            List<ProdukDto> stokMenipis, List<HariDto> tren) {

        public static RekapHarianDto dari(RekapPenjualanService.Ringkasan s, LocalDate hariIni) {
            RekapPenjualanService.Rekap r = s.rekap();
            return new RekapHarianDto(r.tanggal(), r.tanggal().equals(hariIni), r.jumlahTransaksi(),
                    r.jumlahDibatalkan(), r.omzet(), r.modal(), r.laba(), s.pengeluaran(), s.kerugianStok(), s.labaBersih(),
                    r.penjualanTunai(), r.kasbonBaru(),
                    r.kasbonDiterima(), r.kasMasuk(), r.perProduk().stream().map(RekapProdukDto::dari).toList(),
                    s.saldoDeposit(), s.totalKasbon(), s.stokMenipis().stream().map(ProdukDto::dari).toList(),
                    s.tren().stream().map(h -> new HariDto(h.tanggal(), h.omzet(), h.laba(), h.jumlahTransaksi()))
                            .toList());
        }
    }

    // ----------------------------------------------------------- pengeluaran

    public record KategoriPengeluaranDto(Long akunId, String noReff, String nama, String label) {

        public static KategoriPengeluaranDto dari(PengeluaranService.Kategori k) {
            return new KategoriPengeluaranDto(k.akunId(), k.noReff(), k.nama(), k.label());
        }
    }

    public record EntriPengeluaranDto(Long jurnalId, String noBukti, LocalDate tanggal, Long akunId, String label,
            BigDecimal jumlah, String keterangan, String dibuatOleh, LocalDateTime dibuatPada, boolean dibatalkan) {

        public static EntriPengeluaranDto dari(PengeluaranService.Entri e) {
            return new EntriPengeluaranDto(e.jurnalId(), e.noBukti(), e.tanggal(), e.akunId(), e.label(), e.jumlah(),
                    e.keterangan(), e.dibuatOleh(), e.dibuatPada(), e.dibatalkan());
        }
    }

    public record PerKategoriPengeluaranDto(Long akunId, String label, BigDecimal total) {
    }

    public record DaftarPengeluaranDto(PeriodeDto periode, BigDecimal total,
            List<PerKategoriPengeluaranDto> perKategori, List<EntriPengeluaranDto> entri) {

        public static DaftarPengeluaranDto dari(PeriodeDto periode, PengeluaranService.Ringkasan r) {
            return new DaftarPengeluaranDto(periode, r.total(),
                    r.perKategori().stream().map(k -> new PerKategoriPengeluaranDto(k.akunId(), k.label(), k.total()))
                            .toList(),
                    r.entri().stream().map(EntriPengeluaranDto::dari).toList());
        }
    }

    public record HasilPengeluaranDto(Long jurnalId, String noBukti, String pesan) {
    }
}
