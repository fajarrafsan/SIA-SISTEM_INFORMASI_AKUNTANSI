package com.projekan.akuntansi.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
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

    /**
     * Nomor terakhir pada satu awalan. Diurutkan menurut panjangnya dulu: sebagai
     * teks, "9999" lebih besar daripada "10000", sehingga {@code MAX} biasa akan
     * macet begitu satu bulan melewati 9.999 nomor.
     */
    @Query("""
            SELECT f.nomor FROM FakturPenjualan f
            WHERE f.user.id = :userId AND f.nomor LIKE CONCAT(:awalan, '%')
            ORDER BY LENGTH(f.nomor) DESC, f.nomor DESC
            LIMIT 1
            """)
    String nomorTerakhir(@Param("userId") Long userId, @Param("awalan") String awalan);

    long countByUserAndTanggalBetween(User user, LocalDate dari, LocalDate sampai);

    @Query("""
            SELECT DISTINCT f FROM FakturPenjualan f
            LEFT JOIN FETCH f.items i
            LEFT JOIN FETCH i.produk
            LEFT JOIN FETCH f.pelanggan
            WHERE f.user.id = :userId AND f.tanggal BETWEEN :dari AND :sampai
            ORDER BY f.tanggal DESC, f.id DESC
            """)
    List<FakturPenjualan> daftarRentang(@Param("userId") Long userId, @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai);

    /** Faktur pemilik sebuah jurnal, baik jurnal penjualannya maupun jurnal pembatalannya. */
    @Query("""
            SELECT f.id AS id, f.nomor AS nama FROM FakturPenjualan f
            WHERE f.user.id = :userId AND (f.jurnal.id = :jurnalId OR f.jurnalBatal.id = :jurnalId)
            """)
    Optional<PemilikJurnalRow> pemilikJurnal(@Param("userId") Long userId, @Param("jurnalId") Long jurnalId);

    /** Total faktur kredit yang masih berlaku untuk setiap pelanggan. */
    @Query("""
            SELECT f.pelanggan.id AS pelangganId, SUM(i.hargaJual * i.kuantitas) AS total,
                   MAX(f.tanggal) AS terakhir
            FROM FakturPenjualan f JOIN f.items i
            WHERE f.user.id = :userId
              AND f.caraBayar = com.projekan.akuntansi.models.CaraBayar.KREDIT
              AND f.dibatalkan = false
            GROUP BY f.pelanggan.id
            """)
    List<TotalPelangganRow> totalKreditPerPelanggan(@Param("userId") Long userId);

    @Query("""
            SELECT COALESCE(SUM(i.hargaJual * i.kuantitas), 0)
            FROM FakturPenjualan f JOIN f.items i
            WHERE f.user.id = :userId AND f.pelanggan.id = :pelangganId
              AND f.caraBayar = com.projekan.akuntansi.models.CaraBayar.KREDIT
              AND f.dibatalkan = false
            """)
    BigDecimal totalKreditPelanggan(@Param("userId") Long userId, @Param("pelangganId") Long pelangganId);

    /** Faktur kredit seorang pelanggan yang masih berlaku, untuk riwayat kasbonnya. */
    @Query("""
            SELECT DISTINCT f FROM FakturPenjualan f
            LEFT JOIN FETCH f.items i
            LEFT JOIN FETCH f.pelanggan
            WHERE f.user.id = :userId AND f.pelanggan.id = :pelangganId
              AND f.caraBayar = com.projekan.akuntansi.models.CaraBayar.KREDIT
              AND f.dibatalkan = false
            ORDER BY f.tanggal DESC, f.id DESC
            """)
    List<FakturPenjualan> daftarKreditPelanggan(@Param("userId") Long userId,
            @Param("pelangganId") Long pelangganId);

    /**
     * Id faktur yang nomornya, nomor tujuannya, pelanggannya, atau produknya
     * memuat kata yang dicari, terbaru lebih dulu. Kata dan angkanya sudah berupa
     * pola {@code LIKE} dengan {@code !} sebagai karakter lolos. Nama pelanggan
     * dan produk dicocokkan lewat subkueri yang dihitung satu kali, bukan sekali
     * untuk setiap faktur.
     */
    @Query("""
            SELECT f.id FROM FakturPenjualan f
            WHERE f.user.id = :userId
              AND (LOWER(f.nomor) LIKE :kata ESCAPE '!'
                OR LOWER(f.nomorTujuan) LIKE :kata ESCAPE '!'
                OR CAST(FUNCTION('regexp_replace', f.nomorTujuan, '[^0-9]', '', 'g') AS string) LIKE :angka
                OR f.pelanggan.id IN (SELECT p.id FROM Pelanggan p
                        WHERE p.user.id = :userId AND LOWER(p.nama) LIKE :kata ESCAPE '!')
                OR f.id IN (SELECT i.faktur.id FROM ItemFaktur i WHERE i.produk.id IN (
                        SELECT d.id FROM Produk d
                        WHERE d.user.id = :userId AND LOWER(d.nama) LIKE :kata ESCAPE '!')))
            ORDER BY f.tanggal DESC, f.id DESC
            """)
    List<Long> cariId(@Param("userId") Long userId, @Param("kata") String kata, @Param("angka") String angka,
            Pageable halaman);

    @Query("""
            SELECT DISTINCT f FROM FakturPenjualan f
            LEFT JOIN FETCH f.items i
            LEFT JOIN FETCH i.produk
            LEFT JOIN FETCH f.pelanggan
            WHERE f.id IN :id
            ORDER BY f.tanggal DESC, f.id DESC
            """)
    List<FakturPenjualan> daftarMenurutId(@Param("id") Collection<Long> id);
}
