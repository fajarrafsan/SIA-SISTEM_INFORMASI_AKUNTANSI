package com.projekan.akuntansi.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Account;
import com.projekan.akuntansi.models.TipeAkun;
import com.projekan.akuntansi.models.User;

@Repository
public interface AccountRepository extends JpaRepository<Account, Long> {

    List<Account> findByUserOrderByNoReffAsc(User user);

    /** Hanya akun aktif yang boleh dipilih saat mencatat jurnal baru. */
    List<Account> findByUserAndAktifTrueOrderByNoReffAsc(User user);

    List<Account> findByUserAndTipeAkunOrderByNoReffAsc(User user, TipeAkun tipeAkun);

    Optional<Account> findByUserAndNoReff(User user, String noReff);

    Optional<Account> findByUserAndNamaReff(User user, String namaReff);

    boolean existsByUserAndNoReff(User user, String noReff);

    long countByUser(User user);
}
