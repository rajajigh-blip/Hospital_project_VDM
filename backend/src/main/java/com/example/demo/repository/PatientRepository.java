package com.example.demo.repository;

import com.example.demo.entity.Patient;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PatientRepository extends JpaRepository<Patient, Long> {
    Optional<Patient> findByPatientId(String patientId);
    List<Patient> findByStatus(String status);
    
    @Query("SELECT p FROM Patient p WHERE COALESCE(UPPER(p.status), 'ADMITTED') NOT IN ('DISCHARGED', 'COMPLETED') " +
           "AND NOT EXISTS (SELECT 1 FROM DischargeEntry d WHERE (d.customPatientId = p.patientId OR (d.customPatientId IS NOT NULL AND (p.patientId LIKE CONCAT('%-', d.customPatientId) OR d.customPatientId LIKE CONCAT('%-', p.patientId))) OR (d.patientDbId IS NOT NULL AND d.patientDbId = p.id)) AND (d.dischargeNumber IS NULL OR d.dischargeNumber NOT LIKE '%-Re admitted%')) " +
           "AND NOT EXISTS (SELECT 1 FROM MasterAdmission m WHERE (m.patientId = p.patientId OR (m.patientId IS NOT NULL AND (p.patientId LIKE CONCAT('%-', m.patientId) OR m.patientId LIKE CONCAT('%-', p.patientId)))) AND UPPER(COALESCE(m.status, '')) = 'DISCHARGED') " +
           "AND (:query IS NULL OR :query = '' OR LOWER(p.patientId) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(p.patientName) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "ORDER BY p.id DESC")
    org.springframework.data.domain.Page<Patient> findActivePatientsPaginated(@Param("query") String query, org.springframework.data.domain.Pageable pageable);

    @Query("SELECT p FROM Patient p WHERE COALESCE(UPPER(p.status), 'ADMITTED') NOT IN ('DISCHARGED', 'COMPLETED') " +
           "AND NOT EXISTS (SELECT 1 FROM DischargeEntry d WHERE (d.customPatientId = p.patientId OR (d.customPatientId IS NOT NULL AND (p.patientId LIKE CONCAT('%-', d.customPatientId) OR d.customPatientId LIKE CONCAT('%-', p.patientId))) OR (d.patientDbId IS NOT NULL AND d.patientDbId = p.id)) AND (d.dischargeNumber IS NULL OR d.dischargeNumber NOT LIKE '%-Re admitted%')) " +
           "AND NOT EXISTS (SELECT 1 FROM MasterAdmission m WHERE (m.patientId = p.patientId OR (m.patientId IS NOT NULL AND (p.patientId LIKE CONCAT('%-', m.patientId) OR m.patientId LIKE CONCAT('%-', p.patientId)))) AND UPPER(COALESCE(m.status, '')) = 'DISCHARGED') " +
           "ORDER BY p.id DESC")
    org.springframework.data.domain.Page<Patient> findActivePatientsPaginatedAll(org.springframework.data.domain.Pageable pageable);
    
    @Query("SELECT p.patientId FROM Patient p WHERE p.patientId LIKE :prefix%")
    List<String> findPatientIdsWithPrefix(@Param("prefix") String prefix);
}
