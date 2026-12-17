package com.projekan.akuntansi.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * Isian formulir pendaftaran di web.
 *
 * <p>
 * Sengaja terpisah dari entitas {@code User}. Dulu formulir diikat langsung ke
 * entitas, sehingga pengirim bisa menyelipkan {@code id} dan menimpa akun orang
 * lain, termasuk milik manajer.
 */
@Getter
@Setter
public class FormDaftar {

    @NotBlank(message = "Username tidak boleh kosong.")
    @Size(min = 3, max = 60, message = "Username harus 3 sampai 60 karakter.")
    private String username;

    @NotBlank(message = "Email tidak boleh kosong.")
    @Email(message = "Format email tidak valid.")
    @Size(max = 120, message = "Email maksimal 120 karakter.")
    private String email;

    @NotBlank(message = "Password tidak boleh kosong.")
    private String password;
}
