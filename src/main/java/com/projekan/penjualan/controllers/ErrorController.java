package com.projekan.penjualan.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
public class ErrorController {
    @RequestMapping("/costum-error")
    public String handleError(Model model) {
        model.addAttribute("message", "Terjadi kesalahan pada sistem.");
        return "eror/500"; // File 500.html
    }
}

