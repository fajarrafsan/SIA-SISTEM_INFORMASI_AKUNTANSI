package com.projekan.akuntansi.services;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.TokenAturUlangRepository;
import com.projekan.akuntansi.repository.TokenVerifikasiRepository;
import com.projekan.akuntansi.repository.UserRepository;

/**
 * Persetujuan dan pencabutan akses staf oleh manajer.
 *
 * <p>
 * Perubahan langsung berlaku: status akun dibaca ulang pada setiap permintaan,
 * jadi staf yang aksesnya dicabut tidak perlu ditunggu sampai loginnya habis.
 */
@Service
public class StafService {

    private final UserRepository userRepository;
    private final TokenVerifikasiRepository tokenRepository;
    private final TokenAturUlangRepository aturUlangRepository;

    public StafService(UserRepository userRepository, TokenVerifikasiRepository tokenRepository,
            TokenAturUlangRepository aturUlangRepository) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.aturUlangRepository = aturUlangRepository;
    }

    /** Semua staf, yang menunggu persetujuan lebih dulu. */
    @Transactional(readOnly = true)
    public List<User> daftar() {
        return userRepository.stafMenungguLebihDulu();
    }

    @Transactional(readOnly = true)
    public long jumlahMenunggu() {
        return userRepository.countByStatusAkses(StatusAkses.MENUNGGU);
    }

    /** Menyetujui pendaftaran, atau memberi akses lagi setelah dicabut. */
    @Transactional
    public User setujui(Long id) {
        User staf = ambil(id);
        staf.setStatusAkses(StatusAkses.AKTIF);
        return staf;
    }

    @Transactional
    public User cabut(Long id) {
        User staf = ambil(id);
        if (staf.getStatusAkses() == StatusAkses.MENUNGGU) {
            throw new AkuntansiException("Akun ini belum pernah disetujui. Tolak pendaftarannya.");
        }
        staf.setStatusAkses(StatusAkses.DICABUT);
        return staf;
    }

    /**
     * Menolak pendaftaran dan menghapus akunnya. Hanya untuk akun yang belum
     * pernah disetujui, karena nama staf yang pernah mencatat harus tetap bisa
     * ditelusuri di jurnal.
     */
    @Transactional
    public String tolak(Long id) {
        User staf = ambil(id);
        if (staf.getStatusAkses() != StatusAkses.MENUNGGU) {
            throw new AkuntansiException("Akun ini sudah pernah disetujui, jadi tidak bisa dihapus. Cabut aksesnya.");
        }
        tokenRepository.deleteByUser(staf);
        aturUlangRepository.deleteByUser(staf);
        userRepository.delete(staf);
        return staf.getUsername();
    }

    private User ambil(Long id) {
        return userRepository.findById(id)
                .filter(u -> u.getRole() == Role.STAF)
                .orElseThrow(() -> new AkuntansiException("Staf tidak ditemukan."));
    }
}
