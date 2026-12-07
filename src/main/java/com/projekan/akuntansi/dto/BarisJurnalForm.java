package com.projekan.akuntansi.dto;

import java.math.BigDecimal;

import com.projekan.akuntansi.models.JenisSaldo;

import jakarta.validation.constraints.AssertFalse;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Satu baris pada form entri jurnal.
 *
 * <p>
 * Form mengirim sekumpulan baris sekaligus, bukan satu baris per submit,
 * sehingga sebuah transaksi dapat divalidasi keseimbangannya sebelum apa pun
 * disimpan.
 */
@Getter
@Setter
@NoArgsConstructor
public class BarisJurnalForm {

    private Long accountId;

    private JenisSaldo jenisSaldo;

    private BigDecimal nominal;

    public BarisJurnalForm(Long accountId, JenisSaldo jenisSaldo, BigDecimal nominal) {
        this.accountId = accountId;
        this.jenisSaldo = jenisSaldo;
        this.nominal = nominal;
    }

    /**
     * Baris dianggap kosong bila pengguna tidak mengisi apa pun. Baris kosong
     * diabaikan diam-diam agar pengguna boleh menyisakan baris cadangan pada form.
     */
    public boolean isKosong() {
        return accountId == null && jenisSaldo == null
                && (nominal == null || nominal.signum() == 0);
    }

    /** Baris yang sebagian terisi; ini kesalahan pengisian, bukan baris kosong. */
    @AssertFalse(message = "Lengkapi akun, posisi, dan nominal yang lebih dari Rp0.")
    public boolean isTidakLengkap() {
        return !isKosong() && (accountId == null || jenisSaldo == null
                || nominal == null || nominal.signum() <= 0);
    }
}
