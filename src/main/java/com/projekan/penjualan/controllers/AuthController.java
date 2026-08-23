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
import org.springframework.web.bind.annotation.PostMapping;

import com.projekan.penjualan.models.Account;
import com.projekan.penjualan.models.User;
import com.projekan.penjualan.repository.AccountRepository;
import com.projekan.penjualan.services.UserService;

import jakarta.validation.Valid;

@Controller
public class AuthController {
    private final UserService userService;

    @Autowired
    private AccountRepository accountRepository;

    public AuthController(UserService userService) {
        this.userService = userService;

    }

    @GetMapping("/register")
    public String showRegisterForm(Model model) {
        model.addAttribute("user", new User());
        return "register";
    }

    @PostMapping("/register")
    public String proccesRegister(@Valid @ModelAttribute("user") User user, BindingResult result, Model model) {
        try {
            if (result.hasErrors()) {
                return "register";
            }

            if (userService.findByUsername(user.getUsername()) != null) {
                model.addAttribute("error", "username already exists!");
                return "register";
            }

            userService.save(user);
            return "redirect:/login";
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e);
            return "register";
        }
    }

    @GetMapping("/login")
    public String showLoginForm() {
        return "login";
    }

    @GetMapping("/dashboard")
    public String listAccounts(Model model) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String username = authentication.getName();
        User user = userService.findByUsername(username);
        List<Account> accounts = accountRepository.findAllByUser(user);
        Collections.sort(accounts, Comparator.comparing(Account::getNoReff));
        model.addAttribute("accounts", accounts); // Ambil akun milik pengguna tertentu
        model.addAttribute("user", user);
        return "dashboard";
    }
}
