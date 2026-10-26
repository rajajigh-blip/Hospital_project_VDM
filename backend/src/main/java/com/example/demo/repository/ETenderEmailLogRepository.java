package com.example.demo.repository;

import com.example.demo.entity.ETenderEmailLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ETenderEmailLogRepository extends JpaRepository<ETenderEmailLog, Long> {
    List<ETenderEmailLog> findByTenderRequirementIdAndQuarterPeriodOrderBySentTimestampDesc(
            String tenderRequirementId, String quarterPeriod);

    List<ETenderEmailLog> findByTenderRequirementIdAndQuarterPeriodAndCompanyIdOrderBySentTimestampDesc(
            String tenderRequirementId, String quarterPeriod, String companyId);
}
