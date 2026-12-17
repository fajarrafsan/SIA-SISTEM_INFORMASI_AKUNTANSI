package com.projekan.akuntansi.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.PembayaranPiutang;

@Repository
public interface PembayaranPiutangRepository extends JpaRepository<PembayaranPiutang, Long> {

    /** Total pembayaran yang tidak dibatalkan untuk setiap pelanggan. */
    @Query("""
            SELECT p.pelanggan.id AS pelangganId, SUM(p.jumlah) AS total, MAX(p.tanggal) AS terakhir
            FROM PembayaranPiutang p
            WHERE p.user.id = :userId AND p.dibatalkan = false
            GROUP BY p.pelanggan.id
            """)
    List<TotalPelangganRow> totalBayarPerPelanggan(@Param("userId") Long userId);

    @Query("""
            SELECT COALESCE(SUM(p.jumlah), 0) FROM PembayaranPiutang p
            WHERE p.user.id = :userId AND p.pelanggan.id = :pelangganId AND p.dibatalkan = false
            """)
    BigDecimal totalBayarPelanggan(@Param("userId") Long userId, @Param("pelangganId") Long pelangganId);

    @Query("""
            SELECT p FROM PembayaranPiutang p
            JOIN FETCH p.pelanggan
            WHERE p.id = :id AND p.user.id = :userId
            """)
    Optional<PembayaranPiutang> cariMilikPengguna(@Param("id") Long id, @Param("userId") Long userId);

    /** Pelanggan pemilik jurnal pembayaran ini, atau jurnal pembatalan pembayarannya. */
    @Query("""
            SELECT p.pelanggan.id AS id, p.pelanggan.nama AS nama FROM PembayaranPiutang p
            WHERE p.user.id = :userId AND (p.jurnal.id = :jurnalId OR p.jurnalBatal.id = :jurnalId)
            """)
    Optional<PemilikJurnalRow> pemilikJurnal(@Param("userId") Long userId, @Param("jurnalId") Long jurnalId);

    /** Seluruh pembayaran seorang pelanggan, termasuk yang dibatalkan, untuk riwayatnya. */
    @Query("""
            SELECT p FROM PembayaranPiutang p
            JOIN FETCH p.pelanggan
            LEFT JOIN FETCH p.jurnal
            WHERE p.user.id = :userId AND p.pelanggan.id = :pelangganId
            ORDER BY p.tanggal DESC, p.id DESC
            """)
    List<PembayaranPiutang> daftarPelanggan(@Param("userId") Long userId, @Param("pelangganId") Long pelangganId);

    @Query("""
            SELECT p FROM PembayaranPiutang p
            JOIN FETCH p.pelanggan
            WHERE p.user.id = :userId AND p.dibatalkan = false AND p.tanggal BETWEEN :dari AND :sampai
            ORDER BY p.tanggal DESC, p.id DESC
            """)
    List<PembayaranPiutang> daftarRentang(@Param("userId") Long userId, @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai);
}
