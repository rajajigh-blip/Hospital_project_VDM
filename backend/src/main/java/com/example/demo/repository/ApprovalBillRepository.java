package com.example.demo.repository;

import com.example.demo.entity.ApprovalBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ApprovalBillRepository extends JpaRepository<ApprovalBill, Long> {
    List<ApprovalBill> findAllByOrderByForwardedAtDesc();
    List<ApprovalBill> findByApprovalStatusOrderByForwardedAtDesc(String approvalStatus);
    org.springframework.data.domain.Page<ApprovalBill> findByApprovalStatusOrderByForwardedAtDesc(String approvalStatus, org.springframework.data.domain.Pageable pageable);
    Optional<ApprovalBill> findByBillRegisterNo(String billRegisterNo);
}
