package com.projekan.penjualan.controllers;

import java.util.Collections;
import java.util.Comparator;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;

import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.repository.AccountRepository;
import com.projekan.penjualan.services.AccountService;
import com.projekan.penjualan.services.UserService;

import jakarta.validation.Valid;

@Controller
@RequestMapping("/show-account")
public class AccountController {
    @Autowired
    private AccountService accountService;
    @Autowired
    private AccountRepository accountRepository;
    @Autowired
    private UserService userService;

    @GetMapping("/data-akun")
    public String getAllDataAccounts(Model model) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getName();
        User user = userService.findByUsername(username);

        List<Account> accounts = accountRepository.findAllByUser(user);
        Collections.sort(accounts, Comparator.comparing(Account::getNoReff));
        model.addAttribute("accounts", accounts); // Ambil akun milik pengguna tertentu
        model.addAttribute("account", new Account());
        model.addAttribute("user", user);
        return "data-akun";
    }

    @PostMapping("/add")
    public String saveAccount(@Valid @ModelAttribute Account account, BindingResult result, Model model) {
        if (result.hasErrors()) {
            // Kirim kembali akun yang dimiliki pengguna ke halaman
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            String username = authentication.getName();
            User user = userService.findByUsername(username);
            model.addAttribute("accounts", accountRepository.findAllByUser(user));
            return "data-akun"; // Tampilkan kembali halaman dengan pesan error
        }

        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getName();
        User user = userService.findByUsername(username);

        account.setUser(user);
        accountService.save(account);
        return "redirect:/show-account/data-akun";
    }

    @GetMapping("/delete/{id}")
    public String deleteAccount(@PathVariable Long id, Authentication authentication) {
        String username = authentication.getName();
        Account account = accountService.getAccountById(id);
    
        if (account == null || !account.getUser().getUsername().equals(username)) {
            throw new IllegalArgumentException("Anda tidak memiliki akses untuk menghapus akun ini.");
        }
    
        accountService.deleteAccount(id);
        return "redirect:/show-account/data-akun";
    }
    

    @GetMapping("/edit/{id}")
    public String editAccountForm(@PathVariable Long id, Model model, Authentication authentication) {
        String username = authentication.getName();
        Account account = accountService.getAccountById(id);

        if (account == null || !account.getUser().getUsername().equals(username)) {
            throw new IllegalArgumentException("Anda tidak memiliki akses untuk mengedit akun ini.");
        }

        model.addAttribute("account", account);
        return "account/edit";
    }

    @PostMapping("/update/{id}")
    public String updateAccount(@PathVariable Long id, @Valid @ModelAttribute Account updatedAccount,
                                BindingResult result, Authentication authentication) {
        if (result.hasErrors()) {
            return "account/edit"; 
        }
    
        String username = authentication.getName();
        Account existingAccount = accountService.getAccountById(id);
    
        if (existingAccount == null || !existingAccount.getUser().getUsername().equals(username)) {
            throw new IllegalArgumentException("Anda tidak memiliki akses untuk memperbarui akun ini.");
        }
    
    
        existingAccount.setNoReff(updatedAccount.getNoReff());
        existingAccount.setNamaReff(updatedAccount.getNamaReff());
        existingAccount.setKeterangan(updatedAccount.getKeterangan());
        accountService.save(existingAccount);
    
        return "redirect:/show-account/data-akun";
    }
    
}
