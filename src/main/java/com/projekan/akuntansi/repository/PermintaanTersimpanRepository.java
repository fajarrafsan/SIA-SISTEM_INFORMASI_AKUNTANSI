package com.projekan.akuntansi.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.PermintaanTersimpan;
import com.projekan.akuntansi.models.User;

@Repository
public interface PermintaanTersimpanRepository extends JpaRepository<PermintaanTersimpan, Long> {

    Optional<PermintaanTersimpan> findByUserAndKunci(User user, String kunci);
}
