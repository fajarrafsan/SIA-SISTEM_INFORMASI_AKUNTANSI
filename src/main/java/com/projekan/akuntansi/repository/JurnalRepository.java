package com.projekan.akuntansi.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.dto.JurnalRingkas;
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
            SELECT YEAR(j.tanggal) AS tahun, MONTH(j.tanggal) AS bulan, COUNT(j) AS jumlah,
                   SUM(CASE WHEN j.status = com.projekan.akuntansi.models.StatusJurnal.DRAFT THEN 1 ELSE 0 END) AS draf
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
            SELECT new com.projekan.akuntansi.dto.JurnalRingkas(j.id, j.tanggal, j.noBukti, j.keterangan,
                j.tipe, j.status, (SELECT SUM(b.nominal) FROM JurnalUmum b
                    WHERE b.jurnal = j AND b.jenisSaldo = com.projekan.akuntansi.models.JenisSaldo.DEBIT))
            FROM Jurnal j
            WHERE j.user = :user AND j.tanggal BETWEEN :dari AND :sampai
            ORDER BY j.tanggal DESC, j.id DESC
            """)
    List<JurnalRingkas> ringkasanJurnalTerbaru(@Param("user") User user,
            @Param("dari") LocalDate dari, @Param("sampai") LocalDate sampai, Pageable halaman);

    @Query("""
            SELECT j FROM Jurnal j
            LEFT JOIN FETCH j.baris b
            LEFT JOIN FETCH b.account
            WHERE j.id = :id AND j.user.id = :userId
            """)
    Optional<Jurnal> cariMilikPengguna(@Param("id") Long id, @Param("userId") Long userId);

    /**
     * Nomor terakhir pada satu awalan. Diurutkan menurut panjangnya dulu: sebagai
     * teks, "9999" lebih besar daripada "10000", sehingga {@code MAX} biasa akan
     * macet begitu satu bulan melewati 9.999 nomor.
     */
    @Query("""
            SELECT j.noBukti FROM Jurnal j
            WHERE j.user.id = :userId AND j.noBukti LIKE CONCAT(:awalan, '%')
            ORDER BY LENGTH(j.noBukti) DESC, j.noBukti DESC
            LIMIT 1
            """)
    String noBuktiTerakhir(@Param("userId") Long userId, @Param("awalan") String awalan);

    long countByUserAndTanggalBetween(User user, LocalDate dari, LocalDate sampai);

    long countByUserAndStatus(User user, StatusJurnal status);

    long countByUserAndStatusAndTanggalBetween(User user, StatusJurnal status, LocalDate dari, LocalDate sampai);

    boolean existsByUserAndTanggalBetweenAndTipe(User user, LocalDate dari, LocalDate sampai, TipeJurnal tipe);

    List<Jurnal> findByUserAndTanggalBetweenAndTipeOrderByTanggalAscIdAsc(
            User user, LocalDate dari, LocalDate sampai, TipeJurnal tipe);

    /** Pembalik dari satu jurnal. Data lama bisa punya lebih dari satu; yang pertama yang dipakai. */
    @Query("SELECT j FROM Jurnal j WHERE j.jurnalAsal.id = :jurnalId ORDER BY j.id ASC LIMIT 1")
    Optional<Jurnal> pembalikDari(@Param("jurnalId") Long jurnalId);

    /** Id jurnal yang sudah punya jurnal pembalik, yaitu yang sudah dibatalkan. */
    @Query("SELECT j.jurnalAsal.id FROM Jurnal j WHERE j.user.id = :userId AND j.jurnalAsal IS NOT NULL")
    List<Long> idJurnalDibalik(@Param("userId") Long userId);
}
