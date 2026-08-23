package com.projekan.akuntansi.controllers;

import java.time.LocalDate;
import java.time.Month;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Component;
import org.springframework.ui.Model;

import com.projekan.akuntansi.dto.PeriodeOption;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.JurnalService;

/**
 * Pengisi daftar periode untuk dropdown dan halaman arsip.
 *
 * <p>
 * Blok penyusun daftar bulan dan tahun ini sebelumnya disalin utuh di empat
 * controller, masing-masing sekitar lima puluh baris, sehingga setiap perbaikan
 * harus dikerjakan empat kali. Sekarang hanya ada di satu tempat.
 */
@Component
public class KonteksPeriode {

    private final JurnalService jurnalService;

    public KonteksPeriode(JurnalService jurnalService) {
        this.jurnalService = jurnalService;
    }

    public List<PeriodeOption> daftar(User user) {
        return jurnalService.daftarPeriode(user);
    }

    /** Mengisi model dengan daftar periode dan periode yang sedang dipilih. */
    public void isi(Model model, User user, Integer tahun, Integer bulan) {
        List<PeriodeOption> periode = daftar(user);
        model.addAttribute("daftarPeriode", periode);
        model.addAttribute("selectedTahun", tahun);
        model.addAttribute("selectedBulan", bulan);

        if (tahun != null && bulan != null) {
            model.addAttribute("namaBulan", namaBulan(bulan));
            model.addAttribute("labelPeriode", namaBulan(bulan) + " " + tahun);
        }
    }

    public static String namaBulan(int bulan) {
        return Month.of(bulan).getDisplayName(TextStyle.FULL, new Locale("id", "ID"));
    }

    /**
     * Periode yang ditampilkan bila pengguna belum memilih: periode terbaru yang
     * sudah punya jurnal, atau bulan berjalan bila pembukuan masih kosong.
     */
    public int[] periodeBawaan(User user) {
        List<PeriodeOption> periode = daftar(user);
        if (!periode.isEmpty()) {
            PeriodeOption terbaru = periode.get(0);
            return new int[] { terbaru.getTahun(), terbaru.getBulan() };
        }
        LocalDate hariIni = LocalDate.now();
        return new int[] { hariIni.getYear(), hariIni.getMonthValue() };
    }
}
