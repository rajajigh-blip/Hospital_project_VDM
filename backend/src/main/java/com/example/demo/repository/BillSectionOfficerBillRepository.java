package com.example.demo.repository;

import com.example.demo.entity.BillSectionOfficerBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BillSectionOfficerBillRepository extends JpaRepository<BillSectionOfficerBill, Long> {
    Optional<BillSectionOfficerBill> findByBillRegisterNo(String billRegisterNo);
    List<BillSectionOfficerBill> findByStatusOrderByIdDesc(String status);
}
