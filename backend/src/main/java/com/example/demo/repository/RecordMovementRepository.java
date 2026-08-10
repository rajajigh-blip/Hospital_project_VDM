package com.example.demo.repository;

import com.example.demo.entity.RecordMovement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface RecordMovementRepository extends JpaRepository<RecordMovement, Long> {
    List<RecordMovement> findByStatus(String status);
    List<RecordMovement> findByStatusAndRecordType(String status, String recordType);
    List<RecordMovement> findByRecordType(String recordType);
    List<RecordMovement> findByDischargeEntryId(Long dischargeEntryId);
    
    // Find active issued movement for a specific record type and discharge entry
    Optional<RecordMovement> findFirstByDischargeEntryIdAndRecordTypeAndStatusOrderByIdDesc(Long dischargeEntryId, String recordType, String status);

    @org.springframework.data.jpa.repository.Query("SELECT r FROM RecordMovement r WHERE r.recordType = :recordType AND (LOWER(r.dischargeEntry.customPatientId) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(r.dischargeEntry.patientName) LIKE LOWER(CONCAT('%', :query, '%')))")
    org.springframework.data.domain.Page<RecordMovement> findRecordMovementsPaginated(@org.springframework.data.repository.query.Param("recordType") String recordType, @org.springframework.data.repository.query.Param("query") String query, org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT r FROM RecordMovement r WHERE r.recordType = :recordType")
    org.springframework.data.domain.Page<RecordMovement> findRecordMovementsPaginatedAll(@org.springframework.data.repository.query.Param("recordType") String recordType, org.springframework.data.domain.Pageable pageable);
}
