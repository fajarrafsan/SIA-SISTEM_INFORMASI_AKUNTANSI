package com.projekan.akuntansi.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.KoreksiStok;

@Repository
public interface KoreksiStokRepository extends JpaRepository<KoreksiStok, Long> {

    @Query("""
            SELECT k FROM KoreksiStok k
            WHERE k.user.id = :userId AND k.produk.id = :produkId
            ORDER BY k.id DESC
            """)
    List<KoreksiStok> terbaru(@Param("userId") Long userId, @Param("produkId") Long produkId, Pageable halaman);

    /**
     * Rugi bersih dari stok yang berkurang, dikurangi barang yang ternyata ada.
     * Salah catat tidak dihitung karena barangnya memang tidak pernah ada.
     */
    @Query("""
            SELECT COALESCE(SUM(CASE WHEN k.stokBaru < k.stokLama THEN k.nilai ELSE -k.nilai END), 0)
            FROM KoreksiStok k
            WHERE k.user.id = :userId AND k.tanggal BETWEEN :dari AND :sampai
              AND k.alasan <> com.projekan.akuntansi.models.AlasanKoreksi.SALAH_CATAT
            """)
    BigDecimal kerugian(@Param("userId") Long userId, @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai);

    /** Produk pemilik jurnal koreksi ini. */
    @Query("""
            SELECT k.produk.id AS id, k.produk.nama AS nama FROM KoreksiStok k
            WHERE k.user.id = :userId AND k.jurnal.id = :jurnalId
            """)
    Optional<PemilikJurnalRow> pemilikJurnal(@Param("userId") Long userId, @Param("jurnalId") Long jurnalId);
}
