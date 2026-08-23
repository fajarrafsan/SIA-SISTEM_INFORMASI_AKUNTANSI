package com.projekan.akuntansi.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.User;

@Repository
public interface FakturPenjualanRepository extends JpaRepository<FakturPenjualan, Long> {

    @Query("""
            SELECT DISTINCT f FROM FakturPenjualan f
            LEFT JOIN FETCH f.items i
            LEFT JOIN FETCH i.produk
            LEFT JOIN FETCH f.pelanggan
            WHERE f.user.id = :userId
            ORDER BY f.tanggal DESC, f.id DESC
            """)
    List<FakturPenjualan> daftarMilikPengguna(@Param("userId") Long userId);

    @Query("""
            SELECT f FROM FakturPenjualan f
            LEFT JOIN FETCH f.items i
            LEFT JOIN FETCH i.produk
            LEFT JOIN FETCH f.pelanggan
            WHERE f.id = :id AND f.user.id = :userId
            """)
    Optional<FakturPenjualan> cariMilikPengguna(@Param("id") Long id, @Param("userId") Long userId);

    @Query("""
            SELECT MAX(f.nomor) FROM FakturPenjualan f
            WHERE f.user.id = :userId AND f.nomor LIKE CONCAT(:awalan, '%')
            """)
    String nomorTerakhir(@Param("userId") Long userId, @Param("awalan") String awalan);

    long countByUserAndTanggalBetween(User user, LocalDate dari, LocalDate sampai);
}
