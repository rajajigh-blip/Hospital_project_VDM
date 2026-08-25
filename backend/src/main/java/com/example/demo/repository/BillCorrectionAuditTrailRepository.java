package com.example.demo.repository;

import com.example.demo.entity.BillCorrectionAuditTrail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BillCorrectionAuditTrailRepository extends JpaRepository<BillCorrectionAuditTrail, Long> {
    List<BillCorrectionAuditTrail> findByBillRegisterNoOrderByCreatedAtDesc(String billRegisterNo);
}
