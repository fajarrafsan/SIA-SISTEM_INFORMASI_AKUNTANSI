package com.projekan.akuntansi.controllers;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.InitBinder;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.dto.FakturForm;
import com.projekan.akuntansi.models.CaraBayar;
import com.projekan.akuntansi.models.FakturPenjualan;
import com.projekan.akuntansi.models.Pelanggan;
import com.projekan.akuntansi.models.Produk;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AkuntansiException;
import com.projekan.akuntansi.services.JurnalService;
import com.projekan.akuntansi.services.PenjualanService;
import com.projekan.akuntansi.services.PenjualanService.KodeMasterException;
import com.projekan.akuntansi.services.UserService;
import com.projekan.akuntansi.util.Uang;

import jakarta.validation.Valid;

/**
 * Siklus pendapatan.
 *
 * <p>
 * Menjawab judul proyek ini. Sebelumnya modul penjualan sama sekali tidak ada:
 * yang tersisa hanya beberapa halaman mati yang menunjuk ke model dan endpoint
 * yang tidak pernah dibuat.
 */
@Controller
@RequestMapping("/penjualan")
public class PenjualanController {

    private final PenjualanService penjualanService;
    private final JurnalService jurnalService;
    private final UserService userService;

    public PenjualanController(PenjualanService penjualanService, JurnalService jurnalService,
            UserService userService) {
        this.penjualanService = penjualanService;
        this.jurnalService = jurnalService;
        this.userService = userService;
    }

    // ------------------------------------------------------------------ faktur

    @GetMapping("/faktur")
    public String daftarFaktur(Model model) {
        User user = userService.pembukuanSaatIni();
        List<FakturPenjualan> fakturList = penjualanService.daftarFaktur(user);
        long jumlahTunai = fakturList.stream().filter(faktur -> faktur.getCaraBayar() == CaraBayar.TUNAI).count();
        long jumlahKredit = fakturList.stream().filter(faktur -> faktur.getCaraBayar() == CaraBayar.KREDIT).count();

        model.addAttribute("user", user);
        model.addAttribute("fakturList", fakturList);
        model.addAttribute("caraBayarList", CaraBayar.values());
        model.addAttribute("totalPenjualan", fakturList.stream()
                .map(FakturPenjualan::getTotal).reduce(Uang.NOL, Uang::tambah));
        model.addAttribute("jumlahTunai", jumlahTunai);
        model.addAttribute("jumlahKredit", jumlahKredit);
        return "faktur-list";
    }

    @GetMapping("/faktur/create")
    public String formFaktur(@RequestParam(name = "tanggal", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate tanggal, Model model) {
        FakturForm form = new FakturForm();
        form.setTanggal(tanggal == null ? LocalDate.now() : tanggal);
        siapkanFormFaktur(model, form);
        return "faktur-form";
    }

    @PostMapping("/faktur/create")
    public String simpanFaktur(@Valid @ModelAttribute("fakturForm") FakturForm form,
            BindingResult result, Model model, RedirectAttributes redirect) {

        User user = userService.pembukuanSaatIni();
        if (result.hasErrors()) {
            siapkanFormFaktur(model, form);
            return "faktur-form";
        }

        FakturPenjualan faktur;
        try {
            faktur = penjualanService.simpanFaktur(user, form);
        } catch (AkuntansiException e) {
            model.addAttribute("galat", e.getMessage());
            siapkanFormFaktur(model, form);
            return "faktur-form";
        }

        redirect.addFlashAttribute("sukses", String.format(
                "Faktur %s senilai %s tersimpan, dan jurnalnya (%s) dibuat otomatis.",
                faktur.getNomor(), Uang.rupiahRinci(faktur.getTotal()),
                faktur.getJurnal() != null ? faktur.getJurnal().getNoBukti() : "-"));

        return "redirect:/penjualan/faktur/" + faktur.getId();
    }

    /**
     * Rincian faktur beserta jurnal yang dibangkitkannya.
     *
     * <p>
     * Jurnalnya diambil terpisah lewat query yang sekaligus memuat baris dan
     * akunnya. Query faktur tidak bisa dipakai untuk itu: JPA menolak memuat dua
     * koleksi sekaligus dalam satu query, dan karena {@code open-in-view}
     * dimatikan, koleksi yang belum dimuat tidak bisa lagi diambil saat halaman
     * dirender.
     */
    @GetMapping("/faktur/{id}")
    public String rincianFaktur(@PathVariable Long id, Model model) {
        User user = userService.pembukuanSaatIni();
        FakturPenjualan faktur = penjualanService.ambilFaktur(user, id);

        model.addAttribute("faktur", faktur);
        if (faktur.isSudahDijurnal()) {
            model.addAttribute("jurnalFaktur",
                    jurnalService.ambilMilik(user, faktur.getJurnal().getId()));
        }
        model.addAttribute("user", user);
        return "faktur-detail";
    }

    private void siapkanFormFaktur(Model model, FakturForm form) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("fakturForm", form);
        model.addAttribute("pelangganList", penjualanService.daftarPelanggan(user));
        model.addAttribute("produkList", penjualanService.daftarProduk(user));
        model.addAttribute("caraBayarList", CaraBayar.values());
        model.addAttribute("user", user);
    }

    // -------------------------------------------------------- master pelanggan

    @InitBinder("pelanggan")
    void ikatFormPelanggan(WebDataBinder binder) {
        binder.setAllowedFields("kode", "nama", "telepon", "alamat");
    }

    @GetMapping("/pelanggan")
    public String daftarPelanggan(Model model) {
        model.addAttribute("pelanggan", new Pelanggan());
        return tampilkanPelanggan(model, userService.pembukuanSaatIni());
    }

    @PostMapping("/pelanggan")
    public String simpanPelanggan(@Valid @ModelAttribute("pelanggan") Pelanggan pelanggan,
            BindingResult result, Model model, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        if (result.hasErrors()) {
            return tampilkanPelanggan(model, user);
        }
        try {
            penjualanService.simpanPelanggan(user, pelanggan);
        } catch (KodeMasterException e) {
            result.rejectValue("kode", "kodePelanggan", e.getMessage());
            return tampilkanPelanggan(model, user);
        }
        redirect.addFlashAttribute("sukses", "Pelanggan " + pelanggan.getNama() + " berhasil ditambahkan.");
        return "redirect:/penjualan/pelanggan";
    }

    private String tampilkanPelanggan(Model model, User user) {
        model.addAttribute("user", user);
        model.addAttribute("pelangganList", penjualanService.daftarPelanggan(user));
        return "pelanggan";
    }

    // ----------------------------------------------------------- master produk

    @InitBinder("produk")
    void ikatFormProduk(WebDataBinder binder) {
        binder.setAllowedFields("kode", "nama", "satuan", "stok", "hargaJual", "hargaPokok");
    }

    @GetMapping("/produk")
    public String daftarProduk(Model model) {
        model.addAttribute("produk", new Produk());
        return tampilkanProduk(model, userService.pembukuanSaatIni());
    }

    @PostMapping("/produk")
    public String simpanProduk(@Valid @ModelAttribute("produk") Produk produk,
            BindingResult result, Model model, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        if (result.hasErrors()) {
            return tampilkanProduk(model, user);
        }
        try {
            penjualanService.simpanProduk(user, produk);
        } catch (KodeMasterException e) {
            result.rejectValue("kode", "kodeProduk", e.getMessage());
            return tampilkanProduk(model, user);
        }
        redirect.addFlashAttribute("sukses", "Produk " + produk.getNama() + " berhasil ditambahkan.");
        return "redirect:/penjualan/produk";
    }

    private String tampilkanProduk(Model model, User user) {
        List<Produk> produkList = penjualanService.daftarProduk(user);
        model.addAttribute("user", user);
        model.addAttribute("produkList", produkList);
        model.addAttribute("jumlahStokHabis", produkList.stream().filter(produk -> produk.getStok() <= 0).count());
        return "produk";
    }
}
