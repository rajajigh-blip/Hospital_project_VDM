package com.example.demo.repository;

import com.example.demo.entity.DeletedBill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DeletedBillRepository extends JpaRepository<DeletedBill, Long> {
    List<DeletedBill> findAllByOrderByDeletedAtDesc();
    Optional<DeletedBill> findByBillRegisterNo(String billRegisterNo);

    @Query("SELECT COALESCE(SUM(d.amount), 0.0) FROM DeletedBill d")
    Double sumTotalAmount();
}
