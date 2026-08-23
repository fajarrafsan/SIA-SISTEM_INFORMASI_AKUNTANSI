package com.projekan.akuntansi.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Pengalih menu lama.
 *
 * <p>
 * Beberapa halaman masih menautkan alamat versi sebelumnya. Alih-alih membiarkan
 * tautan itu berujung galat, keduanya diarahkan ke halaman penggantinya.
 */
@Controller
public class ErrorController {

    @GetMapping("/laba-rugi/show")
    public String labaRugiLama() {
        return "redirect:/laporan/show";
    }

    @GetMapping("/costum-error")
    public String halamanGalat(Model model) {
        model.addAttribute("judul", "Terjadi kesalahan");
        model.addAttribute("pesan", "Sistem mengalami gangguan saat memproses permintaan Anda.");
        return "pesan-galat";
    }
}
