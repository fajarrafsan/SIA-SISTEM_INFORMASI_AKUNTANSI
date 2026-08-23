package com.projekan.akuntansi.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Konfigurasi keamanan dan pengendalian akses.
 *
 * <p>
 * Perlindungan CSRF kini aktif kembali. Sebelumnya perlindungan itu dimatikan
 * sementara penghapusan data dilakukan lewat permintaan GET, sehingga data
 * pembukuan dapat diubah dari situs lain selama pengguna masih login. Seluruh
 * aksi yang mengubah data sekarang memakai POST, dan setiap form Thymeleaf
 * menyertakan token CSRF secara otomatis.
 *
 * <p>
 * {@code @EnableMethodSecurity} mengaktifkan {@code @PreAuthorize}, yang dipakai
 * membatasi posting jurnal dan penutupan periode hanya untuk peran manajer.
 */
@Configuration
@EnableMethodSecurity
public class securityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/register", "/login", "/css/**", "/js/**", "/favicon.ico",
                                "/favicon.svg", "/apple-touch-icon.png").permitAll()
                        .anyRequest().authenticated())
                .formLogin(form -> form
                        .loginPage("/login")
                        .defaultSuccessUrl("/dashboard", true)
                        .permitAll())
                .logout(logout -> logout
                        .logoutUrl("/logout")
                        .logoutSuccessUrl("/login?logout")
                        .permitAll());
        return http.build();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authenticationConfiguration)
            throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }
}
