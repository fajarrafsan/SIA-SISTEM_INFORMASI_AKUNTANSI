package com.projekan.akuntansi.services;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.TokenVerifikasiRepository;
import com.projekan.akuntansi.repository.UserRepository;

class UserServicePembukuanTest {

    private UserRepository userRepository;
    private UserService userService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        userService = new UserService(
                userRepository,
                mock(TokenVerifikasiRepository.class),
                mock(PasswordEncoder.class),
                mock(AccountService.class),
                mock(EmailService.class),
                "http://localhost:8080");
    }

    @Test
    void stafMenggunakanPembukuanManajerPertama() {
        User staf = pengguna(31L, Role.STAF);
        User manajer = pengguna(1L, Role.MANAJER);
        when(userRepository.findFirstByRoleOrderByIdAsc(Role.MANAJER))
                .thenReturn(Optional.of(manajer));

        assertSame(manajer, userService.pemilikPembukuan(staf));
    }

    @Test
    void penggunaMenjadiPemilikJikaBelumAdaManajer() {
        User pengguna = pengguna(1L, Role.MANAJER);
        when(userRepository.findFirstByRoleOrderByIdAsc(Role.MANAJER))
                .thenReturn(Optional.empty());

        assertSame(pengguna, userService.pemilikPembukuan(pengguna));
    }

    private static User pengguna(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }
}
