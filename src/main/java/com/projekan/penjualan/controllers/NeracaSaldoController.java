package com.projekan.penjualan.controllers;

import java.util.ArrayList;
import java.util.Comparator;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import com.projekan.penjualan.dto.JurnalUmumDTO;
import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.JenisSaldo;
import com.projekan.penjualan.models.Jurnal;
import com.projekan.penjualan.models.SaldoBukuBesar;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.services.AccountService;
import com.projekan.penjualan.services.JurnalService;
import com.projekan.penjualan.services.JurnalUmumService;
import com.projekan.penjualan.services.UserService;

import lombok.extern.slf4j.Slf4j;

@Controller
@Slf4j
public class NeracaSaldoController {

    @Autowired
    private AccountService accountService;

    @Autowired
    private JurnalUmumService jurnalUmumumService;

    @Autowired
    private JurnalService jurnalService;

    @Autowired
    private UserService userService;

    @GetMapping("/neraca/show")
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
        List<Map<String, String>> bulanList = jurnalService.getDistinctMonths(); 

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

     
        model.addAttribute("jurnals", jurnals);
        model.addAttribute("user", user);
        model.addAttribute("akunList", akunList);
        model.addAttribute("bulanList", bulanList);
        model.addAttribute("tahunList", tahunList);
        model.addAttribute("dataList", dataList); // Data yang sudah terfilter
        model.addAttribute("selectedBulan", selectedBulan);
        model.addAttribute("selectedTahun", selectedTahun);
        model.addAttribute("jenisSaldoList", JenisSaldo.values());

        return "neraca-show";
    }

    @GetMapping("/neraca/{tahun}/{bulan}")
    public String showNeraca(Model model, @PathVariable int tahun, @PathVariable int bulan) {
        List<Account> accounts = accountService.getAllAccountByUser();
        List<SaldoBukuBesar> saldoBukuBesars = new ArrayList<>();
        long totalDebit = 0; // Variabel untuk menyimpan total debit
        long totalKredit = 0; // Variabel untuk menyimpan total kredit
        for (Account account : accounts) {
            List<JurnalUmumDTO> jurnalUmum = jurnalUmumumService.getJurnalUmum(account.getId(), bulan, tahun);
            long total = 0;

            log.info("jurnal umum : " + jurnalUmum.toString());
            String name = null;
            if (jurnalUmum.isEmpty()) {
                continue;
            }
            for (JurnalUmumDTO jurnalUmum2 : jurnalUmum) {
                if ("DEBIT".equals(jurnalUmum.get(0).getJenisSaldo().name())) {
                    name = "DEBIT";
                    if (jurnalUmum2.getJenisSaldo().name().equals("DEBIT")) {
                        total += jurnalUmum2.getSaldo();
                    } else {
                        total -= jurnalUmum2.getSaldo();
                    }
                } else {
                    name = "KREDIT";
                    if (jurnalUmum2.getJenisSaldo().name().equals("DEBIT")) {
                        total -= jurnalUmum2.getSaldo();
                    } else {
                        total += jurnalUmum2.getSaldo();
                    }
                }
            }

            if ("DEBIT".equals(name)) {
                totalDebit += total;
            } else {
                totalKredit += total;
            }

            
            SaldoBukuBesar saldoBukuBesar = new SaldoBukuBesar();
            saldoBukuBesar.setNoReff(account.getNoReff());
            saldoBukuBesar.setNamaAkun(account.getNamaReff());
            saldoBukuBesar.setSaldo(total);
            saldoBukuBesar.setJenisSaldo(name);
            saldoBukuBesars.add(saldoBukuBesar);
        }
        saldoBukuBesars.sort(Comparator.comparing(SaldoBukuBesar::getNoReff));
        String balanceMessage;
        if (totalDebit == totalKredit) {
            balanceMessage = "Total debit dan kredit balance!";
        } else {
            balanceMessage = "Total debit dan kredit tidak balance!";
        }

        model.addAttribute("data", saldoBukuBesars);
        model.addAttribute("totalDebit", totalDebit);
        model.addAttribute("totalKredit", totalKredit);
        model.addAttribute("balanceMessage", balanceMessage);
        return "show-neraca-saldo";
    }
}
