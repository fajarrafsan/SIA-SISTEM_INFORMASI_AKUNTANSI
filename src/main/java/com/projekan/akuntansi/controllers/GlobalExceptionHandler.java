package com.projekan.akuntansi.controllers;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;

import com.projekan.akuntansi.services.AkuntansiException;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Penerjemah galat menjadi pesan yang bisa ditindaklanjuti pengguna.
 *
 * <p>
 * Pelanggaran aturan akuntansi — jurnal tidak seimbang, periode sudah ditutup,
 * stok tidak cukup — bukan kerusakan sistem. Semuanya disajikan sebagai
 * penjelasan yang menyebut apa yang salah dan apa yang perlu diperbaiki.
 */
@ControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(AkuntansiException.class)
    public String tanganiAturanAkuntansi(AkuntansiException ex, Model model, HttpServletRequest request) {
        model.addAttribute("judul", "Transaksi tidak dapat diproses");
        model.addAttribute("pesan", ex.getMessage());
        model.addAttribute("kembali", request.getHeader("Referer"));
        return "pesan-galat";
    }

    @ExceptionHandler(AccessDeniedException.class)
    public String tanganiAksesDitolak(AccessDeniedException ex, Model model, HttpServletRequest request) {
        model.addAttribute("judul", "Akses ditolak");
        model.addAttribute("pesan", "Tindakan ini hanya boleh dilakukan oleh Manajer Keuangan. "
                + "Pemisahan wewenang ini disengaja: pihak yang mencatat jurnal bukan pihak yang mengesahkannya.");
        model.addAttribute("kembali", request.getHeader("Referer"));
        return "pesan-galat";
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public String tanganiArgumenTidakValid(IllegalArgumentException ex, Model model,
            HttpServletRequest request) {
        log.warn("Permintaan tidak valid pada {}: {}", request.getRequestURI(), ex.getMessage());
        model.addAttribute("judul", "Permintaan tidak valid");
        model.addAttribute("pesan", ex.getMessage());
        model.addAttribute("kembali", request.getHeader("Referer"));
        return "pesan-galat";
    }
}
