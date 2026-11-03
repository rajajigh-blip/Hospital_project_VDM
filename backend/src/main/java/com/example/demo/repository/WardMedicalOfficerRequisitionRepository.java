package com.example.demo.repository;

import com.example.demo.entity.WardMedicalOfficerRequisition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WardMedicalOfficerRequisitionRepository extends JpaRepository<WardMedicalOfficerRequisition, Long> {
    List<WardMedicalOfficerRequisition> findAllByOrderByUpdatedAtDesc();
    Optional<WardMedicalOfficerRequisition> findByReferenceNo(String referenceNo);
}
