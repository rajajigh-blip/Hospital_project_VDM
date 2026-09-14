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

    @org.springframework.data.jpa.repository.Query("SELECT MAX(d.autoNo) FROM DueSheet d")
    Long findMaxAutoNo();

    boolean existsByAutoNo(Long autoNo);
    boolean existsByAutoNoAndIdNot(Long autoNo, Long id);
    java.util.Optional<DueSheet> findByAutoNo(Long autoNo);
    java.util.Optional<DueSheet> findByDueSheetNo(String dueSheetNo);
    List<DueSheet> findByDueSheetNoIgnoreCase(String dueSheetNo);
}
