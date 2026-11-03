package com.example.demo.repository;

import com.example.demo.entity.QuotationDateSettings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface QuotationDateSettingsRepository extends JpaRepository<QuotationDateSettings, Long> {
    List<QuotationDateSettings> findAllByOrderBySavedDateTimeDesc();
    List<QuotationDateSettings> findByReferenceNoOrderBySavedDateTimeDesc(String referenceNo);
    Optional<QuotationDateSettings> findFirstByReferenceNoAndFinancialYearAndQuotationPeriodOrderByIdDesc(
            String referenceNo, String financialYear, String quotationPeriod);
    Optional<QuotationDateSettings> findFirstByReferenceNoOrderBySavedDateTimeDesc(String referenceNo);
}
