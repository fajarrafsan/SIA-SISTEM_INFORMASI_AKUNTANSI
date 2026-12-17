package com.projekan.akuntansi.config;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.projekan.akuntansi.api.ApiDto.Galat;
import com.projekan.akuntansi.api.ApiPermintaan;

import jakarta.servlet.http.HttpServletResponse;

/**
 * Rantai keamanan untuk REST API yang dipakai aplikasi mobile.
 *
 * <p>
 * Berbeda dengan halaman web yang memakai cookie dan token CSRF, API ini
 * sepenuhnya stateless: setiap permintaan membawa JWT pada header
 * {@code Authorization: Bearer}. Karena token tidak pernah dikirim otomatis
 * oleh browser, perlindungan CSRF tidak diperlukan di sini. Galat autentikasi
 * dan otorisasi dikembalikan sebagai JSON, bukan pengalihan ke halaman login.
 *
 * <p>
 * Rantai ini berprioritas lebih tinggi daripada rantai web di
 * {@link SecurityConfig} dan hanya menangani {@code /api/**}.
 */
@Configuration
public class ApiSecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final ObjectMapper objectMapper;
    private final List<String> asalCors;

    public ApiSecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter, ObjectMapper objectMapper,
            @Value("${app.api.cors-origins:}") List<String> asalCors) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.objectMapper = objectMapper;
        this.asalCors = asalCors.stream().map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    @Bean
    @Order(1)
    public SecurityFilterChain apiSecurityFilterChain(HttpSecurity http) throws Exception {
        http
                .securityMatcher("/api/**")
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/api/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/status").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register",
                                "/api/auth/kirim-ulang-verifikasi", "/api/auth/lupa-password")
                        .permitAll()
                        .anyRequest().authenticated())
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(sumberCors()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, ex) -> tulisGalat(response,
                                HttpServletResponse.SC_UNAUTHORIZED,
                                "Sesi Anda berakhir atau belum masuk. Silakan masuk kembali."))
                        .accessDeniedHandler((request, response, ex) -> tulisGalat(response,
                                HttpServletResponse.SC_FORBIDDEN,
                                "Tindakan ini hanya boleh dilakukan oleh Manajer Keuangan.")));
        return http.build();
    }

    /**
     * CORS hanya relevan saat aplikasi mobile dijalankan sebagai web (Expo
     * web) di browser. Aplikasi Android/iOS asli tidak terkena aturan CORS.
     */
    private UrlBasedCorsConfigurationSource sumberCors() {
        CorsConfiguration konfigurasi = new CorsConfiguration();
        konfigurasi.setAllowedOrigins(asalCors);
        konfigurasi.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        konfigurasi.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept",
                ApiPermintaan.KUNCI_PERMINTAAN));
        konfigurasi.setAllowCredentials(false);
        konfigurasi.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource sumber = new UrlBasedCorsConfigurationSource();
        sumber.registerCorsConfiguration("/api/**", konfigurasi);
        return sumber;
    }

    private void tulisGalat(HttpServletResponse response, int status, String pesan) throws IOException {
        response.setStatus(status);
        response.setCharacterEncoding("UTF-8");
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), new Galat(status, pesan, Map.of()));
    }
}
