package com.example.demo.repository;

import com.example.demo.entity.PaidBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaidBillRepository extends JpaRepository<PaidBill, Long> {

    Optional<PaidBill> findByBillRegisterNo(String billRegisterNo);

    List<PaidBill> findAllByOrderByCreatedAtDesc();

    @Query("SELECT DISTINCT p.companyName FROM PaidBill p WHERE p.companyName IS NOT NULL AND p.companyName != '' ORDER BY p.companyName ASC")
    List<String> findDistinctCompanyNames();

    @Query("SELECT DISTINCT p.invoiceSubNo FROM PaidBill p WHERE p.invoiceSubNo IS NOT NULL AND p.invoiceSubNo != '' ORDER BY p.invoiceSubNo ASC")
    List<String> findDistinctInvoiceSubNos();

    @Query("SELECT p FROM PaidBill p WHERE " +
           "(:companyName IS NULL OR :companyName = '' OR LOWER(p.companyName) LIKE LOWER(CONCAT('%', :companyName, '%'))) AND " +
           "(:invoiceNo IS NULL OR :invoiceNo = '' OR LOWER(p.fullInvoiceNo) LIKE LOWER(CONCAT('%', :invoiceNo, '%')) OR LOWER(p.invoiceNo) LIKE LOWER(CONCAT('%', :invoiceNo, '%'))) AND " +
           "(:startDate IS NULL OR p.invoiceDate >= :startDate) AND " +
           "(:endDate IS NULL OR p.invoiceDate <= :endDate) AND " +
           "(:minAmount IS NULL OR p.amount >= :minAmount) AND " +
           "(:maxAmount IS NULL OR p.amount <= :maxAmount) AND " +
           "(:detailHead IS NULL OR :detailHead = '' OR p.detailHead = :detailHead) AND " +
           "(:subHead IS NULL OR :subHead = '' OR p.subHead = :subHead) AND " +
           "(:referenceDetails IS NULL OR :referenceDetails = '' OR LOWER(p.referenceDetails) LIKE LOWER(CONCAT('%', :referenceDetails, '%'))) " +
           "ORDER BY p.id DESC")
    List<PaidBill> searchBills(
            @Param("companyName") String companyName,
            @Param("invoiceNo") String invoiceNo,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            @Param("minAmount") Double minAmount,
            @Param("maxAmount") Double maxAmount,
            @Param("detailHead") String detailHead,
            @Param("subHead") String subHead,
            @Param("referenceDetails") String referenceDetails
    );

    @Query("SELECT p FROM PaidBill p WHERE p.fullInvoiceNo IN " +
           "(SELECT p2.fullInvoiceNo FROM PaidBill p2 GROUP BY p2.fullInvoiceNo, p2.companyName HAVING COUNT(p2.id) > 1) " +
           "ORDER BY p.companyName ASC, p.fullInvoiceNo ASC, p.invoiceDate DESC")
    List<PaidBill> findDuplicateBills();

    @Query("SELECT p.billRegisterNo FROM PaidBill p WHERE p.billRegisterNo LIKE CONCAT(:year, '-%') ORDER BY p.id DESC")
    List<String> findRegisterNosByYear(@Param("year") String year);
}
