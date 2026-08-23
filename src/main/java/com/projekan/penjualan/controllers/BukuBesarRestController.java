package com.projekan.penjualan.controllers;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import com.projekan.penjualan.dto.JurnalUmumDTO;
import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.services.AccountService;
import com.projekan.penjualan.services.JurnalUmumService;
import com.projekan.penjualan.services.UserService;

@Controller
public class BukuBesarRestController {

    @Autowired
    private JurnalUmumService jurnalUmumService;

    @Autowired
    private AccountService accountService;
    @Autowired
    private UserService userService;



    @GetMapping("/buku-besar/{bulan}/{tahun}")
    public String getAccountList(@PathVariable int bulan,@PathVariable int tahun, Model model) {
        // Mengambil daftar akun dari database
        List<Account> accounts = accountService.getAllAccountByUser();

        model.addAttribute("accounts", accounts);  // Menambahkan data akun ke model
        model.addAttribute("bulan", bulan);  // Menambahkan data akun ke model
        model.addAttribute("tahun", tahun);  // Menambahkan data akun ke model
        return "buku-besar-detail";  // Mengarahkan ke template 'list.html'
    }

    @GetMapping("/details")
    @ResponseBody
    public List<JurnalUmumDTO> getJurnalDetails(
            @RequestParam("accountId") Long accountId,
            @RequestParam("bulan") int bulan,
            @RequestParam("tahun") int tahun,
            Model model) {
                System.out.println("bulan: " + bulan);
                System.out.println("accountId : " + accountId);

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getName();
        User user = userService.findByUsername(username);


        return jurnalUmumService.getJurnalUmumUsers(accountId, bulan, tahun,user.getId());
    }
}
