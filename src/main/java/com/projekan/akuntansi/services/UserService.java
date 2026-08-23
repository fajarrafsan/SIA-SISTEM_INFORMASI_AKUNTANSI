package com.projekan.akuntansi.services;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AccountService accountService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder,
            AccountService accountService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.accountService = accountService;
    }

    /**
     * Mendaftarkan pengguna baru sekaligus menyiapkan bagan akun standarnya.
     *
     * <p>
     * Pengguna pertama diberi peran MANAJER agar selalu ada pihak yang berwenang
     * memposting jurnal dan menutup periode; tanpa itu sistem akan terkunci pada
     * pemasangan yang baru.
     */
    @Transactional
    public User daftar(User user) {
        if (userRepository.existsByEmail(user.getEmail())) {
            throw new AkuntansiException("Email sudah terdaftar. Gunakan email lain.");
        }
        if (userRepository.existsByUsername(user.getUsername())) {
            throw new AkuntansiException("Username sudah dipakai. Pilih username lain.");
        }

        user.setRole(userRepository.count() == 0 ? Role.MANAJER : Role.STAF);
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        User tersimpan = userRepository.save(user);

        accountService.siapkanBaganAkunStandar(tersimpan);
        return tersimpan;
    }

    public User findByUsername(String username) {
        return userRepository.findByUsername(username).orElse(null);
    }

    /** Pengguna yang sedang login. */
    public User penggunaSaatIni() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new UsernameNotFoundException("Tidak ada pengguna yang sedang login.");
        }
        return userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new UsernameNotFoundException("Pengguna tidak ditemukan."));
    }

    public boolean adalahManajer() {
        return penggunaSaatIni().isManajer();
    }
}
