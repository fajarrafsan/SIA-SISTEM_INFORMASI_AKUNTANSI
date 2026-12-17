package com.projekan.akuntansi.services;

import java.util.List;

import org.springframework.security.core.authority.SimpleGrantedAuthority;

import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;

import lombok.Getter;

/** Pengguna menurut Spring Security, ditambah nomor sesi yang harus cocok dengan tokennya. */
@Getter
public class PenggunaMasuk extends org.springframework.security.core.userdetails.User {

    private static final long serialVersionUID = 1L;

    private final String role;
    private final int versiSesi;

    public PenggunaMasuk(User user) {
        super(user.getUsername(), user.getPassword(), user.getStatusAkses() == StatusAkses.AKTIF, true, true, true,
                List.of(new SimpleGrantedAuthority(user.getRole().asAuthority())));
        this.role = user.getRole().name();
        this.versiSesi = user.getVersiSesi();
    }
}
