package com.projekan.akuntansi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.AlasanKoreksi;
import com.projekan.akuntansi.models.JenisProduk;
import com.projekan.akuntansi.models.KoreksiStok;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.SumberDana;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.AccountRepository;
import com.projekan.akuntansi.repository.JurnalRepository;
import com.projekan.akuntansi.repository.UserRepository;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.EmailService;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.JwtService;
import com.projekan.akuntansi.services.KoreksiStokService;
import com.projekan.akuntansi.services.PengeluaranService;
import com.projekan.akuntansi.services.PenjualanService;
import com.projekan.akuntansi.services.RekapPenjualanService;

/** Koreksi stok dan perubahan data pelanggan, dari jurnal sampai hak aksesnya. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class KoreksiStokTest {

    private static final LocalDate HARI_INI = PenjualanService.hariIni();

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper json;
    @Autowired
    private JwtService jwtService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private AccountRepository accountRepository;
    @Autowired
    private JurnalRepository jurnalRepository;
    @Autowired
    private AccountService accountService;
    @Autowired
    private PenjualanService penjualanService;
    @Autowired
    private KoreksiStokService koreksiStokService;
    @Autowired
    private JurnalService jurnalService;
    @Autowired
    private PengeluaranService pengeluaranService;
    @Autowired
    private RekapPenjualanService rekapService;
    @MockBean
    private EmailService emailService;

    private User pemilik;
    private Produk kartu;

    @BeforeEach
    void siapkanWarung() {
        // Layanan menganggap manajer pertama sebagai pemilik pembukuan.
        pemilik = userRepository.findFirstByRoleOrderByIdAsc(Role.MANAJER)
                .orElseGet(() -> pengguna(Role.MANAJER));
        if (accountService.semuaAkun(pemilik).isEmpty()) {
            accountService.siapkanBaganAkunStandar(pemilik);
        }
        kartu = penjualanService.tambahProduk(pemilik, produk("Kartu perdana", 8000, 20, JenisProduk.FISIK), HARI_INI);
    }

    @Test
    void barangRusakMengurangiPersediaanDanLabaHariItu() {
        BigDecimal persediaan = saldo("Persediaan Barang Dagang");
        var sebelum = rekapService.ringkasan(pemilik, HARI_INI, 7);

        KoreksiStok k = koreksi(20, 17, AlasanKoreksi.RUSAK, null);

        assertThat(stok()).isEqualTo(17);
        assertThat(k.getNilai()).isEqualByComparingTo("24000");
        assertThat(k.getJurnal().getBaris()).hasSize(2);
        assertThat(saldo("Beban Kerugian Stok")).isEqualByComparingTo("24000");
        assertThat(saldo("Persediaan Barang Dagang")).isEqualByComparingTo(persediaan.subtract(new BigDecimal("24000")));
        var sesudah = rekapService.ringkasan(pemilik, HARI_INI, 7);
        assertThat(sesudah.kerugianStok().subtract(sebelum.kerugianStok())).isEqualByComparingTo("24000");
        assertThat(sesudah.labaBersih().subtract(sebelum.labaBersih())).isEqualByComparingTo("-24000");
        // Tidak ada uang keluar, jadi bukan pengeluaran dan bukan kategorinya.
        assertThat(sesudah.pengeluaran()).isEqualByComparingTo(sebelum.pengeluaran());
        assertThat(pengeluaranService.kategori(pemilik)).noneMatch(x -> x.nama().equals("Beban Kerugian Stok"));
    }

    @Test
    void hitungUlangYangLebihBanyakMembalikKerugian() {
        koreksi(20, 15, AlasanKoreksi.HILANG, null);
        koreksi(15, 18, AlasanKoreksi.SALAH_HITUNG, null);

        assertThat(stok()).isEqualTo(18);
        assertThat(saldo("Beban Kerugian Stok")).isEqualByComparingTo("16000");
        assertThat(koreksiStokService.riwayat(pemilik, kartu.getId(), 20))
                .extracting(KoreksiStok::getSelisih).containsExactly(3, -5);
    }

    @Test
    void salahCatatMengembalikanUangDanBukanKerugian() {
        BigDecimal kas = saldo("Kas");
        BigDecimal rugi = rekapService.ringkasan(pemilik, HARI_INI, 7).kerugianStok();
        penjualanService.tambahStok(pemilik, kartu.getId(), HARI_INI, 50, new BigDecimal("8000"), SumberDana.KAS, null);
        assertThat(saldo("Kas")).isEqualByComparingTo(kas.subtract(new BigDecimal("400000")));

        koreksi(70, 25, AlasanKoreksi.SALAH_CATAT, SumberDana.KAS);

        assertThat(stok()).isEqualTo(25);
        assertThat(saldo("Kas")).isEqualByComparingTo(kas.subtract(new BigDecimal("40000")));
        assertThat(rekapService.ringkasan(pemilik, HARI_INI, 7).kerugianStok()).isEqualByComparingTo(rugi);
    }

    @Test
    void koreksiYangTidakMasukAkalDitolak() {
        assertThatThrownBy(() -> koreksi(19, 10, AlasanKoreksi.RUSAK, null)).hasMessageContaining("berubah menjadi 20");
        assertThatThrownBy(() -> koreksi(20, 20, AlasanKoreksi.SALAH_HITUNG, null)).hasMessageContaining("sudah sama");
        assertThatThrownBy(() -> koreksi(20, -1, AlasanKoreksi.HILANG, null)).hasMessageContaining("negatif");
        assertThatThrownBy(() -> koreksi(20, 25, AlasanKoreksi.RUSAK, null)).hasMessageContaining("Hasil hitung ulang");
        assertThatThrownBy(() -> koreksi(20, 25, AlasanKoreksi.SALAH_CATAT, SumberDana.KAS))
                .hasMessageContaining("Tambah stok");
        Produk pulsa = penjualanService.tambahProduk(pemilik, produk("Pulsa", 5000, 0, JenisProduk.ELEKTRIK), HARI_INI);
        assertThatThrownBy(() -> koreksiStokService.koreksi(pemilik, pulsa.getId(), 0, 1,
                AlasanKoreksi.SALAH_HITUNG, null, null)).hasMessageContaining("barang fisik");
        assertThat(stok()).isEqualTo(20);
    }

    @Test
    void jurnalKoreksiTidakBisaDibalikTanpaStoknya() {
        KoreksiStok k = koreksi(20, 19, AlasanKoreksi.HILANG, null);

        assertThatThrownBy(() -> jurnalService.balikManual(pemilik, k.getJurnal().getId(), HARI_INI, null))
                .hasMessageContaining("koreksi stok Kartu perdana");
    }

    @Test
    void barangTanpaHargaModalDikoreksiTanpaJurnal() {
        kartu = penjualanService.tambahProduk(pemilik, produk("Bonus", 0, 5, JenisProduk.FISIK), HARI_INI);

        assertThat(koreksi(5, 2, AlasanKoreksi.HILANG, null).getJurnal()).isNull();
        assertThat(stok()).isEqualTo(2);
    }

    /** Nomor 512 bisa sudah dipakai manajer untuk beban lain; akun itu tidak boleh ikut berubah arti. */
    @Test
    void nomorAkunYangSudahTerpakaiTidakDitimpa() {
        Account lama = accountRepository.findByUserAndNoReff(pemilik, "512").orElse(null);
        if (lama == null) {
            lama = new Account();
            lama.setUser(pemilik);
            lama.setNoReff("512");
            lama.setTipeAkun(TipeAkun.BEBAN);
            lama.setSaldoNormal(com.projekan.akuntansi.models.SaldoNormal.DEBIT);
            lama.setAktif(true);
        }
        lama.setNamaReff("Beban Parkir Uji");
        lama.setKeterangan("Uji");
        accountRepository.saveAndFlush(lama);

        koreksi(20, 19, AlasanKoreksi.RUSAK, null);

        assertThat(saldo("Beban Parkir Uji")).isZero();
        assertThat(saldo("Beban Kerugian Stok")).isEqualByComparingTo("8000");
        assertThat(pengeluaranService.kategori(pemilik)).anyMatch(x -> x.nama().equals("Beban Parkir Uji"))
                .noneMatch(x -> x.nama().equals("Beban Kerugian Stok"));
    }

    @Test
    void hanyaManajerYangMengoreksiDanKirimUlangTidakDobel() throws Exception {
        String jalur = "/api/penjualan/produk/" + kartu.getId() + "/koreksi-stok";
        Map<String, Object> isi = new HashMap<>(Map.of("stokTercatat", 20, "stokSebenarnya", 18, "alasan", "RUSAK",
                "catatan", "terendam air"));
        User staf = pengguna(Role.STAF);

        api(HttpMethod.POST, jalur, staf, isi, null).andExpect(status().isForbidden());
        api(HttpMethod.GET, jalur, staf, null, null).andExpect(status().isForbidden());

        String kunci = UUID.randomUUID().toString();
        for (int i = 0; i < 2; i++) {
            api(HttpMethod.POST, jalur, pemilik, isi, kunci).andExpect(status().isOk())
                    .andExpect(jsonPath("$.stok").value(18));
        }
        api(HttpMethod.GET, jalur, pemilik, null, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].selisih").value(-2))
                .andExpect(jsonPath("$[0].alasanLabel").value("Rusak"))
                .andExpect(jsonPath("$[0].catatan").value("terendam air"));
        api(HttpMethod.POST, jalur, pemilik, isi, null).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.pesan").value(containsString("berubah menjadi 18")));
        api(HttpMethod.POST, jalur, pemilik, Map.of("stokTercatat", 18), null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.kolom.alasan").isNotEmpty());
    }

    @Test
    void stafBisaMemperbaikiDataPelanggan() throws Exception {
        User staf = pengguna(Role.STAF);
        Pelanggan siti = pelanggan("S");
        Pelanggan budi = pelanggan("B");
        String jalur = "/api/penjualan/pelanggan/" + siti.getId();

        api(HttpMethod.PUT, jalur, staf, Map.of("kode", siti.getKode(), "nama", "Siti Aminah", "telepon", "0812"), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.nama").value("Siti Aminah"))
                .andExpect(jsonPath("$.telepon").value("0812"));
        // Kolom yang dikosongkan benar-benar terhapus.
        api(HttpMethod.PUT, jalur, staf, Map.of("kode", siti.getKode(), "nama", "Siti Aminah", "telepon", " "), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.telepon").isEmpty());
        for (String kode : new String[] { budi.getKode(), "umum" }) {
            api(HttpMethod.PUT, jalur, staf, Map.of("kode", kode, "nama", "Siti"), null)
                    .andExpect(status().is4xxClientError())
                    .andExpect(jsonPath("$.pesan").value(containsString("sudah dipakai")));
        }
        Pelanggan umum = penjualanService.pelangganUmum(pemilik);
        api(HttpMethod.PUT, "/api/penjualan/pelanggan/" + umum.getId(), staf, Map.of("kode", "X", "nama", "X"), null)
                .andExpect(status().isUnprocessableEntity());
        api(HttpMethod.PUT, "/api/penjualan/pelanggan/" + Long.MAX_VALUE, staf, Map.of("kode", "X", "nama", "X"), null)
                .andExpect(status().isUnprocessableEntity());
    }

    // ------------------------------------------------------------------ bantuan

    private KoreksiStok koreksi(int tercatat, int sebenarnya, AlasanKoreksi alasan, SumberDana sumber) {
        return koreksiStokService.koreksi(pemilik, kartu.getId(), tercatat, sebenarnya, alasan, sumber, null);
    }

    private int stok() {
        return penjualanService.ambilProduk(pemilik, kartu.getId()).getStok();
    }

    private BigDecimal saldo(String namaAkun) {
        jurnalRepository.flush();
        return jurnalRepository.findAll().stream()
                .filter(j -> j.getUser().getId().equals(pemilik.getId()))
                .flatMap(j -> j.getBaris().stream())
                .filter(b -> b.getAccount().getNamaReff().equals(namaAkun))
                .map(b -> b.isDebit() ? b.getNominal() : b.getNominal().negate())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private ResultActions api(HttpMethod metode, String jalur, User user, Object isi, String kunci) throws Exception {
        var r = request(metode, jalur).header("Authorization", "Bearer " + jwtService.tokenHp(user).nilai());
        if (kunci != null) {
            r.header("Idempotency-Key", kunci);
        }
        if (isi != null) {
            r.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(isi));
        }
        return mockMvc.perform(r);
    }

    private Pelanggan pelanggan(String awalan) {
        Pelanggan p = new Pelanggan();
        p.setKode(awalan + acak());
        p.setNama("Pelanggan " + awalan);
        penjualanService.simpanPelanggan(pemilik, p);
        return p;
    }

    private User pengguna(Role role) {
        User u = new User();
        u.setUsername("uji-" + acak());
        u.setEmail(u.getUsername() + "@contoh.test");
        u.setPassword("{noop}tidak-dipakai");
        u.setRole(role);
        u.setEmailTerverifikasi(true);
        u.setStatusAkses(StatusAkses.AKTIF);
        return userRepository.saveAndFlush(u);
    }

    private static Produk produk(String nama, int modal, int stok, JenisProduk jenis) {
        Produk p = new Produk();
        p.setKode(acak());
        p.setNama(nama);
        p.setHargaJual(BigDecimal.valueOf(modal + 2000L));
        p.setHargaPokok(BigDecimal.valueOf(modal));
        p.setStok(stok);
        p.setJenis(jenis);
        return p;
    }

    private static String acak() {
        return UUID.randomUUID().toString().substring(0, 12);
    }
}
