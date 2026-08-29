package com.example.demo.repository;

import com.example.demo.entity.CompanyApprovalRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface CompanyApprovalRequestRepository extends JpaRepository<CompanyApprovalRequest, Long> {
    List<CompanyApprovalRequest> findByStatusOrderByRequestDateDesc(String status);
    List<CompanyApprovalRequest> findAllByOrderByCreatedAtDesc();
}
