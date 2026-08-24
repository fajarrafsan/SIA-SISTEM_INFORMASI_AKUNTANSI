package com.projekan.akuntansi.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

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

    /**
     * Tujuan khusus ketika token CSRF form sudah tidak sama dengan session.
     * Kondisi ini bisa terjadi bila halaman terlalu lama terbuka, aplikasi
     * direstart saat form masih terbuka, atau cookie ditimpa aplikasi lokal
     * lain. Pengguna cukup memuat ulang form; datanya tidak pernah tersimpan
     * setengah jalan karena pemeriksaan terjadi sebelum controller dipanggil.
     */
    @GetMapping("/keamanan/csrf-kadaluarsa")
    public String csrfKadaluarsa(
            @RequestParam(value = "alasan", required = false) String alasan,
            @RequestParam(value = "kembali", required = false) String kembali,
            Model model) {
        model.addAttribute("judul", "Form perlu dimuat ulang");
        String penyebab = "hilang".equals(alasan)
                ? "Token keamanan tidak ikut terkirim dari form. "
                : "Token keamanan form sudah kedaluwarsa atau berubah. ";
        model.addAttribute("pesan", penyebab
                + "Kembali ke halaman sebelumnya, muat ulang halaman, lalu kirim kembali. "
                + "Tidak ada jurnal atau transaksi yang tersimpan sebagian.");
        model.addAttribute("kembali", kembali != null
                && kembali.startsWith("/") && !kembali.startsWith("//")
                        ? kembali
                        : "/dashboard");
        return "pesan-galat";
    }

    /** Halaman ramah pengguna untuk penolakan wewenang di lapisan keamanan. */
    @GetMapping("/keamanan/akses-ditolak")
    public String aksesDitolak(Model model) {
        model.addAttribute("judul", "Akses ditolak");
        model.addAttribute("pesan", "Akun Anda tidak memiliki wewenang untuk tindakan ini. "
                + "Hubungi Manajer Keuangan bila tindakan tersebut perlu disahkan.");
        model.addAttribute("kembali", "/dashboard");
        return "pesan-galat";
    }
}
