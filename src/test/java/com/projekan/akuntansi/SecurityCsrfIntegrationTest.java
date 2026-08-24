package com.projekan.akuntansi;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityCsrfIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void postTanpaTokenMenampilkanPemulihanBukanWhitelabel403() throws Exception {
        mockMvc.perform(post("/login")
                .param("username", "tidak-ada")
                .param("password", "tidak-ada"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/keamanan/csrf-kadaluarsa?alasan=hilang"));
    }

    @Test
    void tokenDariFormDiterimaKembaliDalamSessionYangSama() throws Exception {
        MvcResult bukaForm = mockMvc.perform(get("/login"))
                .andExpect(status().isOk())
                .andReturn();

        MockHttpSession session = (MockHttpSession) bukaForm.getRequest().getSession(false);
        CsrfToken token = (CsrfToken) bukaForm.getRequest().getAttribute("_csrf");
        assertNotNull(session, "Halaman form harus membuat session CSRF");
        assertNotNull(token, "Thymeleaf harus menerima token CSRF");

        mockMvc.perform(post("/login")
                .session(session)
                .param(token.getParameterName(), token.getToken())
                .param("username", "pengguna-yang-tidak-ada")
                .param("password", "salah"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login?error"));
    }
}
