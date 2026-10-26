package com.example.demo.repository;

import com.example.demo.entity.ETenderOtpRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ETenderOtpRecordRepository extends JpaRepository<ETenderOtpRecord, Long> {
    Optional<ETenderOtpRecord> findByTenderRequirementIdAndQuarterPeriodAndCompanyId(
            String tenderRequirementId, String quarterPeriod, String companyId);

    Optional<ETenderOtpRecord> findByQuotationId(String quotationId);
}
