package com.projekan.akuntansi.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.TokenAturUlang;
import com.projekan.akuntansi.models.User;

@Repository
public interface TokenAturUlangRepository extends JpaRepository<TokenAturUlang, Long> {

    Optional<TokenAturUlang> findBySidik(String sidik);

    void deleteByUser(User user);
}
