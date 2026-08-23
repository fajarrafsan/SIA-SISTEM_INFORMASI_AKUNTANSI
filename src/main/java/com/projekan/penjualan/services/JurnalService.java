package com.projekan.penjualan.services;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.projekan.penjualan.models.JenisSaldo;
import com.projekan.penjualan.models.Jurnal;
import com.projekan.penjualan.models.JurnalUmum;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.repository.JurnalRepository;
import com.projekan.penjualan.repository.JurnalUmumRepository;

@Service
public class JurnalService {
    @Autowired
    private JurnalRepository jurnalRepository;
    @Autowired
    private JurnalUmumRepository jurnalUmumRepository;

    @Autowired
    private UserService userService;

    public List<Jurnal> getAllJurnals() {
        return jurnalRepository.findAll();
    }

    public List<Integer> getDistinctYears() {
        return jurnalRepository.findDistinctYears();
    }

    /**
     * Mengambil daftar bulan unik dari jurnal dengan nama dan angka bulan
     */
    public List<Map<String, String>> getDistinctMonths() {
        List<Object[]> rawMonths = jurnalRepository.findDistinctMonths();
        List<Map<String, String>> monthList = new ArrayList<>();

        for (Object[] raw : rawMonths) {
            Map<String, String> monthMap = new HashMap<>();
            monthMap.put("angka", String.valueOf(raw[0])); 
            monthMap.put("nama", String.valueOf(raw[1])); 
            monthList.add(monthMap);
        }
        return monthList;
    }

    public List<Jurnal> findByTanggal(LocalDate tanggal) {
        return jurnalRepository.findByTanggal(tanggal);
    }

    public List<Jurnal> getJurnalsByBulanAndTahun(int bulan, int tahun) {
        return jurnalRepository.findByTanggalYearAndTanggalMonth(tahun, bulan);
    }

    public List<JurnalUmum> getJurnalUmumsByBulanAndTahun(int bulan, int tahun) {
        return jurnalUmumRepository.findByTanggalYearAndTanggalMonth(tahun, bulan);
    }

    public void save(Jurnal jurnal) {
        jurnalRepository.save(jurnal);
    }

    public void validateJurnalBalance(List<JurnalUmum> jurnalUmums) {
        double totalDebit = jurnalUmums.stream()
                .filter(ju -> ju.getJenisSaldo() == JenisSaldo.DEBIT)
                .mapToDouble(JurnalUmum::getSaldo)
                .sum();
        double totalKredit = jurnalUmums.stream()
                .filter(ju -> ju.getJenisSaldo() == JenisSaldo.KREDIT)
                .mapToDouble(JurnalUmum::getSaldo)
                .sum();
        if (totalDebit != totalKredit) {
            throw new IllegalArgumentException(
                    "Jurnal tidak balance! Total Debit: " + totalDebit + ", Total Kredit: " + totalKredit);
        }
    }
    public List<JurnalUmum> getJurnalByMonthAndYearAndUser(int month, int year) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getName();
        User user = userService.findByUsername(username);
        return jurnalUmumRepository.findByTanggalYearAndTanggalMonthAndUserId(month, year, user.getId());
    }

    public List<Jurnal> getAllJurnalsByUser(User user) {
        return jurnalRepository.findAllJurnalByUser(user);
    }
}
