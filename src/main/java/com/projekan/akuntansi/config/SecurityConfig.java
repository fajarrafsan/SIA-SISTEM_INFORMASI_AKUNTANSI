package com.projekan.akuntansi.config;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.server.Cookie.SameSite;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.csrf.InvalidCsrfTokenException;
import org.springframework.security.web.csrf.MissingCsrfTokenException;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Konfigurasi keamanan berbasis JWT pada cookie, menggantikan sesi login.
 *
 * <p>
 * Alurnya: form login dikirim ke {@code POST /login} yang ditangani controller
 * sendiri; bila kredensial benar dan email terverifikasi, server menerbitkan
 * token JWT dan menyimpannya di cookie HttpOnly. Setiap permintaan berikutnya
 * diperiksa oleh {@link JwtAuthenticationFilter} yang membangun kembali
 * konteks keamanan dari cookie itu. Session tidak menyimpan identitas login;
 * session kecil hanya dipakai untuk token CSRF dan flash message.
 *
 * <p>
 * Perlindungan CSRF tetap aktif. Token disimpan dalam session kecil yang hanya
 * dipakai untuk CSRF dan flash message; identitas login tetap berasal dari JWT.
 * Pendekatan ini lebih andal untuk form Thymeleaf daripada double-submit cookie,
 * terutama pada browser yang membatasi cookie JavaScript di localhost.
 *
 * <p>
 * {@code @EnableMethodSecurity} mengaktifkan {@code @PreAuthorize}, yang dipakai
 * membatasi posting jurnal dan penutupan periode hanya untuk peran manajer.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    /**
     * Nama cookie dibuat khusus aplikasi ini. Cookie tidak mengenal nomor port,
     * sehingga nama bawaan {@code XSRF-TOKEN} mudah tertimpa aplikasi Spring
     * lain yang sama-sama berjalan di localhost pada port berbeda.
     */
    public static final String PREFIKS_COOKIE_SESSION = "SIA_SESSION";

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final String namaCookieSession;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter,
            @Value("${server.port:8080}") String serverPort) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        // Cookie browser tidak mengenal port. Menambahkan port mencegah instance
        // pengembangan 8080, 8081, dan seterusnya saling menimpa session CSRF.
        this.namaCookieSession = PREFIKS_COOKIE_SESSION + "_"
                + serverPort.replaceAll("[^A-Za-z0-9]", "_");
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        HttpSessionCsrfTokenRepository csrfRepository = new HttpSessionCsrfTokenRepository();
        csrfRepository.setHeaderName("X-SIA-CSRF");
        csrfRepository.setParameterName("_csrf");

        http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/register", "/login", "/verifikasi-email", "/lupa-password",
                                "/atur-ulang-password", "/error", "/keamanan/**", "/css/**",
                                "/js/**", "/favicon.ico", "/favicon.svg", "/apple-touch-icon.png")
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, "/actuator/health/database").permitAll()
                        .anyRequest().authenticated())
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfRepository)
                        // Handler polos membaca token dari parameter form _csrf atau
                        // header X-SIA-CSRF tanpa representasi XOR tambahan.
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        // Logout bebas CSRF: klik keluar dari halaman yang sudah lama
                        // terbuka tidak boleh gagal hanya karena tokennya basi, dan
                        // "serangan" memaksa seseorang keluar tidak berbahaya.
                        .ignoringRequestMatchers(
                                AntPathRequestMatcher.antMatcher(HttpMethod.POST, "/logout"),
                                AntPathRequestMatcher.antMatcher(HttpMethod.GET, "/logout")))
                .sessionManagement(session -> session
                        // JWT tetap menjadi sumber autentikasi. IF_REQUIRED hanya
                        // mengizinkan session kecil untuk CSRF dan flash message.
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .addFilterBefore(jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(handling -> handling
                        .accessDeniedHandler((request, response, ex) -> {
                            // Filter CSRF berjalan sebelum controller, sehingga
                            // @ControllerAdvice tidak dapat menerjemahkan galat ini.
                            // Berikan halaman yang menjelaskan cara pulih, bukan
                            // Whitelabel 403 yang tidak membantu pengguna.
                            if (ex instanceof MissingCsrfTokenException) {
                                response.sendRedirect(tujuanCsrf(request, "hilang"));
                                return;
                            }
                            if (ex instanceof InvalidCsrfTokenException) {
                                response.sendRedirect(tujuanCsrf(request, "berubah"));
                                return;
                            }
                            response.sendRedirect("/keamanan/akses-ditolak");
                        })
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

    /**
     * Mengembalikan pengguna ke halaman asal form, bukan ke URL aksi POST.
     * Hanya path lokal yang diteruskan supaya parameter ini tidak dapat dipakai
     * sebagai pengalihan ke situs lain.
     */
    private static String tujuanCsrf(HttpServletRequest request, String alasan) {
        String referer = request.getHeader("Referer");
        if (referer == null || referer.isBlank()) {
            return "/keamanan/csrf-kadaluarsa?alasan=" + alasan;
        }
        try {
            String path = URI.create(referer).getRawPath();
            if (path != null && path.startsWith("/") && !path.startsWith("//")) {
                return "/keamanan/csrf-kadaluarsa?alasan=" + alasan
                        + "&kembali=" + URLEncoder.encode(path, StandardCharsets.UTF_8);
            }
        } catch (IllegalArgumentException ignored) {
            // Referer bukan URL yang valid; gunakan halaman pemulihan umum.
        }
        return "/keamanan/csrf-kadaluarsa?alasan=" + alasan;
    }

    /** Cookie session khusus per port agar beberapa instance lokal tidak tabrakan. */
    @Bean
    public WebServerFactoryCustomizer<TomcatServletWebServerFactory> sessionCookieCustomizer() {
        return factory -> {
            factory.getSession().getCookie().setName(namaCookieSession);
            factory.getSession().getCookie().setPath("/");
            factory.getSession().getCookie().setHttpOnly(true);
            factory.getSession().getCookie().setSameSite(SameSite.LAX);
        };
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration)
            throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }
}
