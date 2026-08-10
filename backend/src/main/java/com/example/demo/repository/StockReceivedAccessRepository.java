package com.example.demo.repository;

import com.example.demo.entity.StockReceivedAccess;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StockReceivedAccessRepository extends JpaRepository<StockReceivedAccess, Long> {
    Optional<StockReceivedAccess> findByEmail(String email);
    Optional<StockReceivedAccess> findByPhoneNumber(String phoneNumber);
    List<StockReceivedAccess> findByStatus(StockReceivedAccess.Status status);
    List<StockReceivedAccess> findByStatusIn(List<StockReceivedAccess.Status> statuses);
}

