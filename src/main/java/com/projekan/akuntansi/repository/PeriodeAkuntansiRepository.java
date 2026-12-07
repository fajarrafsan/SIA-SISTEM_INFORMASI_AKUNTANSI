package com.projekan.akuntansi.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.PeriodeAkuntansi;
import com.projekan.akuntansi.models.User;

import jakarta.persistence.LockModeType;

@Repository
public interface PeriodeAkuntansiRepository extends JpaRepository<PeriodeAkuntansi, Long> {

    Optional<PeriodeAkuntansi> findByUserAndTahunAndBulan(User user, int tahun, int bulan);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PeriodeAkuntansi p WHERE p.user = :user AND p.tahun = :tahun AND p.bulan = :bulan")
    Optional<PeriodeAkuntansi> kunciUntukPerubahan(@Param("user") User user, @Param("tahun") int tahun,
            @Param("bulan") int bulan);

    List<PeriodeAkuntansi> findByUserOrderByTahunDescBulanDesc(User user);
}
