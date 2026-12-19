package com.projekan.akuntansi.config;

import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class KesehatanDatabaseIntegrationTest {

    private static final String STATUS_DATABASE = "/actuator/health/database";

    @Autowired
    private MockMvc mockMvc;

    @SpyBean(name = "dbHealthContributor")
    private HealthIndicator indikatorDatabase;

    @Test
    void databaseTerhubungMengembalikanStatusUpTanpaLogin() throws Exception {
        mockMvc.perform(get(STATUS_DATABASE))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"status\":\"UP\"}", true));
    }

    @Test
    void gangguanDatabaseMengembalikan503TanpaDetailInternal() throws Exception {
        doReturn(Health.down().withDetail("error", "detail koneksi internal").build())
                .when(indikatorDatabase).health();

        mockMvc.perform(get(STATUS_DATABASE))
                .andExpect(status().isServiceUnavailable())
                .andExpect(content().json("{\"status\":\"DOWN\"}", true));

        mockMvc.perform(get("/api/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aplikasi").value("SIA-Net"))
                .andExpect(jsonPath("$.versiApi").value(1));
    }

    @Test
    void ruteActuatorLainTetapMemintaLogin() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isFound());
        mockMvc.perform(get(STATUS_DATABASE + "/db"))
                .andExpect(status().isFound());
    }
}
