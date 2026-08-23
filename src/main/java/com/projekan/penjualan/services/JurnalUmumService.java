package com.projekan.penjualan.services;

import java.util.List;
import java.util.Map;


import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.projekan.penjualan.dto.JurnalUmumDTO;
import com.projekan.penjualan.repository.JurnalUmumRepository;

@Service
public class JurnalUmumService {
    
    @Autowired
    private JurnalUmumRepository jurnalUmumRepository;
    // 
    public List<Map<String, Object>> getJurnalByMonthAndYear(int month, int year) {
        return jurnalUmumRepository.findByMonthAndYear(month, year);
    }

    public List<JurnalUmumDTO> getJurnalUmum(Long accountId, int bulan, int tahun) {
        return jurnalUmumRepository.findByAccountIdAndMonthAndYear(accountId, bulan, tahun);
        
    }public List<JurnalUmumDTO> getJurnalUmumUsers(Long accountId, int bulan, int tahun,Long userId) {
        return jurnalUmumRepository.findByAccountIdAndMonthAndYear(accountId, bulan, tahun);
        
    }
}
