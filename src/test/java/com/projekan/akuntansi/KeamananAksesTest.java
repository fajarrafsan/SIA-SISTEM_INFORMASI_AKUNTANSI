package com.projekan.akuntansi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.projekan.akuntansi.config.JwtAuthenticationFilter;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.UserRepository;
import com.projekan.akuntansi.services.EmailService;
import com.projekan.akuntansi.services.JwtService;

import jakarta.servlet.http.Cookie;

/**
 * Pendaftaran, login, dan batas wewenang staf.
 *
 * <p>
 * Semua data dibatalkan di akhir tiap tes, dan email ditiru agar tidak ada
 * pesan yang benar-benar terkirim.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class KeamananAksesTest {

    private static final String SANDI = "sandi-uji-" + UUID.randomUUID();

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JwtService jwtService;
    @Autowired
    private ObjectMapper json;
    @MockBean
    private EmailService emailService;

    private String akhiran;
    private String alamat;
    private User manajer;

    @BeforeEach
    void siapkan() {
        akhiran = UUID.randomUUID().toString().substring(0, 8);
        // Hitungan percobaan disimpan di memori, jadi tiap tes memakai alamat sendiri.
        alamat = "uji-" + akhiran;
        manajer = simpan("bos-" + akhiran, Role.MANAJER, StatusAkses.AKTIF);
    }

    @Test
    void formulirDaftarTidakBisaMenimpaAkunLain() throws Exception {
        String namaLama = manajer.getUsername();
        String sandiLama = manajer.getPassword();
        mockMvc.perform(formulir("/register").with(dariAlamat(alamat))
                .param("id", String.valueOf(manajer.getId()))
                .param("username", "penyusup-" + akhiran)
                .param("email", "penyusup-" + akhiran + "@contoh.test")
                .param("password", SANDI)
                .param("role", "MANAJER").param("statusAkses", "AKTIF").param("emailTerverifikasi", "true"))
                .andExpect(status().is3xxRedirection());

        userRepository.flush();
        User bos = userRepository.findById(manajer.getId()).orElseThrow();
        assertThat(bos.getUsername()).isEqualTo(namaLama);
        assertThat(bos.getPassword()).isEqualTo(sandiLama);
        User baru = userRepository.findByUsername("penyusup-" + akhiran).orElseThrow();
        assertThat(baru.getId()).isNotEqualTo(manajer.getId());
        assertThat(baru.getRole()).isEqualTo(Role.STAF);
        assertThat(baru.getStatusAkses()).isEqualTo(StatusAkses.MENUNGGU);
        assertThat(baru.isEmailTerverifikasi()).isFalse();
    }

    @Test
    void pendaftarBaruMenungguPersetujuanLaluBisaDicabut() throws Exception {
        String nama = "kasir-" + akhiran;
        api(HttpMethod.POST, "/api/auth/register", null,
                Map.of("username", nama, "email", nama + "@contoh.test", "password", SANDI))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.perluPersetujuan").value(true));
        User staf = userRepository.findByUsername(nama).orElseThrow();
        staf.setEmailTerverifikasi(true);

        masuk(nama, SANDI).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.pesan").value(containsString("belum disetujui")));
        // Yang tidak tahu passwordnya tidak diberi tahu status akunnya.
        masuk(nama, "salah").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.pesan").value(not(containsString("disetujui"))));
        api(HttpMethod.GET, "/api/penjualan/kasbon", token(staf), null).andExpect(status().isUnauthorized());

        api(HttpMethod.POST, "/api/staf/" + staf.getId() + "/setujui", token(manajer), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("AKTIF"));
        masuk(nama, SANDI).andExpect(status().isOk()).andExpect(jsonPath("$.pengguna.manajer").value(false));
        api(HttpMethod.GET, "/api/auth/saya", token(staf), null).andExpect(status().isOk());

        api(HttpMethod.POST, "/api/staf/" + staf.getId() + "/cabut", token(manajer), null)
                .andExpect(status().isOk());
        api(HttpMethod.GET, "/api/auth/saya", token(staf), null).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/dashboard").cookie(new Cookie(JwtAuthenticationFilter.NAMA_COOKIE, token(staf))))
                .andExpect(status().is3xxRedirection());
        masuk(nama, SANDI).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.pesan").value(containsString("dicabut")));
        // Staf yang pernah disetujui tidak boleh dihapus, hanya dicabut.
        api(HttpMethod.DELETE, "/api/staf/" + staf.getId(), token(manajer), null)
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void pendaftaranYangDitolakDihapus() throws Exception {
        User staf = simpan("tamu-" + akhiran, Role.STAF, StatusAkses.MENUNGGU);
        api(HttpMethod.DELETE, "/api/staf/" + staf.getId(), token(manajer), null).andExpect(status().isOk());
        assertThat(userRepository.findByUsername(staf.getUsername())).isEmpty();
        // Manajer tidak bisa dicabut atau dihapus lewat jalur ini.
        api(HttpMethod.POST, "/api/staf/" + manajer.getId() + "/cabut", token(manajer), null)
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void passwordLemahDitolak() throws Exception {
        String nama = "lemah-" + akhiran;
        for (String sandi : new String[] { "a", "1234567", "password123", "aaaaaaaaaa", nama, "x".repeat(73) + "yz" }) {
            api(HttpMethod.POST, "/api/auth/register", null,
                    Map.of("username", nama, "email", nama + "@contoh.test", "password", sandi))
                    .andExpect(status().isUnprocessableEntity())
                    .andExpect(jsonPath("$.pesan").value(containsString("Password")));
        }
        assertThat(userRepository.findByUsername(nama)).isEmpty();
    }

    @Test
    void tebakanPasswordDibatasiPerAlamat() throws Exception {
        for (int i = 0; i < 5; i++) {
            masuk(manajer.getUsername(), "tebakan-" + i).andExpect(status().isUnauthorized());
        }
        masuk(manajer.getUsername(), SANDI).andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.pesan").value(containsString("menit")));
        mockMvc.perform(formulir("/login").with(dariAlamat(alamat))
                .param("username", manajer.getUsername()).param("password", SANDI))
                .andExpect(status().is3xxRedirection())
                .andExpect(result -> assertThat(result.getResponse().getCookie(JwtAuthenticationFilter.NAMA_COOKIE))
                        .as("halaman web memakai pembatas yang sama").isNull());

        // Manajer yang sebenarnya, dari alamat lain, tetap bisa masuk.
        alamat = "rumah-" + akhiran;
        masuk(manajer.getUsername(), SANDI).andExpect(status().isOk());
    }

    @Test
    void loginBenarTidakPernahTerhitungSebagaiTebakan() throws Exception {
        for (int i = 0; i < 12; i++) {
            masuk(manajer.getUsername(), SANDI).andExpect(status().isOk());
        }
    }

    @Test
    void stafTidakBisaMengubahHargaDepositAkunAtauStafLain() throws Exception {
        String t = token(simpan("kasir-" + akhiran, Role.STAF, StatusAkses.AKTIF));
        Map<String, Object> produk = Map.of("kode", "UJI-" + akhiran, "nama", "Uji", "jenis", "JASA",
                "hargaJual", 1000, "hargaPokok", 0);
        Map<String, Object> akun = Map.of("noReff", "199", "namaReff", "Uji", "tipeAkun", "ASET",
                "saldoNormal", "DEBIT");
        api(HttpMethod.POST, "/api/penjualan/produk", t, produk).andExpect(status().isForbidden());
        api(HttpMethod.PUT, "/api/penjualan/produk/1", t, produk).andExpect(status().isForbidden());
        api(HttpMethod.POST, "/api/penjualan/deposit", t,
                Map.of("tanggal", "2026-12-17", "jumlah", 50000, "sumberDana", "KAS")).andExpect(status().isForbidden());
        api(HttpMethod.POST, "/api/akun", t, akun).andExpect(status().isForbidden());
        api(HttpMethod.PUT, "/api/akun/1", t, akun).andExpect(status().isForbidden());
        api(HttpMethod.DELETE, "/api/akun/1", t, null).andExpect(status().isForbidden());
        api(HttpMethod.POST, "/api/akun/1/aktifkan", t, null).andExpect(status().isForbidden());
        api(HttpMethod.GET, "/api/staf", t, null).andExpect(status().isForbidden());
        api(HttpMethod.POST, "/api/staf/1/setujui", t, null).andExpect(status().isForbidden());

        // Yang dibutuhkan untuk melayani pembeli tetap terbuka.
        api(HttpMethod.GET, "/api/penjualan/produk", t, null).andExpect(status().isOk());
        api(HttpMethod.GET, "/api/penjualan/deposit", t, null).andExpect(status().isOk());
        api(HttpMethod.POST, "/api/penjualan/pelanggan", t,
                Map.of("kode", "P" + akhiran, "nama", "Pelanggan Uji")).andExpect(status().isCreated());
    }

    @Test
    void halamanWebStafMenolakAksiManajerDanMenyembunyikanTombolnya() throws Exception {
        Cookie staf = new Cookie(JwtAuthenticationFilter.NAMA_COOKIE,
                token(simpan("kasir-" + akhiran, Role.STAF, StatusAkses.AKTIF)));
        Cookie bos = new Cookie(JwtAuthenticationFilter.NAMA_COOKIE, token(manajer));
        for (String alamatAksi : new String[] { "/show-account/add", "/show-account/update/1", "/show-account/delete/1",
                "/show-account/aktifkan/1", "/staf/1/setujui", "/staf/1/cabut", "/staf/1/tolak" }) {
            mockMvc.perform(formulir(alamatAksi).cookie(staf))
                    .andExpect(content().string(containsString("Akses ditolak")));
        }
        mockMvc.perform(formulir("/penjualan/produk").cookie(staf).param("kode", "X" + akhiran)
                .param("nama", "Uji").param("stok", "0").param("hargaJual", "1000").param("hargaPokok", "0"))
                .andExpect(content().string(containsString("Akses ditolak")));
        mockMvc.perform(get("/staf").cookie(staf)).andExpect(content().string(containsString("Akses ditolak")));

        for (String halaman : new String[] { "/penjualan/produk", "/show-account/data-akun" }) {
            mockMvc.perform(get(halaman).cookie(staf)).andExpect(status().isOk())
                    .andExpect(content().string(not(containsString("Tambah produk"))))
                    .andExpect(content().string(not(containsString("/show-account/add"))))
                    .andExpect(content().string(not(containsString("href=\"/staf\""))));
        }
        mockMvc.perform(get("/penjualan/produk").cookie(bos))
                .andExpect(content().string(containsString("Tambah produk")));
        mockMvc.perform(get("/show-account/data-akun").cookie(bos))
                .andExpect(content().string(containsString("/show-account/add")));
        mockMvc.perform(get("/staf").cookie(bos)).andExpect(status().isOk())
                .andExpect(content().string(containsString("kasir-" + akhiran)));
    }

    // ------------------------------------------------------------------ bantuan

    private User simpan(String nama, Role peran, StatusAkses akses) {
        User u = new User();
        u.setUsername(nama);
        u.setEmail(nama + "@contoh.test");
        u.setPassword(passwordEncoder.encode(SANDI));
        u.setRole(peran);
        u.setEmailTerverifikasi(true);
        u.setStatusAkses(akses);
        return userRepository.saveAndFlush(u);
    }

    private String token(User user) {
        return jwtService.tokenHp(user).nilai();
    }

    private ResultActions masuk(String nama, String sandi) throws Exception {
        return api(HttpMethod.POST, "/api/auth/login", null, Map.of("username", nama, "password", sandi));
    }

    private ResultActions api(HttpMethod metode, String jalur, String token, Object isi) throws Exception {
        MockHttpServletRequestBuilder r = request(metode, jalur).with(dariAlamat(alamat));
        if (token != null) {
            r.header("Authorization", "Bearer " + token);
        }
        if (isi != null) {
            r.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(isi));
        }
        return mockMvc.perform(r);
    }

    /** Permintaan POST web yang membawa token CSRF dari halaman masuk, seperti peramban. */
    private MockHttpServletRequestBuilder formulir(String jalur) throws Exception {
        MockHttpServletRequest halaman = mockMvc.perform(get("/login")).andReturn().getRequest();
        CsrfToken token = (CsrfToken) halaman.getAttribute("_csrf");
        return post(jalur).session((MockHttpSession) halaman.getSession(false))
                .param(token.getParameterName(), token.getToken());
    }

    private static RequestPostProcessor dariAlamat(String alamat) {
        return r -> {
            r.setRemoteAddr(alamat);
            return r;
        };
    }
}
