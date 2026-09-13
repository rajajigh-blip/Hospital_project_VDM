package com.example.demo.repository.accounts;

import com.example.demo.entity.accounts.DueSheet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface DueSheetRepository extends JpaRepository<DueSheet, Long> {
    List<DueSheet> findByEntryDateBetweenOrderByEntryDateAsc(LocalDate startDate, LocalDate endDate);
    List<DueSheet> findByEntryDateBeforeOrderByEntryDateAsc(LocalDate date);
    List<DueSheet> findByStatus(DueSheet.DueSheetStatus status);
}
