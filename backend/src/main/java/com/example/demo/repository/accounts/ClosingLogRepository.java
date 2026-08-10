package com.example.demo.repository.accounts;

import com.example.demo.entity.accounts.ClosingLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Optional;

@Repository
public interface ClosingLogRepository extends JpaRepository<ClosingLog, Long> {
    Optional<ClosingLog> findTopByClosingTypeOrderByClosingDateDesc(ClosingLog.ClosingType closingType);
    boolean existsByClosingDateAndClosingType(LocalDate closingDate, ClosingLog.ClosingType closingType);
}
