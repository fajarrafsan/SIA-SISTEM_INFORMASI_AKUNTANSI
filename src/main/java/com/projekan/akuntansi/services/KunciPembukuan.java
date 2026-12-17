package com.projekan.akuntansi.services;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.projekan.akuntansi.models.User;
import com.projekan.akuntansi.repository.UserRepository;

/**
 * Antrean pencatatan untuk satu pembukuan.
 *
 * <p>
 * Dua kasir bisa menyimpan pada saat yang sama. Bila keduanya membaca stok,
 * sisa kasbon, atau status batal sebelum yang lain selesai menulis, angkanya
 * saling menimpa. Setiap pencatatan karena itu mengambil kunci ini lebih dulu,
 * <em>sebelum</em> membaca apa pun, sehingga pencatatan berikutnya menunggu dan
 * selalu membaca angka terbaru. Kunci dilepas sendiri saat transaksi selesai.
 */
@Service
public class KunciPembukuan {

    private final UserRepository userRepository;

    public KunciPembukuan(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** Wajib dipanggil di dalam transaksi yang melakukan pencatatannya. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void ambil(User user) {
        userRepository.kunciUntukPencatatan(user.getId());
    }
}
