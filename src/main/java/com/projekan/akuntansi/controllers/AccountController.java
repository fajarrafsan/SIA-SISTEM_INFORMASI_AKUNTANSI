package com.projekan.akuntansi.controllers;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.InitBinder;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.SaldoNormal;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.AccountService.KodeAkunException;
import com.projekan.akuntansi.services.UserService;

import jakarta.validation.Valid;

@Controller
@RequestMapping("/show-account")
public class AccountController {

    private final AccountService accountService;
    private final UserService userService;

    public AccountController(AccountService accountService, UserService userService) {
        this.accountService = accountService;
        this.userService = userService;
    }

    @InitBinder("account")
    void siapkanKolomForm(WebDataBinder binder) {
        binder.setAllowedFields("noReff", "namaReff", "keterangan", "tipeAkun", "saldoNormal");
    }

    @GetMapping("/data-akun")
    public String daftarAkun(Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("account", new Account());
        return tampilkan(model, user, false, null);
    }

    @PreAuthorize("hasRole('MANAJER')")
    @GetMapping("/add")
    public String formTambah(Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("account", new Account());
        return tampilkan(model, user, true, null);
    }

    @PreAuthorize("hasRole('MANAJER')")
    @GetMapping("/edit/{id}")
    public String formEdit(@PathVariable Long id, Model model) {
        User user = userService.pembukuanSaatIni();
        model.addAttribute("account", accountService.akunMilik(user, id));
        return tampilkan(model, user, true, id);
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/add")
    public String tambahAkun(@Valid @ModelAttribute("account") Account account, BindingResult result,
            Model model, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        if (result.hasErrors()) {
            return tampilkan(model, user, true, null);
        }
        try {
            accountService.simpanBaru(user, account);
        } catch (KodeAkunException e) {
            result.rejectValue("noReff", "kodeAkun", e.getMessage());
            return tampilkan(model, user, true, null);
        }
        redirect.addFlashAttribute("sukses", "Akun " + account.getLabel() + " berhasil ditambahkan.");
        return "redirect:/show-account/data-akun";
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/update/{id}")
    public String perbaruiAkun(@PathVariable Long id, @Valid @ModelAttribute("account") Account account,
            BindingResult result, Model model, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        if (result.hasErrors()) {
            return tampilkan(model, user, true, id);
        }
        try {
            accountService.perbarui(user, id, account);
        } catch (KodeAkunException e) {
            result.rejectValue("noReff", "kodeAkun", e.getMessage());
            return tampilkan(model, user, true, id);
        }
        redirect.addFlashAttribute("sukses", "Akun berhasil diperbarui.");
        return "redirect:/show-account/data-akun";
    }

    /**
     * Penghapusan memakai POST, bukan GET.
     *
     * <p>
     * Aksi yang mengubah data tidak boleh dipicu hanya dengan membuka sebuah
     * tautan. Bersama perlindungan CSRF yang sudah diaktifkan kembali, akun kini
     * hanya bisa dihapus lewat form dari halaman ini.
     */
    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/delete/{id}")
    public String hapusAkun(@PathVariable Long id, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        String pesan = accountService.hapusAtauNonaktifkan(user, id);
        redirect.addFlashAttribute("sukses", pesan);
        return "redirect:/show-account/data-akun";
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/aktifkan/{id}")
    public String aktifkanAkun(@PathVariable Long id, RedirectAttributes redirect) {
        User user = userService.pembukuanSaatIni();
        accountService.aktifkan(user, id);
        redirect.addFlashAttribute("sukses", "Akun berhasil diaktifkan kembali.");
        return "redirect:/show-account/data-akun";
    }

    private String tampilkan(Model model, User user, boolean bukaEditor, Long idEdit) {
        List<Account> accounts = accountService.semuaAkun(user);
        Map<TipeAkun, Long> jumlahPerTipe = accounts.stream().map(Account::getTipeAkun).filter(Objects::nonNull)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));
        model.addAttribute("accounts", accounts);
        model.addAttribute("jumlahAkunAktif", accounts.stream().filter(Account::isAktif).count());
        model.addAttribute("jumlahAkunKontra", accounts.stream().filter(Account::isKontra).count());
        model.addAttribute("jumlahPerTipe", jumlahPerTipe);
        model.addAttribute("tipeAkunList", TipeAkun.values());
        model.addAttribute("saldoNormalList", SaldoNormal.values());
        model.addAttribute("bukaEditor", bukaEditor);
        model.addAttribute("modeEdit", idEdit != null);
        model.addAttribute("idEdit", idEdit);
        if (idEdit != null) {
            accounts.stream().filter(a -> idEdit.equals(a.getId())).findFirst()
                    .ifPresent(a -> model.addAttribute("labelEdit", a.getLabel()));
        }
        return "data-akun";
    }
}
