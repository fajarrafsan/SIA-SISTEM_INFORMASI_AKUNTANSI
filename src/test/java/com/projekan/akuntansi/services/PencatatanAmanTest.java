package com.projekan.akuntansi.services;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.dto.FakturForm;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.PembayaranPiutang;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.JurnalRepository;
import com.projekan.akuntansi.repository.UserRepository;

/**
 * Pencatatan yang tidak boleh dobel, tidak boleh dibalik dua kali, dan tidak
 * boleh macet. Setiap tes memakai pengguna baru dan seluruhnya dibatalkan di
 * akhir, sehingga tidak ada data yang tertinggal di basis data.
 */
@SpringBootTest
@Transactional
class PencatatanAmanTest {

    private static final LocalDate HARI_INI = PenjualanService.hariIni();

    @Autowired
    private UserRepository userRepository;
    @Autowired
    private JurnalRepository jurnalRepository;
    @Autowired
    private AccountService accountService;
    @Autowired
    private PenjualanService penjualanService;
    @Autowired
    private KasbonService kasbonService;
    @Autowired
    private JurnalService jurnalService;
    @Autowired
    private PermintaanSekaliService permintaanSekali;
    @Autowired
    private BukuBesarService bukuBesarService;

    private User pemilik;
    private Produk pulsa;
    private Produk perdana;
    private Pelanggan pelanggan;

    @BeforeEach
    void siapkanWarung() {
        pemilik = pengguna(Role.MANAJER);
        accountService.siapkanBaganAkunStandar(pemilik);
        pulsa = penjualanService.tambahProduk(pemilik, produk("PLS", "Pulsa 5rb", 7000, 5500, 0,
                JenisProduk.ELEKTRIK), HARI_INI);
        perdana = penjualanService.tambahProduk(pemilik, produk("PRD", "Kartu 50% off", 10000, 8000, 20,
                JenisProduk.FISIK), HARI_INI);
        penjualanService.isiDeposit(pemilik, HARI_INI, new BigDecimal("500000"), SumberDana.MODAL, null);
        pelanggan = new Pelanggan();
        pelanggan.setKode("P1");
        pelanggan.setNama("Siti");
        penjualanService.simpanPelanggan(pemilik, pelanggan);
    }

    @Test
    void kirimUlangDenganKunciSamaTidakMenambahTransaksi() {
        FakturForm form = form(null, CaraBayar.TUNAI, perdana, 2);
        Supplier<Long> simpan = () -> penjualanService.simpanFaktur(pemilik, form).getId();

        Long pertama = permintaanSekali.jalankan(pemilik, "kunci-1", "FAKTUR", "isi", simpan);
        Long ulang = permintaanSekali.jalankan(pemilik, "kunci-1", "FAKTUR", "isi", simpan);
        Long baru = permintaanSekali.jalankan(pemilik, "kunci-2", "FAKTUR", "isi", simpan);

        assertThat(ulang).isEqualTo(pertama);
        assertThat(baru).isNotEqualTo(pertama);
        assertThat(penjualanService.daftarFaktur(pemilik)).hasSize(2);
        assertThat(penjualanService.ambilProduk(pemilik, perdana.getId()).getStok()).isEqualTo(16);
    }

    @Test
    void kunciSamaDenganIsiLainDitolak() {
        permintaanSekali.jalankan(pemilik, "kunci", "FAKTUR", "isi", () -> 1L);

        assertThatThrownBy(() -> permintaanSekali.jalankan(pemilik, "kunci", "FAKTUR", "isi lain", () -> 2L))
                .isInstanceOf(AkuntansiException.class)
                .hasMessageContaining("sudah tersimpan");
    }

    @Test
    void kunciMilikPembukuanLainTidakBertabrakan() {
        User lain = pengguna(Role.MANAJER);
        permintaanSekali.jalankan(pemilik, "kunci", "FAKTUR", "isi", () -> 1L);

        assertThat(permintaanSekali.jalankan(lain, "kunci", "FAKTUR", "isi", () -> 2L)).isEqualTo(2L);
    }

    @Test
    void jurnalHanyaBisaDibalikSekali() {
        Jurnal isi = penjualanService.isiDeposit(pemilik, HARI_INI, new BigDecimal("10000"), SumberDana.KAS, null);
        Jurnal pembalik = jurnalService.balikManual(pemilik, isi.getId(), HARI_INI, "salah");

        assertThatThrownBy(() -> jurnalService.balikManual(pemilik, isi.getId(), HARI_INI, "lagi"))
                .hasMessageContaining(pembalik.getNoBukti());
        assertThatThrownBy(() -> jurnalService.balikManual(pemilik, pembalik.getId(), HARI_INI, "lagi"))
                .hasMessageContaining("tidak bisa dibalik lagi");
        assertThat(penjualanService.saldoDeposit(pemilik)).isEqualByComparingTo("500000");
    }

    @Test
    void jurnalPenjualanDanKasbonDibatalkanDariCatatannya() {
        FakturPenjualan faktur = jual(pelanggan, CaraBayar.KREDIT, pulsa, 1);
        PembayaranPiutang bayar = kasbonService.bayar(pemilik, pelanggan.getId(), HARI_INI,
                new BigDecimal("7000"), null);

        assertThatThrownBy(() -> jurnalService.balikManual(pemilik, faktur.getJurnal().getId(), HARI_INI, null))
                .hasMessageContaining(faktur.getNomor());
        assertThatThrownBy(() -> jurnalService.balikManual(pemilik, bayar.getJurnal().getId(), HARI_INI, null))
                .hasMessageContaining("pembayaran kasbon Siti");
        assertThat(jurnalService.sumber(pemilik, faktur.getJurnal().getId()))
                .contains(new JurnalService.Sumber(JurnalService.Sumber.FAKTUR, faktur.getId(), faktur.getNomor()));
    }

    /** Data lama: jurnal penjualannya sudah dibalik dari halaman jurnal sebelum aturan ini ada. */
    @Test
    void pembatalanMemakaiPembalikYangSudahAda() {
        FakturPenjualan faktur = jual(null, CaraBayar.TUNAI, pulsa, 1);
        Jurnal lama = jurnalService.buatPembalik(pemilik, faktur.getJurnal().getId(), HARI_INI, "manual");

        FakturPenjualan batal = penjualanService.batalkanFaktur(pemilik, pemilik, faktur.getId(), null);

        assertThat(batal.getJurnalBatal().getId()).isEqualTo(lama.getId());
        assertThat(penjualanService.saldoDeposit(pemilik)).isEqualByComparingTo("500000");
    }

    @Test
    void batalBayarKasbonMengembalikanSisaDanPiutang() {
        jual(pelanggan, CaraBayar.KREDIT, pulsa, 10);
        kasbonService.bayar(pemilik, pelanggan.getId(), HARI_INI, new BigDecimal("20000"), null);
        PembayaranPiutang salah = kasbonService.bayar(pemilik, pelanggan.getId(), HARI_INI,
                new BigDecimal("50000"), null);
        assertThat(kasbonService.sisa(pemilik, pelanggan.getId())).isZero();

        kasbonService.batalkanBayar(pemilik, pemilik, pelanggan.getId(), salah.getId(), "salah ketik");

        assertThat(kasbonService.sisa(pemilik, pelanggan.getId())).isEqualByComparingTo("50000");
        assertThat(kasbonService.daftar(pemilik)).singleElement()
                .satisfies(r -> assertThat(r.sisa()).isEqualByComparingTo("50000"));
        assertThat(kasbonService.rincian(pemilik, pelanggan.getId()).riwayat())
                .filteredOn(KasbonService.Entri::dibatalkan).singleElement()
                .satisfies(e -> assertThat(e.pembayaranId()).isEqualTo(salah.getId()));
        assertThat(saldoAkhir("Piutang Usaha")).isEqualByComparingTo("50000");
        assertThatThrownBy(() -> kasbonService.batalkanBayar(pemilik, pemilik, pelanggan.getId(), salah.getId(), null))
                .hasMessageContaining("sudah dibatalkan");
    }

    @Test
    void stafHanyaMembatalkanPembayaranSendiri() {
        jual(pelanggan, CaraBayar.KREDIT, pulsa, 1);
        PembayaranPiutang bayar = kasbonService.bayar(pemilik, pelanggan.getId(), HARI_INI,
                new BigDecimal("7000"), null);
        bayar.setDibuatOleh("kasir-lain");
        User staf = pengguna(Role.STAF);

        assertThatThrownBy(() -> kasbonService.batalkanBayar(pemilik, staf, pelanggan.getId(), bayar.getId(), null))
                .hasMessageContaining("Minta manajer");

        bayar.setDibuatOleh(staf.getUsername());
        kasbonService.batalkanBayar(pemilik, staf, pelanggan.getId(), bayar.getId(), null);
        assertThat(kasbonService.sisa(pemilik, pelanggan.getId())).isEqualByComparingTo("7000");
    }

    @Test
    void nomorBerlanjutSetelahSembilanRibuan() {
        FakturPenjualan faktur = jual(null, CaraBayar.TUNAI, pulsa, 1);
        String awalanFaktur = faktur.getNomor().substring(0, faktur.getNomor().lastIndexOf('-') + 1);
        String noBukti = faktur.getJurnal().getNoBukti();
        String awalanJurnal = noBukti.substring(0, noBukti.lastIndexOf('-') + 1);
        faktur.setNomor(awalanFaktur + "9999");
        faktur.getJurnal().setNoBukti(awalanJurnal + "9999");
        jurnalRepository.flush();

        for (int urutan = 10000; urutan <= 10002; urutan++) {
            FakturPenjualan berikut = jual(null, CaraBayar.TUNAI, pulsa, 1);
            assertThat(berikut.getNomor()).isEqualTo(awalanFaktur + urutan);
            assertThat(berikut.getJurnal().getNoBukti()).isEqualTo(awalanJurnal + urutan);
        }
    }

    @Test
    void pencarianMenemukanNomorTujuanPelangganDanProduk() {
        FakturPenjualan kredit = jual(pelanggan, CaraBayar.KREDIT, pulsa, 1);
        FakturForm form = form(null, CaraBayar.TUNAI, perdana, 1);
        form.setNomorTujuan("0812-3456-7890");
        FakturPenjualan tunai = penjualanService.simpanFaktur(pemilik, form);

        assertThat(cari("siti")).containsExactly(kredit.getId());
        assertThat(cari("081234567890")).containsExactly(tunai.getId());
        assertThat(cari("0812-3456")).containsExactly(tunai.getId());
        assertThat(cari(kredit.getNomor())).containsExactly(kredit.getId());
        assertThat(cari("50% OFF")).containsExactly(tunai.getId());
        // Tanda % dan _ dicari apa adanya, bukan sebagai pola yang cocok dengan semuanya.
        assertThat(cari("p%a")).isEmpty();
        assertThat(cari("_")).isEmpty();
        for (String kata : List.of("12", "812 345", "08", "fj-", "kartu", "0%", "!", "tidak ada")) {
            assertThat(cari(kata)).as("kata %s", kata)
                    .containsExactlyElementsOf(penjualanService.daftarFaktur(pemilik).stream()
                            .filter(f -> PenjualanService.cocok(f, kata)).map(FakturPenjualan::getId).toList());
        }
    }

    @Test
    void riwayatDepositBerakhirDiSaldoSekarang() {
        jual(null, CaraBayar.TUNAI, pulsa, 2);
        jual(null, CaraBayar.TUNAI, pulsa, 1);

        List<PenjualanService.MutasiDeposit> semua = penjualanService.riwayatDeposit(pemilik, 50);
        assertThat(semua).extracting(m -> m.saldo().intValue()).containsExactly(483500, 489000, 500000);
        assertThat(penjualanService.riwayatDeposit(pemilik, 1)).containsExactly(semua.get(0));
        assertThat(penjualanService.saldoDeposit(pemilik)).isEqualByComparingTo("483500");
    }

    @Test
    void ringkasanBukuBesarSamaDenganBukuBesarTiapAkun() {
        jual(pelanggan, CaraBayar.KREDIT, perdana, 3);
        jual(null, CaraBayar.TUNAI, pulsa, 1);
        var tahap = com.projekan.akuntansi.models.TahapNeracaSaldo.SETELAH_PENYESUAIAN;

        var ringkasan = bukuBesarService.ringkasanBukuBesar(pemilik, HARI_INI.getYear(), HARI_INI.getMonthValue(),
                tahap);

        assertThat(ringkasan).hasSizeGreaterThan(4).allSatisfy(r -> {
            var satu = bukuBesarService.bukuBesar(pemilik, r.getAccount().getId(), HARI_INI.getYear(),
                    HARI_INI.getMonthValue(), tahap);
            assertThat(r.getSaldoAkhir()).usingRecursiveComparison().ignoringFields("account")
                    .isEqualTo(satu.getSaldoAkhir());
            assertThat(r.getMutasiPeriode()).usingRecursiveComparison().ignoringFields("account")
                    .isEqualTo(satu.getMutasiPeriode());
        });
    }

    private List<Long> cari(String kata) {
        return penjualanService.cariFaktur(pemilik, kata, 50).stream().map(FakturPenjualan::getId).toList();
    }

    private BigDecimal saldoAkhir(String namaAkun) {
        Long id = accountService.semuaAkun(pemilik).stream().filter(a -> a.getNamaReff().equals(namaAkun))
                .findFirst().orElseThrow().getId();
        return jurnalRepository.findAll().stream()
                .filter(j -> j.getUser().getId().equals(pemilik.getId()))
                .flatMap(j -> j.getBaris().stream())
                .filter(b -> b.getAccount().getId().equals(id))
                .map(b -> b.isDebit() ? b.getNominal() : b.getNominal().negate())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private FakturPenjualan jual(Pelanggan p, CaraBayar cara, Produk produk, int kuantitas) {
        return penjualanService.simpanFaktur(pemilik, form(p, cara, produk, kuantitas));
    }

    private static FakturForm form(Pelanggan p, CaraBayar cara, Produk produk, int kuantitas) {
        FakturForm form = new FakturForm();
        form.setTanggal(HARI_INI);
        form.setPelangganId(p == null ? null : p.getId());
        form.setCaraBayar(cara);
        FakturForm.ItemForm item = new FakturForm.ItemForm();
        item.setProdukId(produk.getId());
        item.setKuantitas(kuantitas);
        form.getItems().clear();
        form.getItems().add(item);
        return form;
    }

    private User pengguna(Role role) {
        User u = new User();
        u.setUsername("uji-" + UUID.randomUUID().toString().substring(0, 18));
        u.setEmail(u.getUsername() + "@contoh.test");
        u.setPassword("{noop}tidak-dipakai");
        u.setRole(role);
        u.setEmailTerverifikasi(true);
        u.setStatusAkses(com.projekan.akuntansi.models.StatusAkses.AKTIF);
        return userRepository.save(u);
    }

    private static Produk produk(String kode, String nama, int jual, int modal, int stok, JenisProduk jenis) {
        Produk p = new Produk();
        p.setKode(kode);
        p.setNama(nama);
        p.setHargaJual(BigDecimal.valueOf(jual));
        p.setHargaPokok(BigDecimal.valueOf(modal));
        p.setStok(stok);
        p.setJenis(jenis);
        return p;
    }
}
