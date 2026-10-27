package com.example.demo.repository;

import com.example.demo.entity.DischargeEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DischargeEntryRepository extends JpaRepository<DischargeEntry, Long> {
    java.util.Optional<DischargeEntry> findByPatientDbId(Long patientDbId);
    java.util.Optional<DischargeEntry> findByCustomPatientId(String customPatientId);
    java.util.Optional<DischargeEntry> findFirstByCustomPatientIdOrderByIdDesc(String customPatientId);

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE d.customPatientId = :patientId OR d.customPatientId LIKE %:shortId ORDER BY d.id DESC")
    java.util.List<DischargeEntry> findByCustomPatientIdOrSuffixOrderByIdDesc(
        @org.springframework.data.repository.query.Param("patientId") String patientId, 
        @org.springframework.data.repository.query.Param("shortId") String shortId
    );

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE " +
           "LOWER(d.customPatientId) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(d.patientName) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "ORDER BY d.id DESC")
    org.springframework.data.domain.Page<DischargeEntry> searchDischarges(@org.springframework.data.repository.query.Param("query") String query, org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE " +
           "(:startDate IS NULL OR COALESCE(d.documentCompletedDate, d.dischargeDate) >= :startDate) AND " +
           "(:endDate IS NULL OR COALESCE(d.documentCompletedDate, d.dischargeDate) <= :endDate) AND " +
           "(:dischargeNo IS NULL OR :dischargeNo = '' OR LOWER(d.dischargeNumber) LIKE LOWER(CONCAT('%', :dischargeNo, '%'))) AND " +
           "(:patientId IS NULL OR :patientId = '' OR LOWER(d.customPatientId) LIKE LOWER(CONCAT('%', :patientId, '%'))) AND " +
           "(:name IS NULL OR :name = '' OR LOWER(d.patientName) LIKE LOWER(CONCAT('%', :name, '%')) OR (d.motherName IS NOT NULL AND LOWER(d.motherName) LIKE LOWER(CONCAT('%', :name, '%')))) AND " +
           "(:query IS NULL OR :query = '' OR LOWER(d.customPatientId) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(d.patientName) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(d.dischargeNumber) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "ORDER BY d.id DESC")
    org.springframework.data.domain.Page<DischargeEntry> searchDischargesWithFilters(
        @org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate,
        @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate,
        @org.springframework.data.repository.query.Param("dischargeNo") String dischargeNo,
        @org.springframework.data.repository.query.Param("patientId") String patientId,
        @org.springframework.data.repository.query.Param("name") String name,
        @org.springframework.data.repository.query.Param("query") String query,
        org.springframework.data.domain.Pageable pageable
    );

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE d.destinationTable = :tableName AND (" +
           "LOWER(d.customPatientId) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(d.patientName) LIKE LOWER(CONCAT('%', :query, '%'))" +
           ") ORDER BY d.id DESC")
    org.springframework.data.domain.Page<DischargeEntry> searchDestinationRecords(@org.springframework.data.repository.query.Param("tableName") String tableName, @org.springframework.data.repository.query.Param("query") String query, org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE d.destinationTable = :tableName ORDER BY d.id DESC")
    org.springframework.data.domain.Page<DischargeEntry> searchDestinationRecordsAll(@org.springframework.data.repository.query.Param("tableName") String tableName, org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d ORDER BY d.id DESC")
    org.springframework.data.domain.Page<DischargeEntry> findAllOrderByIdDesc(org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE COALESCE(d.documentCompletedDate, d.dischargeDate) >= :startDate AND COALESCE(d.documentCompletedDate, d.dischargeDate) <= :endDate ORDER BY d.id DESC")
    java.util.List<DischargeEntry> findByDischargeDateBetween(@org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate, @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate);

    @org.springframework.data.jpa.repository.Query("SELECT d FROM DischargeEntry d WHERE d.admissionDate <= :endDate AND COALESCE(d.documentCompletedDate, d.dischargeDate) >= :startDate ORDER BY d.id DESC")
    java.util.List<DischargeEntry> findDietEligibleDischarges(@org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate, @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate);
}
