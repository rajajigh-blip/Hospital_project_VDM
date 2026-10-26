package com.example.demo.repository;

import com.example.demo.entity.ETenderCompanyQuotation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ETenderCompanyQuotationRepository extends JpaRepository<ETenderCompanyQuotation, Long> {
    Optional<ETenderCompanyQuotation> findByQuotationId(String quotationId);

    Optional<ETenderCompanyQuotation> findByTenderRequirementIdAndQuarterPeriodAndCompanyId(
            String tenderRequirementId, String quarterPeriod, String companyId);

    List<ETenderCompanyQuotation> findByTenderRequirementIdAndQuarterPeriodOrderByCompanyNameAsc(
            String tenderRequirementId, String quarterPeriod);

    List<ETenderCompanyQuotation> findByTenderRequirementIdOrderByCompanyNameAsc(
            String tenderRequirementId);
}
