package com.example.demo.repository;

import com.example.demo.entity.SupplyOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface SupplyOrderRepository extends JpaRepository<SupplyOrder, Long> {
    Optional<SupplyOrder> findByIndentId(Long indentId);
}
