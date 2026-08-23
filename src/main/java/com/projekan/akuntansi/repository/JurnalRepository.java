package com.projekan.akuntansi.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Jurnal;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TipeJurnal;
import com.projekan.akuntansi.models.User;

@Repository
public interface JurnalRepository extends JpaRepository<Jurnal, Long> {

    /**
     * Daftar periode yang dimiliki pengguna, beserta jumlah jurnalnya.
     *
     * <p>
     * Query lama membaca seluruh tabel tanpa syarat pengguna, sehingga dropdown
     * periode memperlihatkan bulan milik pengguna lain.
     */
    @Query("""
            SELECT YEAR(j.tanggal) AS tahun, MONTH(j.tanggal) AS bulan, COUNT(j) AS jumlah
            FROM Jurnal j
            WHERE j.user.id = :userId
            GROUP BY YEAR(j.tanggal), MONTH(j.tanggal)
            ORDER BY YEAR(j.tanggal) DESC, MONTH(j.tanggal) DESC
            """)
    List<Object[]> ringkasPeriode(@Param("userId") Long userId);

    @Query("""
            SELECT DISTINCT j FROM Jurnal j
            LEFT JOIN FETCH j.baris b
            LEFT JOIN FETCH b.account
            WHERE j.user.id = :userId
              AND j.tanggal BETWEEN :dari AND :sampai
              AND j.tipe IN :tipeJurnal
            ORDER BY j.tanggal ASC, j.id ASC
            """)
    List<Jurnal> cariPeriode(@Param("userId") Long userId,
            @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai,
            @Param("tipeJurnal") Collection<TipeJurnal> tipeJurnal);

    @Query("""
            SELECT j FROM Jurnal j
            LEFT JOIN FETCH j.baris b
            LEFT JOIN FETCH b.account
            WHERE j.id = :id AND j.user.id = :userId
            """)
    Optional<Jurnal> cariMilikPengguna(@Param("id") Long id, @Param("userId") Long userId);

    /** Nomor bukti terakhir pada satu awalan, dipakai membuat nomor berikutnya. */
    @Query("""
            SELECT MAX(j.noBukti) FROM Jurnal j
            WHERE j.user.id = :userId AND j.noBukti LIKE CONCAT(:awalan, '%')
            """)
    String noBuktiTerakhir(@Param("userId") Long userId, @Param("awalan") String awalan);

    long countByUserAndTanggalBetween(User user, LocalDate dari, LocalDate sampai);

    long countByUserAndStatus(User user, StatusJurnal status);

    boolean existsByUserAndTanggalBetweenAndTipe(User user, LocalDate dari, LocalDate sampai, TipeJurnal tipe);

    List<Jurnal> findByUserAndTanggalBetweenAndTipeOrderByTanggalAscIdAsc(
            User user, LocalDate dari, LocalDate sampai, TipeJurnal tipe);
}
