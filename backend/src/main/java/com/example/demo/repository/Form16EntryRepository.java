package com.example.demo.repository;

import com.example.demo.entity.Form16Entry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface Form16EntryRepository extends JpaRepository<Form16Entry, Long> {

    // Fetch metadata only for a specific PAN number
    @Query("SELECT e.id as id, e.panNumber as panNumber, e.employeeName as employeeName, " +
           "e.employeeCode as employeeCode, e.financialYear as financialYear, " +
           "e.fileName as fileName, e.fileType as fileType, e.uploadDate as uploadDate " +
           "FROM Form16Entry e WHERE UPPER(e.panNumber) = UPPER(:panNumber)")
    List<Form16Metadata> findMetadataByPanNumberIgnoreCase(@Param("panNumber") String panNumber);

    // Fetch all metadata
    @Query("SELECT e.id as id, e.panNumber as panNumber, e.employeeName as employeeName, " +
           "e.employeeCode as employeeCode, e.financialYear as financialYear, " +
           "e.fileName as fileName, e.fileType as fileType, e.uploadDate as uploadDate " +
           "FROM Form16Entry e ORDER BY e.uploadDate DESC")
    List<Form16Metadata> findAllMetadata();

    // Search metadata across multiple fields
    @Query("SELECT e.id as id, e.panNumber as panNumber, e.employeeName as employeeName, " +
           "e.employeeCode as employeeCode, e.financialYear as financialYear, " +
           "e.fileName as fileName, e.fileType as fileType, e.uploadDate as uploadDate " +
           "FROM Form16Entry e WHERE " +
           "LOWER(e.panNumber) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(e.employeeName) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(e.employeeCode) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(e.financialYear) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "ORDER BY e.uploadDate DESC")
    List<Form16Metadata> searchMetadata(@Param("query") String query);
}
