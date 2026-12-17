package com.projekan.akuntansi.api;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.AkunDto;
import com.projekan.akuntansi.api.ApiDto.Pesan;
import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.services.AccountService;
import com.projekan.akuntansi.services.UserService;

import jakarta.validation.Valid;

/** Bagan akun (chart of accounts). */
@RestController
@RequestMapping("/api/akun")
public class AkunApiController {

    private final AccountService accountService;
    private final UserService userService;

    public AkunApiController(AccountService accountService, UserService userService) {
        this.accountService = accountService;
        this.userService = userService;
    }

    /** Seluruh akun; dengan {@code aktif=true} hanya akun yang boleh dipakai mencatat jurnal. */
    @GetMapping
    public List<AkunDto> daftar(@RequestParam(defaultValue = "false") boolean aktif) {
        User user = userService.pembukuanSaatIni();
        List<Account> akun = aktif ? accountService.akunAktif(user) : accountService.semuaAkun(user);
        return akun.stream().map(AkunDto::dari).toList();
    }

    @GetMapping("/{id}")
    public AkunDto rincian(@PathVariable Long id) {
        return AkunDto.dari(accountService.akunMilik(userService.pembukuanSaatIni(), id));
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AkunDto tambah(@Valid @RequestBody ApiPermintaan.Akun permintaan) {
        User user = userService.pembukuanSaatIni();
        Account akun = keEntitas(permintaan);
        accountService.simpanBaru(user, akun);
        return AkunDto.dari(akun);
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PutMapping("/{id}")
    public AkunDto perbarui(@PathVariable Long id, @Valid @RequestBody ApiPermintaan.Akun permintaan) {
        User user = userService.pembukuanSaatIni();
        accountService.perbarui(user, id, keEntitas(permintaan));
        return AkunDto.dari(accountService.akunMilik(user, id));
    }

    /** Menghapus akun yang belum pernah dipakai, atau menonaktifkan akun yang sudah dipakai. */
    @PreAuthorize("hasRole('MANAJER')")
    @DeleteMapping("/{id}")
    public Pesan hapus(@PathVariable Long id) {
        return new Pesan(accountService.hapusAtauNonaktifkan(userService.pembukuanSaatIni(), id));
    }

    @PreAuthorize("hasRole('MANAJER')")
    @PostMapping("/{id}/aktifkan")
    public AkunDto aktifkan(@PathVariable Long id) {
        User user = userService.pembukuanSaatIni();
        accountService.aktifkan(user, id);
        return AkunDto.dari(accountService.akunMilik(user, id));
    }

    private Account keEntitas(ApiPermintaan.Akun permintaan) {
        Account akun = new Account();
        akun.setNoReff(permintaan.noReff().trim());
        akun.setNamaReff(permintaan.namaReff().trim());
        akun.setKeterangan(permintaan.keterangan() == null || permintaan.keterangan().isBlank()
                ? null
                : permintaan.keterangan().trim());
        akun.setTipeAkun(permintaan.tipeAkun());
        akun.setSaldoNormal(permintaan.saldoNormal());
        return akun;
    }
}
