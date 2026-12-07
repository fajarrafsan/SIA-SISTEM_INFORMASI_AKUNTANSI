package com.projekan.akuntansi.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.projekan.akuntansi.models.StatusJurnal;
import com.projekan.akuntansi.models.TipeJurnal;

public record JurnalRingkas(Long id, LocalDate tanggal, String noBukti, String keterangan,
        TipeJurnal tipe, StatusJurnal status, BigDecimal totalDebit) {
}
