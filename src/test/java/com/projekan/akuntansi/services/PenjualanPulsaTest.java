package com.projekan.akuntansi.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.ItemFaktur;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.PembayaranPiutang;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;

/**
 * Perhitungan murni untuk penjualan warung pulsa: harga modal rata-rata,
 * sisa kasbon per pelanggan, dan rekap harian. Tidak menyentuh basis data.
 */
class PenjualanPulsaTest {

    private static final LocalDate HARI = LocalDate.of(2026, 12, 12);

    @Test
    @DisplayName("Harga modal dirata-rata tertimbang saat stok bertambah")
    void hargaModalRataRata() {
        // 10 unit @2.000 + 30 unit @3.000 = 110.000 / 40 = 2.750
        assertEquals(new BigDecimal("2750.00"),
                PenjualanService.hargaPokokRataRata(10, new BigDecimal("2000"), 30, new BigDecimal("3000")));
    }

    @Test
    @DisplayName("Harga modal rata-rata dibulatkan ke rupiah penuh")
    void hargaModalDibulatkan() {
        // 12 unit @20.000 + 10 unit @21.000 = 450.000 / 22 = 20.454,5454… menjadi 20.455
        assertEquals(new BigDecimal("20455.00"),
                PenjualanService.hargaPokokRataRata(12, new BigDecimal("20000"), 10, new BigDecimal("21000")));
    }

    @Test
    @DisplayName("Stok kosong memakai harga modal baru apa adanya")
    void hargaModalStokKosong() {
        assertEquals(new BigDecimal("3000.00"),
                PenjualanService.hargaPokokRataRata(0, new BigDecimal("2000"), 5, new BigDecimal("3000")));
    }

    @Test
    @DisplayName("Sisa kasbon = faktur kredit berlaku dikurangi pembayaran")
    void sisaKasbon() {
        Pelanggan budi = pelanggan(1L, "Budi");
        Pelanggan sari = pelanggan(2L, "Sari");
        FakturPenjualan k1 = faktur(budi, CaraBayar.KREDIT, false, item(pulsa(), 1, "12000", "10200"));
        FakturPenjualan k2 = faktur(budi, CaraBayar.KREDIT, false, item(pulsa(), 2, "12000", "10200"));
        FakturPenjualan batal = faktur(budi, CaraBayar.KREDIT, true, item(pulsa(), 5, "12000", "10200"));
        FakturPenjualan k3 = faktur(sari, CaraBayar.KREDIT, false, item(pulsa(), 1, "12000", "10200"));

        List<KasbonService.Ringkasan> hasil = KasbonService.ringkas(List.of(k1, k2, batal, k3),
                List.of(bayar(budi, "10000"), bayar(sari, "12000")));

        KasbonService.Ringkasan rBudi = hasil.stream().filter(r -> r.pelanggan() == budi).findFirst().orElseThrow();
        assertEquals(new BigDecimal("36000.00"), rBudi.totalKasbon(), "faktur batal tidak dihitung");
        assertEquals(new BigDecimal("26000.00"), rBudi.sisa());

        KasbonService.Ringkasan rSari = hasil.stream().filter(r -> r.pelanggan() == sari).findFirst().orElseThrow();
        assertEquals(new BigDecimal("0.00"), rSari.sisa());
        assertEquals(budi, hasil.get(0).pelanggan(), "yang masih berutang paling atas");
    }

    @Test
    @DisplayName("Rekap harian menjumlah omzet, laba, tunai, kasbon, dan melewati faktur batal")
    void rekapHarian() {
        Produk pulsa = pulsa();
        Produk perdana = perdana();
        Pelanggan umum = pelanggan(9L, "Pelanggan Umum");
        Pelanggan budi = pelanggan(1L, "Budi");

        FakturPenjualan tunai = faktur(umum, CaraBayar.TUNAI, false, item(pulsa, 2, "12000", "10200"),
                item(perdana, 1, "25000", "20000"));
        FakturPenjualan kasbon = faktur(budi, CaraBayar.KREDIT, false, item(pulsa, 1, "12000", "10200"));
        FakturPenjualan batal = faktur(umum, CaraBayar.TUNAI, true, item(pulsa, 3, "12000", "10200"));

        RekapPenjualanService.Rekap r = RekapPenjualanService.hitung(HARI, List.of(tunai, kasbon, batal),
                List.of(bayar(budi, "5000")));

        assertEquals(2, r.jumlahTransaksi());
        assertEquals(1, r.jumlahDibatalkan());
        assertEquals(new BigDecimal("61000.00"), r.omzet());
        assertEquals(new BigDecimal("50600.00"), r.modal());
        assertEquals(new BigDecimal("10400.00"), r.laba());
        assertEquals(new BigDecimal("49000.00"), r.penjualanTunai());
        assertEquals(new BigDecimal("12000.00"), r.kasbonBaru());
        assertEquals(new BigDecimal("54000.00"), r.kasMasuk(), "tunai ditambah kasbon yang dibayar");

        assertEquals("Pulsa 10rb", r.perProduk().get(0).nama(), "terlaris di atas");
        assertEquals(3, r.perProduk().get(0).kuantitas());
    }

    @Test
    @DisplayName("Tren harian tetap memuat hari tanpa penjualan")
    void trenHarian() {
        FakturPenjualan f = faktur(pelanggan(9L, "Umum"), CaraBayar.TUNAI, false, item(pulsa(), 1, "12000", "10200"));
        List<RekapPenjualanService.Hari> tren = RekapPenjualanService.tren(HARI.minusDays(2), HARI, List.of(f));
        assertEquals(3, tren.size());
        assertEquals(new BigDecimal("0.00"), tren.get(0).omzet());
        assertEquals(new BigDecimal("12000.00"), tren.get(2).omzet());
        assertEquals(new BigDecimal("1800.00"), tren.get(2).laba());
    }

    @Test
    @DisplayName("Hanya barang fisik yang dihitung stoknya")
    void jenisProduk() {
        assertTrue(perdana().isBerstok());
        assertFalse(pulsa().isBerstok());
        assertTrue(pulsa().isElektrik());
    }

    @Test
    @DisplayName("Nama akun beban disingkat untuk kategori pengeluaran")
    void labelPengeluaran() {
        assertEquals("Listrik", PengeluaranService.label("Beban Listrik"));
        assertEquals("Lain-lain", PengeluaranService.label("Beban Lain-lain"));
        assertEquals("Uang Jaga", PengeluaranService.label("Uang Jaga"));
    }

    @Test
    @DisplayName("Total pengeluaran bersih: yang dibatalkan dengan jurnal pembalik tidak dihitung")
    void totalPengeluaranBersih() {
        Account listrik = akunBeban(10L, "523", "Beban Listrik");
        Account sewa = akunBeban(11L, "522", "Beban Sewa");
        Jurnal bayarListrik = jurnal(100L, null);
        Jurnal bayarSewa = jurnal(101L, null);
        Jurnal pembalikSewa = jurnal(102L, bayarSewa);

        PengeluaranService.Ringkasan r = PengeluaranService.rangkum(List.of(
                baris(bayarListrik, listrik, JenisSaldo.DEBIT, "150000"),
                baris(bayarSewa, sewa, JenisSaldo.DEBIT, "500000"),
                baris(pembalikSewa, sewa, JenisSaldo.KREDIT, "500000")),
                java.util.Set.of(101L));

        assertEquals(new BigDecimal("150000.00"), r.total());
        assertEquals(2, r.entri().size(), "pembaliknya sendiri tidak tampil sebagai entri");
        assertTrue(r.entri().stream().anyMatch(e -> e.jurnalId() == 101L && e.dibatalkan()));
        assertEquals(1, r.perKategori().size(), "kategori yang totalnya nol disembunyikan");
        assertEquals("Listrik", r.perKategori().get(0).label());
    }

    @Test
    @DisplayName("Pencarian nomor HP mengabaikan spasi dan tanda hubung")
    void cariNomorTujuan() {
        FakturPenjualan f = faktur(pelanggan(9L, "Umum"), CaraBayar.TUNAI, false, item(pulsa(), 1, "12000", "10200"));
        f.setNomor("FJ-2026-12-0001");
        f.setNomorTujuan("0812-3456-7890");
        assertTrue(PenjualanService.cocok(f, "081234567890"));
        assertTrue(PenjualanService.cocok(f, "pulsa"));
        assertFalse(PenjualanService.cocok(f, "0899"));
    }

    // ---------------------------------------------------------------- bantuan

    private static Account akunBeban(Long id, String noReff, String nama) {
        Account a = new Account();
        a.setId(id);
        a.setNoReff(noReff);
        a.setNamaReff(nama);
        a.setTipeAkun(TipeAkun.BEBAN);
        a.setSaldoNormal(SaldoNormal.DEBIT);
        a.setAktif(true);
        return a;
    }

    private static Jurnal jurnal(Long id, Jurnal asal) {
        Jurnal j = new Jurnal();
        j.setId(id);
        j.setTanggal(HARI);
        j.setJurnalAsal(asal);
        return j;
    }

    private static JurnalUmum baris(Jurnal jurnal, Account akun, JenisSaldo sisi, String nominal) {
        JurnalUmum b = new JurnalUmum();
        b.setJurnal(jurnal);
        b.setAccount(akun);
        b.setJenisSaldo(sisi);
        b.setNominal(new BigDecimal(nominal));
        return b;
    }

    private static Pelanggan pelanggan(Long id, String nama) {
        Pelanggan p = new Pelanggan();
        p.setId(id);
        p.setKode("P" + id);
        p.setNama(nama);
        return p;
    }

    private static Produk pulsa() {
        Produk p = new Produk();
        p.setId(1L);
        p.setKode("TSEL10");
        p.setNama("Pulsa 10rb");
        p.setJenis(JenisProduk.ELEKTRIK);
        return p;
    }

    private static Produk perdana() {
        Produk p = new Produk();
        p.setId(2L);
        p.setKode("PRD-XL");
        p.setNama("Perdana XL");
        p.setJenis(JenisProduk.FISIK);
        return p;
    }

    private static ItemFaktur item(Produk produk, int qty, String jual, String pokok) {
        ItemFaktur i = new ItemFaktur();
        i.setProduk(produk);
        i.setKuantitas(qty);
        i.setHargaJual(new BigDecimal(jual));
        i.setHargaPokok(new BigDecimal(pokok));
        return i;
    }

    private static FakturPenjualan faktur(Pelanggan pelanggan, CaraBayar cara, boolean dibatalkan,
            ItemFaktur... items) {
        FakturPenjualan f = new FakturPenjualan();
        f.setTanggal(HARI);
        f.setPelanggan(pelanggan);
        f.setCaraBayar(cara);
        f.setDibatalkan(dibatalkan);
        for (ItemFaktur i : items) {
            f.tambahItem(i);
        }
        return f;
    }

    private static PembayaranPiutang bayar(Pelanggan pelanggan, String jumlah) {
        PembayaranPiutang p = new PembayaranPiutang();
        p.setPelanggan(pelanggan);
        p.setTanggal(HARI);
        p.setJumlah(new BigDecimal(jumlah));
        return p;
    }
}
