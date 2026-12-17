package com.projekan.akuntansi.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.JenisSaldo;
import com.projekan.akuntansi.models.JurnalUmum;
import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TipeJurnal;

@Repository
public interface JurnalUmumRepository extends JpaRepository<JurnalUmum, Long> {

    /**
     * Menjumlahkan mutasi setiap akun sampai dengan tanggal tertentu, tanpa batas
     * bawah. Dipakai untuk menghitung saldo awal periode, yaitu akumulasi seluruh
     * mutasi sebelum periode berjalan dimulai.
     */
    @Query("""
            SELECT ju.account.id AS accountId,
                   COALESCE(SUM(CASE WHEN ju.jenisSaldo = :debit THEN ju.nominal ELSE 0 END), 0) AS totalDebit,
                   COALESCE(SUM(CASE WHEN ju.jenisSaldo = :kredit THEN ju.nominal ELSE 0 END), 0) AS totalKredit
            FROM JurnalUmum ju
            JOIN ju.jurnal j
            WHERE j.user.id = :userId
              AND j.status = :status
              AND j.tipe IN :tipeJurnal
              AND j.tanggal <= :sampai
            GROUP BY ju.account.id
            """)
    List<SaldoAkunRow> ringkasSaldoSampai(@Param("userId") Long userId,
            @Param("status") StatusJurnal status,
            @Param("tipeJurnal") Collection<TipeJurnal> tipeJurnal,
            @Param("sampai") LocalDate sampai,
            @Param("debit") JenisSaldo debit,
            @Param("kredit") JenisSaldo kredit);

    /** Menjumlahkan mutasi setiap akun dalam satu rentang tanggal. */
    @Query("""
            SELECT ju.account.id AS accountId,
                   COALESCE(SUM(CASE WHEN ju.jenisSaldo = :debit THEN ju.nominal ELSE 0 END), 0) AS totalDebit,
                   COALESCE(SUM(CASE WHEN ju.jenisSaldo = :kredit THEN ju.nominal ELSE 0 END), 0) AS totalKredit
            FROM JurnalUmum ju
            JOIN ju.jurnal j
            WHERE j.user.id = :userId
              AND j.status = :status
              AND j.tipe IN :tipeJurnal
              AND j.tanggal BETWEEN :dari AND :sampai
            GROUP BY ju.account.id
            """)
    List<SaldoAkunRow> ringkasSaldoRentang(@Param("userId") Long userId,
            @Param("status") StatusJurnal status,
            @Param("tipeJurnal") Collection<TipeJurnal> tipeJurnal,
            @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai,
            @Param("debit") JenisSaldo debit,
            @Param("kredit") JenisSaldo kredit);

    /** Baris buku besar satu akun untuk satu rentang, sudah terurut kronologis. */
    @Query("""
            SELECT ju FROM JurnalUmum ju
            JOIN FETCH ju.jurnal j
            WHERE ju.account.id = :accountId
              AND j.user.id = :userId
              AND j.status = :status
              AND j.tipe IN :tipeJurnal
              AND j.tanggal BETWEEN :dari AND :sampai
            ORDER BY j.tanggal ASC, j.id ASC, ju.id ASC
            """)
    List<JurnalUmum> barisBukuBesar(@Param("userId") Long userId,
            @Param("accountId") Long accountId,
            @Param("status") StatusJurnal status,
            @Param("tipeJurnal") Collection<TipeJurnal> tipeJurnal,
            @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai);

    /** Mutasi terbaru satu akun, yang paling baru lebih dulu. */
    @Query("""
            SELECT ju FROM JurnalUmum ju
            JOIN FETCH ju.jurnal j
            WHERE ju.account.id = :accountId AND j.user.id = :userId AND j.status = :status
            ORDER BY j.tanggal DESC, j.id DESC, ju.id DESC
            """)
    List<JurnalUmum> barisTerbaru(@Param("userId") Long userId, @Param("accountId") Long accountId,
            @Param("status") StatusJurnal status, Pageable halaman);

    /** Total debit dikurangi total kredit satu akun sejak awal pembukuan. */
    @Query("""
            SELECT COALESCE(SUM(CASE WHEN ju.jenisSaldo = com.projekan.akuntansi.models.JenisSaldo.DEBIT
                                     THEN ju.nominal ELSE -ju.nominal END), 0)
            FROM JurnalUmum ju JOIN ju.jurnal j
            WHERE ju.account.id = :accountId AND j.user.id = :userId AND j.status = :status
            """)
    BigDecimal saldoDebitAkun(@Param("userId") Long userId, @Param("accountId") Long accountId,
            @Param("status") StatusJurnal status);

    /**
     * Akun yang sudah pernah dipakai mencatat tidak boleh dihapus, agar riwayat
     * pembukuannya tetap dapat ditelusuri.
     */
    boolean existsByAccount(Account account);

    /**
     * Baris akun bertipe tertentu (dipakai untuk beban operasional) pada jurnal
     * umum yang sudah diposting dalam satu rentang, kecuali satu nomor akun
     * (harga pokok penjualan, yang bukan pengeluaran kas).
     */
    @Query("""
            SELECT ju FROM JurnalUmum ju
            JOIN FETCH ju.jurnal j
            JOIN FETCH ju.account a
            WHERE j.user.id = :userId
              AND j.status = :status
              AND j.tipe = :tipe
              AND a.tipeAkun = :tipeAkun
              AND a.noReff NOT IN :kecuali
              AND j.tanggal BETWEEN :dari AND :sampai
            ORDER BY j.tanggal DESC, j.id DESC, ju.id ASC
            """)
    List<JurnalUmum> barisAkunBertipe(@Param("userId") Long userId,
            @Param("status") StatusJurnal status,
            @Param("tipe") TipeJurnal tipe,
            @Param("tipeAkun") com.projekan.akuntansi.models.TipeAkun tipeAkun,
            @Param("kecuali") Collection<String> kecuali,
            @Param("dari") LocalDate dari,
            @Param("sampai") LocalDate sampai);
}
