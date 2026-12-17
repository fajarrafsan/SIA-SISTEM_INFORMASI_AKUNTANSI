package com.projekan.akuntansi.services;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.projekan.akuntansi.dto.FakturForm;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.UserRepository;

/**
 * Dua kasir menyimpan pada saat yang sama.
 *
 * <p>
 * Tes ini harus benar-benar menyimpan ke basis data supaya transaksinya saling
 * melihat, jadi datanya tertinggal. Karena itu hanya dijalankan bila
 * {@code DB_URL} menunjuk basis data uji, yaitu yang namanya memuat "tes".
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_URL", matches = ".*/[^/?]*tes[^/?]*(\\?.*)?")
class PencatatanBersamaanTest {

    private static final LocalDate HARI_INI = PenjualanService.hariIni();

    @Autowired
    private UserRepository userRepository;
    @Autowired
    private AccountService accountService;
    @Autowired
    private PenjualanService penjualanService;
    @Autowired
    private KasbonService kasbonService;
    @Autowired
    private PermintaanSekaliService permintaanSekali;

    private User pemilik;
    private Produk perdana;

    @BeforeEach
    void siapkanWarung() {
        User u = new User();
        u.setUsername("uji-" + UUID.randomUUID().toString().substring(0, 18));
        u.setEmail(u.getUsername() + "@contoh.test");
        u.setPassword("{noop}tidak-dipakai");
        u.setRole(Role.MANAJER);
        u.setEmailTerverifikasi(true);
        u.setStatusAkses(com.projekan.akuntansi.models.StatusAkses.AKTIF);
        pemilik = userRepository.save(u);
        accountService.siapkanBaganAkunStandar(pemilik);
        Produk p = new Produk();
        p.setKode("PRD");
        p.setNama("Perdana");
        p.setHargaJual(new BigDecimal("10000"));
        p.setHargaPokok(new BigDecimal("8000"));
        p.setStok(100);
        p.setJenis(JenisProduk.FISIK);
        perdana = penjualanService.tambahProduk(pemilik, p, HARI_INI);
    }

    @RepeatedTest(5)
    void stokTepatSaatMenjualDanMenambahBersamaan() throws Exception {
        List<Callable<Object>> kerja = new ArrayList<>(Collections.nCopies(5, () -> jual(null, CaraBayar.TUNAI)));
        kerja.add(() -> penjualanService.tambahStok(pemilik, perdana.getId(), HARI_INI, 10,
                new BigDecimal("8000"), SumberDana.MODAL, null).getId());

        assertThat(serentak(kerja)).isEqualTo(6);
        assertThat(stok()).isEqualTo(105);
    }

    @RepeatedTest(5)
    void pembatalanGandaMengembalikanStokSekali() throws Exception {
        Long id = jual(null, CaraBayar.TUNAI);

        assertThat(serentak(Collections.nCopies(4,
                () -> penjualanService.batalkanFaktur(pemilik, pemilik, id, null).getId()))).isEqualTo(1);
        assertThat(stok()).isEqualTo(100);
    }

    @RepeatedTest(5)
    void kasbonTidakBisaDibayarMelebihiSisa() throws Exception {
        Pelanggan siti = new Pelanggan();
        siti.setKode("P1");
        siti.setNama("Siti");
        penjualanService.simpanPelanggan(pemilik, siti);
        jual(siti.getId(), CaraBayar.KREDIT);

        assertThat(serentak(Collections.nCopies(4, () -> kasbonService.bayar(pemilik, siti.getId(), HARI_INI,
                new BigDecimal("10000"), null).getId()))).isEqualTo(1);
        assertThat(kasbonService.sisa(pemilik, siti.getId())).isZero();
    }

    @RepeatedTest(5)
    void kirimUlangSerentakTetapSatuTransaksi() throws Exception {
        assertThat(serentak(Collections.nCopies(4, () -> permintaanSekali.jalankan(pemilik, "sama", "FAKTUR",
                "isi", () -> jual(null, CaraBayar.TUNAI))))).isEqualTo(4);
        assertThat(penjualanService.daftarFaktur(pemilik)).hasSize(1);
        assertThat(stok()).isEqualTo(99);
    }

    /** Menjalankan semuanya pada saat yang sama dan menghitung yang diterima. */
    private static int serentak(List<? extends Callable<?>> kerja) throws Exception {
        CyclicBarrier garisMulai = new CyclicBarrier(kerja.size());
        ExecutorService kasir = Executors.newFixedThreadPool(kerja.size());
        try {
            List<Future<Boolean>> hasil = new ArrayList<>();
            for (Callable<?> k : kerja) {
                hasil.add(kasir.submit(() -> {
                    garisMulai.await();
                    try {
                        k.call();
                        return true;
                    } catch (AkuntansiException ditolak) {
                        return false;
                    }
                }));
            }
            int diterima = 0;
            for (Future<Boolean> h : hasil) {
                diterima += h.get() ? 1 : 0;
            }
            return diterima;
        } finally {
            kasir.shutdownNow();
        }
    }

    private int stok() {
        return penjualanService.ambilProduk(pemilik, perdana.getId()).getStok();
    }

    private Long jual(Long pelangganId, CaraBayar cara) {
        FakturForm form = new FakturForm();
        form.setTanggal(HARI_INI);
        form.setPelangganId(pelangganId);
        form.setCaraBayar(cara);
        FakturForm.ItemForm item = new FakturForm.ItemForm();
        item.setProdukId(perdana.getId());
        item.setKuantitas(1);
        form.getItems().clear();
        form.getItems().add(item);
        return penjualanService.simpanFaktur(pemilik, form).getId();
    }
}
