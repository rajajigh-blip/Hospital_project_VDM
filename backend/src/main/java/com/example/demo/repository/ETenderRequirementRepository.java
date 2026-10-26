package com.example.demo.repository;

import com.example.demo.entity.ETenderRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ETenderRequirementRepository extends JpaRepository<ETenderRequirement, Long> {
    Optional<ETenderRequirement> findByRequirementId(String requirementId);
    Optional<ETenderRequirement> findByOriginalRequirementRefNo(String originalRequirementRefNo);
    List<ETenderRequirement> findByChiefPharmacistForwardedTrueOrderByCreatedAtDesc();
    List<ETenderRequirement> findAllByOrderByCreatedAtDesc();
}
