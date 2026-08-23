package com.projekan.penjualan.repository;


import java.time.LocalDate;
import java.util.List;


import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.penjualan.models.Jurnal;
import com.projekan.penjualan.models.User;

@Repository
public interface JurnalRepository extends JpaRepository<Jurnal, Long> {

    @Query("SELECT DISTINCT YEAR(j.tanggal) FROM Jurnal j ORDER BY YEAR(j.tanggal)")
    List<Integer> findDistinctYears();

    @Query("SELECT DISTINCT FUNCTION('MONTH', j.tanggal) AS angka, FUNCTION('MONTHNAME', j.tanggal) AS nama FROM Jurnal j ORDER BY angka")
    List<Object[]> findDistinctMonths();

    List<Jurnal> findByTanggal(LocalDate tanggal);

    @Query("SELECT j FROM Jurnal j WHERE YEAR(j.tanggal) = :year AND MONTH(j.tanggal) = :month")
    List<Jurnal> findByTanggalYearAndTanggalMonth(@Param("year") int year, @Param("month") int month);

    List<Jurnal> findAllJurnalByUser(User user);
    }
