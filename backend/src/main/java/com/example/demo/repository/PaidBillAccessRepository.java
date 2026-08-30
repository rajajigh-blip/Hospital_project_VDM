package com.example.demo.repository;

import com.example.demo.entity.PaidBillAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PaidBillAccessRepository extends JpaRepository<PaidBillAccess, Long> {
    Optional<PaidBillAccess> findByEmail(String email);
    Optional<PaidBillAccess> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
}
