package com.projekan.penjualan.dto;

import java.time.LocalDate;

import com.projekan.penjualan.models.JenisSaldo;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class JurnalUmumDTO {
    private Long idJurnal;
    private LocalDate tanggal;
    private JenisSaldo jenisSaldo;
    private Double saldo;
    private Long accountId;
    private String namaAkun;
    private String noReff;
    private Long userId;
    private String username;
}
