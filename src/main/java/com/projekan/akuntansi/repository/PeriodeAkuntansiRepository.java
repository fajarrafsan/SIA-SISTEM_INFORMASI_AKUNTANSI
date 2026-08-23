package com.projekan.akuntansi.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.PeriodeAkuntansi;
import com.projekan.akuntansi.models.User;

@Repository
public interface PeriodeAkuntansiRepository extends JpaRepository<PeriodeAkuntansi, Long> {

    Optional<PeriodeAkuntansi> findByUserAndTahunAndBulan(User user, int tahun, int bulan);

    List<PeriodeAkuntansi> findByUserOrderByTahunDescBulanDesc(User user);
}
