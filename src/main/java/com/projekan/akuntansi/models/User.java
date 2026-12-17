package com.projekan.akuntansi.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Entity
@Getter
@Setter
@Table(name = "\"user\"")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Email tidak boleh kosong.")
    @Email(message = "Format email tidak valid.")
    @Column(unique = true, length = 120)
    private String email;

    @NotBlank(message = "Username tidak boleh kosong.")
    @Size(min = 3, max = 60, message = "Username harus 3 sampai 60 karakter.")
    @Column(unique = true, length = 60)
    private String username;

    @NotBlank(message = "Password tidak boleh kosong.")
    private String password;

    /**
     * Pengguna pertama yang mendaftar menjadi MANAJER agar sistem tidak terkunci
     * tanpa seorang pun yang berwenang memposting jurnal.
     */
    @Enumerated(EnumType.STRING)
    @Column(length = 20, nullable = false)
    private Role role = Role.STAF;

    /**
     * Menandai bahwa pemilik email sudah mengonfirmasi kepemilikan alamatnya
     * lewat tautan verifikasi. Login ditolak sampai bernilai true; pengguna lama
     * yang terlanjur ada dianggap terverifikasi oleh migrasi skema.
     */
    @Column(name = "email_terverifikasi", nullable = false)
    private boolean emailTerverifikasi = false;

    /**
     * Izin membuka pembukuan. Akun staf baru menunggu persetujuan manajer, karena
     * formulir pendaftaran bisa diisi siapa saja yang tahu alamat server.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "status_akses", length = 20, nullable = false)
    private StatusAkses statusAkses = StatusAkses.MENUNGGU;

    /**
     * Naik setiap passwordnya berganti. Token login membawa nomor ini, sehingga
     * login lama di perangkat lain langsung tidak berlaku.
     */
    @Column(name = "versi_sesi", nullable = false)
    private int versiSesi = 0;

    public boolean isManajer() {
        return role == Role.MANAJER;
    }

    @Override
    public String toString() {
        return "User{id=" + id + ", username=" + username + ", role=" + role + "}";
    }
}
