package com.example.demo.repository;

import com.example.demo.entity.DischargeOfficer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DischargeOfficerRepository extends JpaRepository<DischargeOfficer, Long> {
    Optional<DischargeOfficer> findByMobileNumber(String mobileNumber);
    boolean existsByMobileNumber(String mobileNumber);
}
