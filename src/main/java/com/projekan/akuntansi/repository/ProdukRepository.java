package com.projekan.akuntansi.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.User;

@Repository
public interface ProdukRepository extends JpaRepository<Produk, Long> {

    List<Produk> findByUserOrderByKodeAsc(User user);

    boolean existsByUserAndKode(User user, String kode);

    long countByUser(User user);
}
