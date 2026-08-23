package com.projekan.akuntansi.services;

import java.util.List;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.UserRepository;

/**
 * Menjembatani entitas {@link User} ke Spring Security.
 *
 * <p>
 * Sebelumnya daftar otoritas selalu dikembalikan kosong, sehingga setiap
 * pengguna yang berhasil login memiliki hak yang persis sama dan pemisahan
 * tugas tidak mungkin diterapkan. Peran pengguna kini ikut diserahkan sebagai
 * otoritas, dan menjadi dasar pembatasan aksi posting serta penutupan periode.
 */
@Service
public class CostumUserDetailService implements UserDetailsService {

    private final UserRepository userRepository;

    public CostumUserDetailService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Pengguna tidak ditemukan."));

        return new org.springframework.security.core.userdetails.User(
                user.getUsername(),
                user.getPassword(),
                List.of(new SimpleGrantedAuthority(user.getRole().asAuthority())));
    }
}
