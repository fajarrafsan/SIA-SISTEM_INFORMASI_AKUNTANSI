package com.projekan.akuntansi.config;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;

/**
 * Konfigurasi keamanan berbasis JWT pada cookie, menggantikan sesi login.
 *
 * <p>
 * Alurnya: form login dikirim ke {@code POST /login} yang ditangani controller
 * sendiri; bila kredensial benar dan email terverifikasi, server menerbitkan
 * token JWT dan menyimpannya di cookie HttpOnly. Setiap permintaan berikutnya
 * diperiksa oleh {@link JwtAuthenticationFilter} yang membangun kembali
 * konteks keamanan dari cookie itu — tanpa sesi sisi server
 * ({@code STATELESS}).
 *
 * <p>
 * Perlindungan CSRF tetap aktif karena cookie otomatis dikirim browser pada
 * setiap permintaan; token CSRF disimpan pada cookie terpisah
 * ({@link CookieCsrfTokenRepository}) agar bekerja tanpa sesi. Seluruh form
 * Thymeleaf menyertakan token secara otomatis.
 *
 * <p>
 * {@code @EnableMethodSecurity} mengaktifkan {@code @PreAuthorize}, yang dipakai
 * membatasi posting jurnal dan penutupan periode hanya untuk peran manajer.
 */
@Configuration
@EnableMethodSecurity
public class securityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public securityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/register", "/login", "/verifikasi-email", "/error", "/css/**",
                                "/js/**", "/favicon.ico", "/favicon.svg", "/apple-touch-icon.png")
                        .permitAll()
                        .anyRequest().authenticated())
                .csrf(csrf -> csrf
                        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        // Handler polos agar nilai cookie bisa langsung dipakai sebagai
                        // header X-XSRF-TOKEN; handler XOR bawaan hanya menerima
                        // parameter form yang sudah dienkripsi sebelumnya.
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        // Logout bebas CSRF: klik keluar dari halaman yang sudah lama
                        // terbuka tidak boleh gagal hanya karena tokennya basi, dan
                        // "serangan" memaksa seseorang keluar tidak berbahaya.
                        .ignoringRequestMatchers(
                                AntPathRequestMatcher.antMatcher(HttpMethod.POST, "/logout"),
                                AntPathRequestMatcher.antMatcher(HttpMethod.GET, "/logout")))
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, ex) -> {
                            String tujuan = URLEncoder.encode(
                                    request.getRequestURI(), StandardCharsets.UTF_8);
                            response.sendRedirect("/login?arah=" + tujuan);
                        }))
                .logout(logout -> logout
                        // Terima POST dari form topbar maupun GET, agar keluar selalu
                        // berhasil meski halamannya sudah basi (token CSRF lama).
                        .logoutRequestMatcher(new OrRequestMatcher(
                                AntPathRequestMatcher.antMatcher(HttpMethod.POST, "/logout"),
                                AntPathRequestMatcher.antMatcher(HttpMethod.GET, "/logout")))
                        .addLogoutHandler(new CookieClearingLogoutHandler(
                                JwtAuthenticationFilter.NAMA_COOKIE))
                        .logoutSuccessUrl("/login?logout"));
        return http.build();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration)
            throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }
}
