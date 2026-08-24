package com.projekan.akuntansi.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.projekan.akuntansi.models.Role;
import com.projekan.akuntansi.models.User;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsername(String username);

    Optional<User> findByEmail(String email);

    Optional<User> findFirstByRoleOrderByIdAsc(Role role);

    boolean existsByEmail(String email);

    boolean existsByUsername(String username);
}
