package com.projekan.akuntansi.repository;

import java.math.BigDecimal;

/**
 * Hasil agregasi mutasi per akun.
 *
 * <p>
 * Sebelumnya neraca saldo menjalankan satu query untuk setiap akun di dalam
 * perulangan. Proyeksi ini memungkinkan seluruh saldo diambil dalam satu query
 * dengan {@code GROUP BY}, sekaligus membiarkan basis data yang menjumlahkan.
 */
public interface SaldoAkunRow {

    Long getAccountId();

    BigDecimal getTotalDebit();

    BigDecimal getTotalKredit();
}
