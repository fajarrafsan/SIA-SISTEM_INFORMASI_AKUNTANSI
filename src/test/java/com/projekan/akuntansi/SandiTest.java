package com.projekan.akuntansi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.projekan.akuntansi.config.JwtAuthenticationFilter;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.TokenAturUlangRepository;
import com.projekan.akuntansi.repository.UserRepository;
import com.projekan.akuntansi.services.EmailService;
import com.projekan.akuntansi.services.JwtService;

import io.jsonwebtoken.Jwts;
import jakarta.servlet.http.Cookie;

/** Mengganti password, lupa password, dan login yang tidak putus di tengah pemakaian. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SandiTest {

    private static final String LAMA = "sandi-lama-" + UUID.randomUUID();
    private static final String BARU = "sandi-baru-" + UUID.randomUUID();

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private TokenAturUlangRepository tokenRepository;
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
        alamat = "sandi-" + akhiran;
        manajer = simpan("Bos-" + akhiran, Role.MANAJER, StatusAkses.AKTIF);
    }

    // ------------------------------------------------------------------ ganti

    @Test
    void gantiPasswordMengeluarkanPerangkatLain() throws Exception {
        String hpLama = token(manajer);
        String hpIni = token(manajer);

        // Bukan 401, karena 401 membuat aplikasi HP mengeluarkan penggunanya.
        ganti(hpIni, "salah", BARU).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.pesan").value(containsString("Password lama salah")));
        ganti(hpIni, LAMA, LAMA).andExpect(status().isUnprocessableEntity());
        ganti(hpIni, LAMA, "pendek").andExpect(status().isUnprocessableEntity());

        String baru = json.readTree(ganti(hpIni, LAMA, BARU).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).get("token").asText();

        saya(hpLama).andExpect(status().isUnauthorized());
        saya(hpIni).andExpect(status().isUnauthorized());
        saya(baru).andExpect(status().isOk());
        masuk(manajer.getUsername(), LAMA).andExpect(status().isUnauthorized());
        masuk(manajer.getUsername(), BARU).andExpect(status().isOk());
    }

    @Test
    void tebakanPasswordLamaDibatasi() throws Exception {
        String t = token(manajer);
        for (int i = 0; i < 5; i++) {
            ganti(t, "tebak-" + i, BARU).andExpect(status().isUnprocessableEntity());
        }
        ganti(t, LAMA, BARU).andExpect(status().isTooManyRequests());
        saya(t).andExpect(status().isOk());
    }

    @Test
    void gantiPasswordDiWebMemasangCookieBaru() throws Exception {
        Cookie lama = cookie(token(manajer));
        mockMvc.perform(get("/ganti-password").cookie(lama)).andExpect(status().isOk())
                .andExpect(content().string(containsString("Kata sandi lama")));
        mockMvc.perform(formulir("/ganti-password").cookie(lama).param("passwordLama", LAMA)
                .param("passwordBaru", BARU).param("ulangi", BARU + "x")).andExpect(redirectedUrl("/ganti-password"));
        mockMvc.perform(get("/dashboard").cookie(lama)).andExpect(status().isOk());

        Cookie baru = mockMvc.perform(formulir("/ganti-password").cookie(lama).param("passwordLama", LAMA)
                .param("passwordBaru", BARU).param("ulangi", BARU))
                .andExpect(redirectedUrl("/ganti-password"))
                .andReturn().getResponse().getCookie(JwtAuthenticationFilter.NAMA_COOKIE);

        assertThat(baru).isNotNull();
        assertThat(baru.isHttpOnly()).isTrue();
        mockMvc.perform(get("/dashboard").cookie(baru)).andExpect(status().isOk());
        mockMvc.perform(get("/dashboard").cookie(lama)).andExpect(status().is3xxRedirection());
        mockMvc.perform(get("/ganti-password")).andExpect(status().is3xxRedirection());
    }

    // ------------------------------------------------------------------- lupa

    @Test
    void manajerYangLupaMembuatPasswordBaruLewatEmail() throws Exception {
        String hp = token(manajer);
        // Biasanya orang baru sadar lupa setelah beberapa kali salah dan terblokir.
        for (int i = 0; i < 5; i++) {
            masuk(manajer.getUsername(), "tebak-" + i);
        }
        masuk(manajer.getUsername(), LAMA).andExpect(status().isTooManyRequests());

        // Email dikenali walau huruf besarnya berbeda.
        lupa(manajer.getEmail().toUpperCase()).andExpect(status().isOk());
        String token = tokenTerkirim(manajer);

        // Dibuka dua kali, misalnya oleh pratinjau aplikasi email, tetap berlaku.
        for (int i = 0; i < 2; i++) {
            mockMvc.perform(get("/atur-ulang-password").param("token", token)).andExpect(status().isOk())
                    .andExpect(content().string(containsString("Simpan kata sandi")));
        }
        mockMvc.perform(formulir("/atur-ulang-password").param("token", token).param("password", "pendek"))
                .andExpect(status().isOk()).andExpect(content().string(containsString("Password")));
        mockMvc.perform(formulir("/atur-ulang-password").param("token", token).param("password", BARU))
                .andExpect(redirectedUrl("/login"));

        saya(hp).andExpect(status().isUnauthorized());
        masuk(manajer.getUsername(), BARU).andExpect(status().isOk());
        // Tautannya sekali pakai.
        mockMvc.perform(get("/atur-ulang-password").param("token", token))
                .andExpect(content().string(containsString("sudah tidak berlaku")));
        mockMvc.perform(formulir("/atur-ulang-password").param("token", token).param("password", LAMA))
                .andExpect(status().isOk()).andExpect(content().string(containsString("sudah tidak berlaku")));
        masuk(manajer.getUsername(), LAMA).andExpect(status().isUnauthorized());
    }

    @Test
    void jawabanLupaTidakMembocorkanAkunAtauTautannya() throws Exception {
        String ada = lupa(manajer.getUsername()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String tidakAda = lupa("bukan-siapa-siapa-" + akhiran).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(ada).isEqualTo(tidakAda).doesNotContain("token=").doesNotContain("atur-ulang");
        String token = tokenTerkirim(manajer);
        assertThat(tokenRepository.findAll()).noneMatch(t -> t.getSidik().contains(token));
    }

    @Test
    void tautanLamaDanYangKedaluwarsaDitolak() throws Exception {
        lupa(manajer.getUsername());
        String pertama = tokenTerkirim(manajer);
        lupa(manajer.getUsername());
        String kedua = tokenTerkirim(manajer);
        assertThat(kedua).isNotEqualTo(pertama);

        mockMvc.perform(get("/atur-ulang-password").param("token", pertama))
                .andExpect(content().string(containsString("sudah tidak berlaku")));
        tokenRepository.findAll().stream().filter(t -> t.getUser().getId().equals(manajer.getId()))
                .forEach(t -> t.setKadaluarsa(Instant.now().minusSeconds(1)));
        mockMvc.perform(get("/atur-ulang-password").param("token", kedua))
                .andExpect(content().string(containsString("sudah tidak berlaku")));
        mockMvc.perform(get("/atur-ulang-password")).andExpect(status().isOk());
    }

    @Test
    void permintaanLupaDibatasiDanAksesDicabutTidakDilayani() throws Exception {
        User mantan = simpan("mantan-" + akhiran, Role.STAF, StatusAkses.DICABUT);
        lupa(mantan.getUsername()).andExpect(status().isOk());
        verify(emailService, never()).kirimTautanAturUlang(eq(mantan.getEmail()), any(), any());

        for (int i = 0; i < 3; i++) {
            lupa(manajer.getUsername()).andExpect(status().isOk());
        }
        lupa(manajer.getUsername()).andExpect(status().isTooManyRequests());
    }

    // ------------------------------------------------------------------- staf

    @Test
    void manajerMembuatkanPasswordStaf() throws Exception {
        User staf = simpan("kasir-" + akhiran, Role.STAF, StatusAkses.AKTIF);
        String hpStaf = token(staf);
        String jalur = "/api/staf/" + staf.getId() + "/password";

        api(HttpMethod.POST, jalur, hpStaf, null).andExpect(status().isForbidden());
        String sandi = json.readTree(api(HttpMethod.POST, jalur, token(manajer), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(staf.getUsername()))
                .andReturn().getResponse().getContentAsString()).get("password").asText();

        assertThat(sandi).matches("[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}");
        saya(hpStaf).andExpect(status().isUnauthorized());
        masuk(staf.getUsername(), LAMA).andExpect(status().isUnauthorized());
        masuk(staf.getUsername(), sandi).andExpect(status().isOk());

        // Tidak bisa dipakai untuk mengambil alih akun manajer atau menghidupkan akses yang dicabut.
        api(HttpMethod.POST, "/api/staf/" + manajer.getId() + "/password", token(manajer), null)
                .andExpect(status().isUnprocessableEntity());
        User mantan = simpan("mantan-" + akhiran, Role.STAF, StatusAkses.DICABUT);
        api(HttpMethod.POST, "/api/staf/" + mantan.getId() + "/password", token(manajer), null)
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void passwordStafMunculSekaliDiHalamanWeb() throws Exception {
        User staf = simpan("kasir-" + akhiran, Role.STAF, StatusAkses.AKTIF);
        Cookie bos = cookie(token(manajer));
        MockHttpServletRequestBuilder kirim = formulir("/staf/" + staf.getId() + "/password").cookie(bos);
        var hasil = mockMvc.perform(kirim).andExpect(redirectedUrl("/staf")).andReturn();

        mockMvc.perform(get("/staf").cookie(bos).flashAttrs(hasil.getFlashMap()))
                .andExpect(content().string(containsString("Catat sekarang")));
        mockMvc.perform(get("/staf").cookie(bos)).andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Catat sekarang"))));
    }

    @Test
    void stafYangDitolakSaatMemintaTautanTetapBisaDihapus() throws Exception {
        User calon = simpan("calon-" + akhiran, Role.STAF, StatusAkses.MENUNGGU);
        lupa(calon.getUsername()).andExpect(status().isOk());
        assertThat(tokenRepository.findAll()).anyMatch(t -> t.getUser().getId().equals(calon.getId()));

        api(HttpMethod.DELETE, "/api/staf/" + calon.getId(), token(manajer), null).andExpect(status().isOk());
        userRepository.flush();
        assertThat(userRepository.findByUsername(calon.getUsername())).isEmpty();
    }

    // ------------------------------------------------------------ masa berlaku

    @Test
    void loginHpBerlakuSebulanDanBisaDiperpanjang() throws Exception {
        String badan = masuk(manajer.getUsername(), LAMA).andExpect(status().isOk())
                .andExpect(jsonPath("$.berlakuDetik").value(30 * 24 * 3600))
                .andReturn().getResponse().getContentAsString();

        api(HttpMethod.POST, "/api/auth/perpanjang", json.readTree(badan).get("token").asText(), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.berlakuDetik").value(30 * 24 * 3600))
                .andExpect(jsonPath("$.pengguna.username").value(manajer.getUsername()));
        api(HttpMethod.POST, "/api/auth/perpanjang", null, null).andExpect(status().isUnauthorized());
        api(HttpMethod.POST, "/api/auth/perpanjang", buatan(3600, -1, null), null)
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenTanpaNomorSesiBerlakuSampaiPasswordnyaDiganti() throws Exception {
        String lama = buatan(0, 3600, null);
        saya(lama).andExpect(status().isOk());
        ganti(lama, LAMA, BARU).andExpect(status().isOk());
        saya(lama).andExpect(status().isUnauthorized());
    }

    @Test
    void cookieWebDiperpanjangSetelahSeparuhUmurnya() throws Exception {
        Cookie muda = cookie(jwtService.tokenWeb(manajer).nilai());
        Cookie tua = cookie(buatan(20 * 3600, 4 * 3600, 0));

        assertThat(cookieBaru("/penjualan/produk", muda, "text/html")).isNull();
        Cookie baru = cookieBaru("/penjualan/produk", tua, "text/html");
        assertThat(baru).isNotNull();
        assertThat(baru.getMaxAge()).isEqualTo(24 * 3600);
        assertThat(cookieBaru("/penjualan/produk", baru, "text/html")).isNull();
        // Permintaan selain halaman, dan keluar, tidak menghidupkan lagi loginnya.
        assertThat(cookieBaru("/css/sia.css", tua, "text/css")).isNull();
        Cookie keluar = mockMvc.perform(formulir("/logout").cookie(tua).header("Accept", "text/html"))
                .andReturn().getResponse().getCookie(JwtAuthenticationFilter.NAMA_COOKIE);
        assertThat(keluar).isNotNull();
        assertThat(keluar.getMaxAge()).isZero();
    }

    // ---------------------------------------------------------------- pelanggan

    @Test
    void halamanPelangganBisaMengubahData() throws Exception {
        Cookie bos = cookie(token(manajer));
        String kode = "W" + akhiran;
        String badan = api(HttpMethod.POST, "/api/penjualan/pelanggan", token(manajer),
                Map.of("kode", kode, "nama", "Sti")).andReturn().getResponse().getContentAsString();
        String jalur = "/penjualan/pelanggan/" + json.readTree(badan).get("id").asLong() + "/ubah";

        mockMvc.perform(get("/penjualan/pelanggan").cookie(bos)).andExpect(status().isOk())
                .andExpect(content().string(containsString(jalur)))
                .andExpect(content().string(containsString("data-buka-form-master")));
        mockMvc.perform(get(jalur).cookie(bos)).andExpect(status().isOk())
                .andExpect(content().string(containsString("Ubah pelanggan")))
                .andExpect(content().string(containsString("value=\"Sti\"")))
                .andExpect(content().string(not(containsString("data-buka-form-master"))));
        mockMvc.perform(formulir(jalur).cookie(bos).param("kode", kode).param("nama", ""))
                .andExpect(status().isOk()).andExpect(content().string(containsString("aria-invalid=\"true\"")));
        mockMvc.perform(formulir(jalur).cookie(bos).param("kode", kode).param("nama", "Siti"))
                .andExpect(redirectedUrl("/penjualan/pelanggan"));
        mockMvc.perform(get(jalur).cookie(bos)).andExpect(content().string(containsString("value=\"Siti\"")));
    }

    // ------------------------------------------------------------------ bantuan

    private ResultActions ganti(String token, String lama, String baru) throws Exception {
        return api(HttpMethod.POST, "/api/auth/password", token, Map.of("passwordLama", lama, "passwordBaru", baru));
    }

    private ResultActions lupa(String usernameAtauEmail) throws Exception {
        return api(HttpMethod.POST, "/api/auth/lupa-password", null, Map.of("usernameAtauEmail", usernameAtauEmail));
    }

    private ResultActions saya(String token) throws Exception {
        return api(HttpMethod.GET, "/api/auth/saya", token, null);
    }

    private ResultActions masuk(String nama, String sandi) throws Exception {
        return api(HttpMethod.POST, "/api/auth/login", null, Map.of("username", nama, "password", sandi));
    }

    private String tokenTerkirim(User user) {
        ArgumentCaptor<String> tautan = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).kirimTautanAturUlang(eq(user.getEmail()), eq(user.getUsername()),
                tautan.capture());
        String url = tautan.getValue();
        return url.substring(url.indexOf("token=") + 6);
    }

    private Cookie cookieBaru(String jalur, Cookie cookie, String terima) throws Exception {
        return mockMvc.perform(get(jalur).cookie(cookie).header("Accept", terima))
                .andReturn().getResponse().getCookie(JwtAuthenticationFilter.NAMA_COOKIE);
    }

    /** Token dengan umur dan nomor sesi pilihan sendiri; nomor kosong meniru token versi sebelumnya. */
    private String buatan(long umurDetik, long sisaDetik, Integer sesi) {
        Date sekarang = new Date();
        var token = Jwts.builder().subject(manajer.getUsername()).claim("role", "MANAJER")
                .issuedAt(new Date(sekarang.getTime() - umurDetik * 1000))
                .expiration(new Date(sekarang.getTime() + sisaDetik * 1000));
        if (sesi != null) {
            token.claim("sesi", sesi);
        }
        return token.signWith((javax.crypto.SecretKey) ReflectionTestUtils.getField(jwtService, "kunci")).compact();
    }

    private String token(User user) {
        return jwtService.tokenHp(user).nilai();
    }

    private static Cookie cookie(String token) {
        return new Cookie(JwtAuthenticationFilter.NAMA_COOKIE, token);
    }

    private User simpan(String nama, Role peran, StatusAkses akses) {
        User u = new User();
        u.setUsername(nama);
        u.setEmail(nama.toLowerCase() + "@contoh.test");
        u.setPassword(passwordEncoder.encode(LAMA));
        u.setRole(peran);
        u.setEmailTerverifikasi(true);
        u.setStatusAkses(akses);
        return userRepository.saveAndFlush(u);
    }

    private ResultActions api(HttpMethod metode, String jalur, String token, Object isi) throws Exception {
        MockHttpServletRequestBuilder r = request(metode, jalur).with(p -> {
            p.setRemoteAddr(alamat);
            return p;
        });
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
}
