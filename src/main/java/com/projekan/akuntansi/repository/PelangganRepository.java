package com.projekan.akuntansi.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.User;

@Repository
public interface PelangganRepository extends JpaRepository<Pelanggan, Long> {

    List<Pelanggan> findByUserOrderByKodeAsc(User user);

    boolean existsByUserAndKode(User user, String kode);

    java.util.Optional<Pelanggan> findByUserAndKode(User user, String kode);

    long countByUser(User user);
}
