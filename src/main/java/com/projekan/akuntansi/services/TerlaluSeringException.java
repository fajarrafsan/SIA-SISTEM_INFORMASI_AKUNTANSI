package com.projekan.akuntansi.services;

/** Permintaan ditolak karena terlalu banyak percobaan dalam waktu singkat. */
public class TerlaluSeringException extends AkuntansiException {

    private final long tungguDetik;

    public TerlaluSeringException(long tungguDetik) {
        super("Terlalu banyak percobaan. Coba lagi dalam " + menit(tungguDetik) + " menit.");
        this.tungguDetik = tungguDetik;
    }

    public long getTungguDetik() {
        return tungguDetik;
    }

    private static long menit(long detik) {
        return Math.max(1, (detik + 59) / 60);
    }
}
