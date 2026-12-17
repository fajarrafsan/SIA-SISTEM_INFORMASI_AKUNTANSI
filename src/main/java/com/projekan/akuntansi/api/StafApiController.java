package com.projekan.akuntansi.api;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.projekan.akuntansi.api.ApiDto.Pesan;
import com.projekan.akuntansi.api.ApiDto.StafDto;
import com.projekan.akuntansi.services.SandiService.SandiStaf;
import com.projekan.akuntansi.services.SandiService;
import com.projekan.akuntansi.services.StafService;

/** Persetujuan akun staf; seluruhnya hanya untuk manajer. */
@RestController
@RequestMapping("/api/staf")
@PreAuthorize("hasRole('MANAJER')")
public class StafApiController {

    private final StafService stafService;
    private final SandiService sandiService;

    public StafApiController(StafService stafService, SandiService sandiService) {
        this.stafService = stafService;
        this.sandiService = sandiService;
    }

    @GetMapping
    public List<StafDto> daftar() {
        return stafService.daftar().stream().map(StafDto::dari).toList();
    }

    @PostMapping("/{id}/setujui")
    public StafDto setujui(@PathVariable Long id) {
        return StafDto.dari(stafService.setujui(id));
    }

    @PostMapping("/{id}/cabut")
    public StafDto cabut(@PathVariable Long id) {
        return StafDto.dari(stafService.cabut(id));
    }

    /** Membuatkan password baru untuk staf yang lupa. Passwordnya hanya muncul di jawaban ini. */
    @PostMapping("/{id}/password")
    public SandiStaf passwordBaru(@PathVariable Long id) {
        return sandiService.buatkanUntukStaf(id);
    }

    @DeleteMapping("/{id}")
    public Pesan tolak(@PathVariable Long id) {
        return new Pesan("Pendaftaran " + stafService.tolak(id) + " ditolak.");
    }
}
