package com.example.demo.repository;

import com.example.demo.entity.ApprovedBill;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ApprovedBillRepository extends JpaRepository<ApprovedBill, Long> {
    List<ApprovedBill> findAllByOrderByApprovedAtDesc();
    org.springframework.data.domain.Page<ApprovedBill> findAllByOrderByApprovedAtDesc(org.springframework.data.domain.Pageable pageable);
}
