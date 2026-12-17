package com.projekan.akuntansi.repository;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Jumlah kasbon atau pembayaran satu pelanggan, dijumlahkan oleh basis data. */
public interface TotalPelangganRow {

    Long getPelangganId();

    BigDecimal getTotal();

    LocalDate getTerakhir();
}
