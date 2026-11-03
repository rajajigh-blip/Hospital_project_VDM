package com.example.demo.repository;

import com.example.demo.entity.TenderAuditHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TenderAuditHistoryRepository extends JpaRepository<TenderAuditHistory, Long> {
    List<TenderAuditHistory> findAllByOrderByDateTimeDesc();
    List<TenderAuditHistory> findByReferenceNoOrderByDateTimeDesc(String referenceNo);
    List<TenderAuditHistory> findByUserRoleOrderByDateTimeDesc(String userRole);
}
