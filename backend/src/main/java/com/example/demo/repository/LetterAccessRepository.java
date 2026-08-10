package com.example.demo.repository;

import com.example.demo.entity.LetterAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface LetterAccessRepository extends JpaRepository<LetterAccess, Long> {
    Optional<LetterAccess> findByUsername(String username);
    java.util.List<LetterAccess> findByStatus(String status);
    java.util.List<LetterAccess> findByStatusIn(java.util.List<String> statuses);
    // ✅ Used by approval hierarchy — get PENDING users for specific roles only
    java.util.List<LetterAccess> findByStatusAndRoleIn(String status, java.util.List<String> roles);
}
