package com.projekan.penjualan.controllers;

import java.text.DecimalFormat;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.JenisSaldo;
import com.projekan.penjualan.models.Jurnal;
import com.projekan.penjualan.models.JurnalUmum;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.services.AccountService;
import com.projekan.penjualan.services.JurnalService;
import com.projekan.penjualan.services.UserService;

@Controller
public class JurnalUmumController {

    @Autowired
    JurnalService jurnalService;
    @Autowired
    AccountService accountService;

    @Autowired
    UserService userService;

    @GetMapping("/jurnal-umum/{tahun}/{bulan}")
    public String showJurnalUmumDetail(@PathVariable("tahun") int tahun,
            @PathVariable("bulan") int bulan,
            Model model) {
        
        List<JurnalUmum> jurnalUmums = jurnalService.getJurnalByMonthAndYearAndUser(bulan, tahun);
        System.out.println("jurna;"+jurnalUmums);
        
        jurnalUmums.sort(Comparator.comparing(j -> j.getJurnal().getTanggal()));

        Map<LocalDate, List<JurnalUmum>> jurnalGroupedByDate = new LinkedHashMap<>();
        for (JurnalUmum jurnalUmum : jurnalUmums) {
            LocalDate tanggal = jurnalUmum.getJurnal().getTanggal();
            jurnalGroupedByDate
                    .computeIfAbsent(tanggal, k -> new ArrayList<>())
                    .add(jurnalUmum);
        }

        model.addAttribute("jurnalUmums", jurnalUmums);
        List<Jurnal> jurnals = jurnalService.getJurnalsByBulanAndTahun(bulan, tahun);
        jurnals.forEach(jurnal -> {
            jurnal.getJurnalUmum().size(); // Inisialisasi jurnalUmum jika lazy
        });

        // jurnalService.validateJurnalBalance(jurnalUmums);

        double totalDebit = jurnalUmums.stream()
                .filter(ju -> ju.getJenisSaldo() == JenisSaldo.DEBIT)
                .mapToDouble(JurnalUmum::getSaldo)
                .sum();

        double totalKredit = jurnalUmums.stream()
                .filter(ju -> ju.getJenisSaldo() == JenisSaldo.KREDIT)
                .mapToDouble(JurnalUmum::getSaldo)
                .sum();

        String formattedTotalDebit = formatRupiah(totalDebit);
        String formattedTotalKredit = formatRupiah(totalKredit);

        boolean isBalanced = totalDebit == totalKredit;
        model.addAttribute("jurnalGroupedByDate", jurnalGroupedByDate);
        model.addAttribute("jurnalUmums", jurnalUmums);
        model.addAttribute("selectedTahun", tahun);
        model.addAttribute("selectedBulan", bulan);
        model.addAttribute("isBalanced", isBalanced); // Status balance
        model.addAttribute("totalDebit", formattedTotalDebit); // Total Debit yang diformat
        model.addAttribute("totalKredit", formattedTotalKredit); // Total Kredit
        model.addAttribute("jurnals", jurnals);
        model.addAttribute("selectedTahun", tahun);
        model.addAttribute("selectedBulan", bulan);
        return "show-jurnal-umum";
    }

    private String formatRupiah(double value) {
        NumberFormat formatter = NumberFormat.getCurrencyInstance(new Locale("id", "ID"));
        return formatter.format(value).replace("Rp", "Rp.").replace(",00", "");
    }

    @GetMapping("/laba-rugi/show")
    public String getAllJurnal(
            @RequestParam(value = "bulan", required = false) Integer selectedBulan,
            @RequestParam(value = "tahun", required = false) Integer selectedTahun,
            Model model) {

        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();

        String username;
        if (principal instanceof UserDetails) {
            username = ((UserDetails) principal).getUsername();
        } else {
            username = principal.toString();
        }

        User user = userService.findByUsername(username); // Sesuaikan dengan service Anda

        // Mengambil semua akun, bulan, dan tahun yang tersedia
        List<Account> akunList = accountService.getAllAccounts();
        List<Integer> tahunList = jurnalService.getDistinctYears();
        List<Map<String, String>> bulanList = jurnalService.getDistinctMonths(); // Nama dan angka bulan

        // Filter jurnal berdasarkan bulan dan tahun yang dipilih
        List<Jurnal> jurnals = jurnalService.getAllJurnalsByUser(user);
        if (selectedBulan != null && selectedTahun != null) {
            jurnals = jurnals.stream()
                    .filter(j -> j.getTanggal().getMonthValue() == selectedBulan
                            && j.getTanggal().getYear() == selectedTahun)
                    .collect(Collectors.toList());
        }

        // Menggunakan Set untuk menghilangkan duplikasi bulan dan tahun
        Set<String> uniqueEntries = new HashSet<>();
        List<Map<String, Object>> dataList = new ArrayList<>();
        for (Jurnal jurnal : jurnals) {
            String yearMonthKey = jurnal.getTanggal().getYear() + "-" + jurnal.getTanggal().getMonthValue();

            // Jika kombinasi tahun-bulan belum ada, tambahkan ke dataList dan Set
            if (!uniqueEntries.contains(yearMonthKey)) {
                Map<String, Object> entry = new HashMap<>();
                entry.put("tahun", jurnal.getTanggal().getYear());
                entry.put("bulan", jurnal.getTanggal().getMonth().name()); // Nama bulan
                entry.put("bulanAngka", jurnal.getTanggal().getMonthValue()); // Nomor bulan
                dataList.add(entry);
                uniqueEntries.add(yearMonthKey); // Tambahkan ke Set untuk menjaga keunikan
            }
        }

        dataList.sort((entry1, entry2) -> {
            int yearCompare = ((Integer) entry1.get("tahun")).compareTo((Integer) entry2.get("tahun"));
            if (yearCompare != 0) {
                return yearCompare;
            }
            // Jika tahun sama, urutkan berdasarkan bulanAngka
            return ((Integer) entry1.get("bulanAngka")).compareTo((Integer) entry2.get("bulanAngka"));
        });

        // Mengirimkan data yang terfilter ke model
        model.addAttribute("jurnals", jurnals);
        model.addAttribute("user", user);
        model.addAttribute("akunList", akunList);
        model.addAttribute("bulanList", bulanList);
        model.addAttribute("tahunList", tahunList);
        model.addAttribute("dataList", dataList); // Data yang sudah terfilter
        model.addAttribute("selectedBulan", selectedBulan);
        model.addAttribute("selectedTahun", selectedTahun);
        model.addAttribute("jenisSaldoList", JenisSaldo.values());

        return "show-laba-rugi"; // Mengembalikan ke tampilan show-jurnal
    }

    @GetMapping("/laba-rugi/{tahun}/{bulan}")
    public String showLabaRugi(Model model, @PathVariable("tahun") int tahun, @PathVariable("bulan") int bulan) {
        List<JurnalUmum> jurnalUmums = jurnalService.getJurnalByMonthAndYearAndUser(bulan, tahun);
        System.out.println("jurnal Umums: " + jurnalUmums);

        // List untuk menyimpan pendapatan dan beban
        List<JurnalUmum> bebanList = new ArrayList<>();
        List<JurnalUmum> pendapatanList = new ArrayList<>();

        Double pendapatanJasa = 0.0;
        Double totalBeban = 0.0;

        // Memproses setiap jurnal
        for (JurnalUmum jurnalUmum : jurnalUmums) {
            // Memeriksa apakah nama referensi dimulai dengan "Pendapatan"
            if (jurnalUmum.getAccount().getNamaReff().startsWith("Pendapatan")) {
                pendapatanJasa += jurnalUmum.getSaldo(); // Menambahkan saldo ke total pendapatan
                pendapatanList.add(jurnalUmum); // Menambahkan jurnal ke list pendapatan
            }
            // Memeriksa apakah nama referensi dimulai dengan "Beban"
            else if (jurnalUmum.getAccount().getNamaReff().startsWith("Beban")) {
                totalBeban += jurnalUmum.getSaldo(); // Menambahkan saldo ke total beban
                bebanList.add(jurnalUmum); // Menambahkan jurnal ke list beban
            }
        }

        // Menghitung laba rugi
        Double labaRugi = pendapatanJasa - totalBeban;

        // Memformat angka ke dalam format "000.000"
        DecimalFormat decimalFormat = new DecimalFormat("#,###");
        String formattedPendapatanJasa = decimalFormat.format(pendapatanJasa);
        String formattedTotalBeban = decimalFormat.format(totalBeban);
        String formattedLabaRugi = decimalFormat.format(labaRugi);

        // Menambahkan data ke model
        model.addAttribute("pendapatanList", pendapatanList); // Menambahkan pendapatanList
        model.addAttribute("pendapatanJasa", formattedPendapatanJasa); // Menambahkan format pendapatan
        model.addAttribute("bebanBeban", bebanList); // Menambahkan bebanList
        model.addAttribute("totalBeban", formattedTotalBeban); // Menambahkan format total beban
        model.addAttribute("labaRugi", formattedLabaRugi); // Menambahkan format laba rugi
        model.addAttribute("bulan", bulan); // Menambahkan bulan ke model
        model.addAttribute("tahun", tahun); // Menambahkan tahun ke model

        return "laba-rugi"; 
    }

}
