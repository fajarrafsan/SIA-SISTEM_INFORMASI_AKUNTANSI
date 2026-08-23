package com.projekan.penjualan.controllers;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.JenisSaldo;
import com.projekan.penjualan.models.Jurnal;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.services.AccountService;
import com.projekan.penjualan.services.JurnalService;
import com.projekan.penjualan.services.UserService;

@Controller
@RequestMapping("/buku-besar")
public class BukuBesarController {

    @Autowired
    private JurnalService jurnalService;
    @Autowired
    private AccountService accountService;
    @Autowired
    private UserService userService;

    @GetMapping("/show")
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
        System.out.println("User: " +user);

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

        return "buku-besar";
    }

    @GetMapping("detail")
    public String showJurnalUmumDetail(Model model) {
        model.addAttribute("jurnalGroupedByDate", jurnalService.getAllJurnals());
        return "buku-besar-detail";
    }

}
