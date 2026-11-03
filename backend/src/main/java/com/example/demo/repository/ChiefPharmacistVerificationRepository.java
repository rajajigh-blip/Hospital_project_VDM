package com.example.demo.repository;

import com.example.demo.entity.ChiefPharmacistVerification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ChiefPharmacistVerificationRepository extends JpaRepository<ChiefPharmacistVerification, Long> {
    List<ChiefPharmacistVerification> findAllByOrderByVerifiedAtDesc();
    Optional<ChiefPharmacistVerification> findByReferenceNo(String referenceNo);
}
