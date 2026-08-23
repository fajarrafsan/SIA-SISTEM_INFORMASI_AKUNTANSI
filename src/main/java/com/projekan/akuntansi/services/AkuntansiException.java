package com.projekan.akuntansi.services;

/**
 * Pelanggaran aturan akuntansi atau aturan bisnis.
 *
 * <p>
 * Dibedakan dari kesalahan teknis supaya dapat disajikan kepada pengguna
 * sebagai pesan yang menjelaskan apa yang salah dan apa yang harus diperbaiki,
 * bukan sebagai halaman galat sistem.
 */
public class AkuntansiException extends RuntimeException {

    public AkuntansiException(String message) {
        super(message);
    }
}
