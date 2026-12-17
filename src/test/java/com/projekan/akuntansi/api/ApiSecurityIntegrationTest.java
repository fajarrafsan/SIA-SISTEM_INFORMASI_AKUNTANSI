package com.projekan.akuntansi.api;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.test.web.servlet.MockMvc;

import com.projekan.akuntansi.config.JwtAuthenticationFilter;
import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.services.JwtService;

import jakarta.servlet.http.Cookie;

/**
 * Batas keamanan REST API untuk aplikasi mobile.
 *
 * <p>
 * Pengguna disimulasikan lewat {@link UserDetailsService} tiruan, dan setiap
 * permintaan yang diuji ditolak atau selesai sebelum menyentuh data, sehingga
 * tes ini tidak menulis apa pun ke basis data pengembangan.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ApiSecurityIntegrationTest {

    private static final String STAF = "uji-api-staf";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockBean
    private UserDetailsService userDetailsService;

    @BeforeEach
    void siapkanPengguna() {
        when(userDetailsService.loadUserByUsername(anyString())).thenAnswer(panggilan -> {
            if (!STAF.equals(panggilan.getArgument(0))) {
                throw new UsernameNotFoundException("tidak ada");
            }
            return new User(STAF, "{noop}rahasia", List.of(new SimpleGrantedAuthority("ROLE_STAF")));
        });
    }

    @Test
    void statusTerbukaTanpaToken() throws Exception {
        mockMvc.perform(get("/api/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aplikasi").value("SIA-Net"));
    }

    @Test
    void tanpaTokenDitolakDenganJsonBukanPengalihanLogin() throws Exception {
        mockMvc.perform(get("/api/dashboard"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.pesan").isNotEmpty());
    }

    @Test
    void tokenRusakDiperlakukanSebagaiTamu() throws Exception {
        mockMvc.perform(get("/api/dashboard").header("Authorization", "Bearer bukan-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginSalahDitolakTanpaPerluTokenCsrf() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"" + STAF + "\",\"password\":\"salah\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.pesan").value("Username atau password salah."));
    }

    @Test
    void loginTanpaIsianMengembalikanGalatPerKolom() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.kolom.username").isNotEmpty())
                .andExpect(jsonPath("$.kolom.password").isNotEmpty());
    }

    @Test
    void tokenBearerDiterimaTanpaCsrf() throws Exception {
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token()))
                .andExpect(status().isOk());
    }

    /**
     * Cookie login web tidak boleh berlaku di API. API mematikan CSRF, jadi
     * bila cookie diterima, situs lain bisa memancing browser memanggil API
     * atas nama pengguna yang sedang login di web.
     */
    @Test
    void cookieLoginWebTidakBerlakuDiApi() throws Exception {
        mockMvc.perform(post("/api/auth/logout")
                .cookie(new Cookie(JwtAuthenticationFilter.NAMA_COOKIE, token())))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void stafTidakBolehMemposting() throws Exception {
        mockMvc.perform(post("/api/jurnal/1/posting").header("Authorization", "Bearer " + token()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    private String token() {
        var staf = new com.projekan.akuntansi.models.User();
        staf.setUsername(STAF);
        staf.setRole(Role.STAF);
        return jwtService.tokenHp(staf).nilai();
    }
}
