package com.projekan.akuntansi.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.TokenVerifikasi;
import com.projekan.akuntansi.models.User;

@Repository
public interface TokenVerifikasiRepository extends JpaRepository<TokenVerifikasi, Long> {

    Optional<TokenVerifikasi> findByToken(String token);

    /** Membuang token lama sebelum menerbitkan yang baru saat kirim ulang. */
    void deleteByUser(User user);
}
