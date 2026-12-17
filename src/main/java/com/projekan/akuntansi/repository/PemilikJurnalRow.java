package com.projekan.akuntansi.repository;

/** Catatan yang memiliki sebuah jurnal: id untuk tautannya dan namanya. */
public interface PemilikJurnalRow {

    Long getId();

    String getNama();
}
