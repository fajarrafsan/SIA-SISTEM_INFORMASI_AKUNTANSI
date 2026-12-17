package com.projekan.akuntansi.services;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.ItemFaktur;
import com.projekan.akuntansi.models.PembayaranPiutang;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.util.Uang;

/**
 * Rekap penjualan harian untuk pemilik warung: omzet, laba, uang yang masuk,
 * produk terlaris, dan tren beberapa hari terakhir.
 *
 * <p>
 * Berbeda dengan laporan keuangan yang dibaca dari jurnal per bulan, rekap ini
 * dihitung langsung dari faktur sehingga bisa dirinci per produk. Faktur yang
 * dibatalkan tidak ikut dihitung.
 */
@Service
public class RekapPenjualanService {

    private final PenjualanService penjualanService;
    private final KasbonService kasbonService;
    private final PengeluaranService pengeluaranService;
    private final KoreksiStokService koreksiStokService;

    public RekapPenjualanService(PenjualanService penjualanService, KasbonService kasbonService,
            PengeluaranService pengeluaranService, KoreksiStokService koreksiStokService) {
        this.penjualanService = penjualanService;
        this.kasbonService = kasbonService;
        this.pengeluaranService = pengeluaranService;
        this.koreksiStokService = koreksiStokService;
    }

    public record PerProduk(Long produkId, String kode, String nama, String kategori, String jenis,
            int kuantitas, BigDecimal omzet, BigDecimal laba) {
    }

    public record Rekap(LocalDate tanggal, int jumlahTransaksi, int jumlahDibatalkan, BigDecimal omzet,
            BigDecimal modal, BigDecimal laba, BigDecimal penjualanTunai, BigDecimal kasbonBaru,
            BigDecimal kasbonDiterima, BigDecimal kasMasuk, List<PerProduk> perProduk) {
    }

    public record Hari(LocalDate tanggal, BigDecimal omzet, BigDecimal laba, int jumlahTransaksi) {
    }

    /**
     * Rekap satu hari ditambah ringkasan posisi saat ini. Laba bersih hari itu
     * adalah laba penjualan dikurangi pengeluaran operasional dan kerugian stok
     * hari itu.
     */
    public record Ringkasan(Rekap rekap, BigDecimal pengeluaran, BigDecimal kerugianStok, BigDecimal labaBersih,
            BigDecimal saldoDeposit, BigDecimal totalKasbon, List<Produk> stokMenipis, List<Hari> tren) {
    }

    @Transactional(readOnly = true)
    public Ringkasan ringkasan(User user, LocalDate tanggal, int hariTren) {
        LocalDate dari = tanggal.minusDays(Math.max(hariTren, 1) - 1L);
        List<FakturPenjualan> faktur = penjualanService.daftarFaktur(user, dari, tanggal);
        List<PembayaranPiutang> bayar = kasbonService.pembayaranRentang(user, tanggal, tanggal);

        Rekap rekap = hitung(tanggal, faktur.stream().filter(f -> tanggal.equals(f.getTanggal())).toList(), bayar);
        List<Hari> tren = tren(dari, tanggal, faktur);

        List<Produk> menipis = penjualanService.daftarProduk(user).stream()
                .filter(p -> p.isAktif() && p.isBerstok() && p.getStok() <= PenjualanService.BATAS_STOK_MENIPIS)
                .sorted(Comparator.comparingInt(Produk::getStok).thenComparing(Produk::getNama))
                .toList();

        BigDecimal pengeluaran = pengeluaranService.total(user, tanggal, tanggal);
        BigDecimal kerugianStok = koreksiStokService.kerugian(user, tanggal, tanggal);
        return new Ringkasan(rekap, pengeluaran, kerugianStok,
                Uang.kurang(Uang.kurang(rekap.laba(), pengeluaran), kerugianStok),
                penjualanService.saldoDeposit(user), kasbonService.totalSisa(user), menipis, tren);
    }

    /** Murni perhitungan dari faktur dan pembayaran satu hari, tanpa basis data. */
    public static Rekap hitung(LocalDate tanggal, List<FakturPenjualan> faktur, List<PembayaranPiutang> bayar) {
        int jumlah = 0;
        int batal = 0;
        BigDecimal omzet = Uang.NOL;
        BigDecimal modal = Uang.NOL;
        BigDecimal tunai = Uang.NOL;
        BigDecimal kasbon = Uang.NOL;
        Map<Long, PerProduk> perProduk = new LinkedHashMap<>();

        for (FakturPenjualan f : faktur) {
            if (f.isDibatalkan()) {
                batal++;
                continue;
            }
            jumlah++;
            omzet = Uang.tambah(omzet, f.getTotal());
            modal = Uang.tambah(modal, f.getTotalPokok());
            if (f.getCaraBayar() == CaraBayar.TUNAI) {
                tunai = Uang.tambah(tunai, f.getTotal());
            } else {
                kasbon = Uang.tambah(kasbon, f.getTotal());
            }
            for (ItemFaktur item : f.getItems()) {
                Produk p = item.getProduk();
                BigDecimal laba = Uang.kurang(item.getSubtotal(), item.getSubtotalPokok());
                perProduk.merge(p.getId(),
                        new PerProduk(p.getId(), p.getKode(), p.getNama(), p.getKategori(), p.getJenis().name(),
                                item.getKuantitas(), item.getSubtotal(), laba),
                        (a, b) -> new PerProduk(a.produkId(), a.kode(), a.nama(), a.kategori(), a.jenis(),
                                a.kuantitas() + b.kuantitas(), Uang.tambah(a.omzet(), b.omzet()),
                                Uang.tambah(a.laba(), b.laba())));
            }
        }

        BigDecimal diterima = bayar.stream()
                .filter(p -> !p.isDibatalkan() && tanggal.equals(p.getTanggal()))
                .map(PembayaranPiutang::getJumlah)
                .reduce(Uang.NOL, Uang::tambah);

        List<PerProduk> urut = new ArrayList<>(perProduk.values());
        urut.sort(Comparator.comparing(PerProduk::omzet).reversed().thenComparing(PerProduk::nama));

        return new Rekap(tanggal, jumlah, batal, omzet, modal, Uang.kurang(omzet, modal), tunai, kasbon,
                diterima, Uang.tambah(tunai, diterima), urut);
    }

    /** Omzet dan laba per hari dari {@code dari} sampai {@code sampai}, termasuk hari tanpa penjualan. */
    public static List<Hari> tren(LocalDate dari, LocalDate sampai, List<FakturPenjualan> faktur) {
        List<Hari> hasil = new ArrayList<>();
        for (LocalDate d = dari; !d.isAfter(sampai); d = d.plusDays(1)) {
            LocalDate hari = d;
            List<FakturPenjualan> hariIni = faktur.stream()
                    .filter(f -> !f.isDibatalkan() && hari.equals(f.getTanggal()))
                    .toList();
            BigDecimal omzet = hariIni.stream().map(FakturPenjualan::getTotal).reduce(Uang.NOL, Uang::tambah);
            BigDecimal modal = hariIni.stream().map(FakturPenjualan::getTotalPokok).reduce(Uang.NOL, Uang::tambah);
            hasil.add(new Hari(hari, omzet, Uang.kurang(omzet, modal), hariIni.size()));
        }
        return hasil;
    }
}
