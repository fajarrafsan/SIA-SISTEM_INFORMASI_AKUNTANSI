package com.projekan.akuntansi.config;

import java.util.Optional;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Mengaktifkan jejak audit otomatis pada entitas pembukuan.
 *
 * <p>
 * Sistem akuntansi harus bisa menjawab siapa mencatat apa dan kapan. Dengan
 * konfigurasi ini, setiap jurnal dan faktur mencatat sendiri waktu pembuatan,
 * waktu perubahan terakhir, dan nama pengguna yang membuatnya — tanpa perlu
 * diisi manual di setiap tempat penyimpanan.
 */
@Configuration
@EnableJpaAuditing(auditorAwareRef = "auditorAware")
public class JpaAuditingConfig {

    @Bean
    public AuditorAware<String> auditorAware() {
        return () -> {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication == null || !authentication.isAuthenticated()
                    || "anonymousUser".equals(authentication.getPrincipal())) {
                return Optional.of("sistem");
            }
            return Optional.of(authentication.getName());
        };
    }
}
