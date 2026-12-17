package com.projekan.akuntansi.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.StatusAkses;
import com.projekan.akuntansi.models.User;

import jakarta.persistence.LockModeType;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsername(String username);

    Optional<User> findByEmail(String email);

    Optional<User> findFirstByRoleOrderByIdAsc(Role role);

    /** Mengunci baris pemilik pembukuan sampai transaksi selesai; lihat {@code KunciPembukuan}. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> kunciUntukPencatatan(@Param("id") Long id);

    @Query("SELECT u FROM User u WHERE u.role = com.projekan.akuntansi.models.Role.STAF "
            + "ORDER BY CASE WHEN u.statusAkses = com.projekan.akuntansi.models.StatusAkses.MENUNGGU THEN 0 ELSE 1 END, "
            + "LOWER(u.username)")
    List<User> stafMenungguLebihDulu();

    long countByStatusAkses(StatusAkses statusAkses);

    boolean existsByEmail(String email);

    boolean existsByUsername(String username);

    /** Pemilik email tanpa membedakan huruf besar; dipakai saat orang lupa passwordnya. */
    Optional<User> findFirstByEmailIgnoreCaseOrderByIdAsc(String email);
}
