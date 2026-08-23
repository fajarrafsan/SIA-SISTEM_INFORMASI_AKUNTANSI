package com.projekan.penjualan.repository;

import java.util.List;
import java.util.Map;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.penjualan.dto.JurnalUmumDTO;
import com.projekan.penjualan.models.JurnalUmum;


@Repository
public interface JurnalUmumRepository extends JpaRepository<JurnalUmum, Long> {

        @Query(value = "SELECT ju.* FROM jurnal_umum ju " +
                        "JOIN jurnal j ON ju.id_jurnal = j.id " +
                        "WHERE YEAR(j.tanggal) = :year AND MONTH(j.tanggal) = :month", nativeQuery = true)
        List<JurnalUmum> findByTanggalYearAndTanggalMonth(@Param("year") int year, @Param("month") int month);

        @Query(value = "SELECT j.id AS id_jurnal, j.tanggal, ju.jenis_saldo, ju.saldo, ju.account_id, " +
                        "a.keterangan AS nama_akun, a.no_reff, u.id AS user_id, u.username " +
                        "FROM jurnal AS j " +
                        "JOIN jurnal_umum AS ju ON j.id = ju.id_jurnal " +
                        "JOIN account AS a ON ju.account_id = a.id " +
                        "JOIN user AS u ON j.user_id = u.id " +
                        "WHERE MONTH(j.tanggal) = :month AND YEAR(j.tanggal) = :year " +
                        "ORDER BY j.tanggal, ju.jenis_saldo", nativeQuery = true)
        List<Map<String, Object>> findByMonthAndYear(@Param("month") int month, @Param("year") int year);

        @Query("SELECT new com.projekan.penjualan.dto.JurnalUmumDTO(j.id, j.tanggal, ju.jenisSaldo, ju.saldo, ju.account.id, a.keterangan, a.noReff, u.id, u.username) "
                        +
                        "FROM Jurnal j " +
                        "JOIN j.jurnalUmum ju " +
                        "JOIN ju.account a " +
                        "JOIN j.user u " +
                        "WHERE ju.account.id = :accountId " +
                        "AND FUNCTION('MONTH', j.tanggal) = :bulan " +
                        "AND FUNCTION('YEAR', j.tanggal) = :tahun " +
                        "ORDER BY j.tanggal, ju.jenisSaldo")
        List<JurnalUmumDTO> findByAccountIdAndMonthAndYear(@Param("accountId") Long accountId,
                        @Param("bulan") int bulan,
                        @Param("tahun") int tahun);

        @Query("SELECT new com.projekan.penjualan.dto.JurnalUmumDTO(j.id, j.tanggal, ju.jenisSaldo, ju.saldo, ju.account.id, a.keterangan, a.noReff, u.id, u.username) "
                        + "FROM Jurnal j "
                        + "JOIN j.jurnalUmum ju "
                        + "JOIN ju.account a "
                        + "JOIN j.user u "
                        + "WHERE ju.account.id = :accountId "
                        + "AND FUNCTION('MONTH', j.tanggal) = :bulan "
                        + "AND FUNCTION('YEAR', j.tanggal) = :tahun "
                        + "AND u.id = :userId "
                        + "ORDER BY j.tanggal, ju.jenisSaldo")
        List<JurnalUmumDTO> findByAccountIdAndMonthAndYearAndUserId(
                        @Param("accountId") Long accountId,
                        @Param("bulan") int bulan,
                        @Param("tahun") int tahun,
                        @Param("userId") Long userId);

                        @Query(value = "SELECT ju.* FROM jurnal_umum ju " +
                        "JOIN jurnal j ON ju.id_jurnal = j.id " +
                        "JOIN account a ON a.id = ju.account_id " +
                        "WHERE YEAR(j.tanggal) = :year " +
                        "AND MONTH(j.tanggal) = :month " +
                        "AND j.user_id = :userId " +
                        "AND a.user_id = :userId ", 
                nativeQuery = true)
         List<JurnalUmum> findByTanggalYearAndTanggalMonthAndUserId(@Param("month") int month,
                                                                    @Param("year") int year,
                                                                    @Param("userId") Long userId);
         

}
