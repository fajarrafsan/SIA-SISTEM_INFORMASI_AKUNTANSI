package com.projekan.penjualan.controllers;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.JenisSaldo;
import com.projekan.penjualan.models.Jurnal;
import com.projekan.penjualan.models.JurnalUmum;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.repository.JurnalUmumRepository;
import com.projekan.penjualan.services.AccountService;
import com.projekan.penjualan.services.JurnalService;
import com.projekan.penjualan.services.UserService;

import jakarta.transaction.Transactional;
import jakarta.validation.Valid;

@Controller
@RequestMapping("/jurnal")
public class JurnalController {

    @Autowired
    private JurnalService jurnalService;
    @Autowired
    private AccountService accountService;
    @Autowired
    private UserService userService;

    @Autowired
    private JurnalUmumRepository jurnalUmumRepository;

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

        return "show-jurnal"; // Mengembalikan ke tampilan show-jurnal
    }

    @GetMapping("/create")
    public String showCreateJurnalForm(Model model) {
        model.addAttribute("jurnal", new Jurnal());
        model.addAttribute("accounts", accountService.getAllAccountByUser());
        model.addAttribute("jenisSaldo", JenisSaldo.values());
        return "add-jurnal";
    }

    // Menangani form yang di-submit dan menyimpan data jurnal serta jurnal umum
    @PostMapping("/create")
    @Transactional
    public String saveJurnal(
            @Valid @ModelAttribute Jurnal jurnal,
            BindingResult result,
            @RequestParam("jenisSaldo") JenisSaldo jenisSaldo,
            @RequestParam("accountId") Long accountId,
            @RequestParam("saldo") Double saldo,
            Model model,
            RedirectAttributes redirectAttributes) {

        if (result.hasErrors()) {
            model.addAttribute("accounts", accountService.getAllAccounts());
            model.addAttribute("jenisSaldo", JenisSaldo.values());
            return "add-jurnal"; // Kembali ke form jika ada error
        }

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getName();
        User user = userService.findByUsername(username);
        Account account = accountService.getAccountById(accountId);

        List<Jurnal> existingJurnals = jurnalService.findByTanggal(jurnal.getTanggal());
        if (!existingJurnals.isEmpty() && existingJurnals.get(0).getUser() == user) {
            jurnal = existingJurnals.get(0); // Ambil jurnal yang ada
        } else {
            jurnal.setUser(user);
            jurnalService.save(jurnal);
        }

        jurnal.setUser(user);
        jurnalService.save(jurnal);

        JurnalUmum jurnalUmum = new JurnalUmum();
        jurnalUmum.setJurnal(jurnal);
        jurnalUmum.setJenisSaldo(jenisSaldo);
        jurnalUmum.setSaldo(saldo);
        jurnalUmum.setAccount(account);
        jurnalUmumRepository.save(jurnalUmum);

        redirectAttributes.addFlashAttribute("successMessage", "Jurnal berhasil ditambahkan!");
        return "redirect:/jurnal/show"; // Redirect ke halaman show
    }

}
