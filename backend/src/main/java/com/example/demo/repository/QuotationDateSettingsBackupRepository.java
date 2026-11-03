package com.example.demo.repository;

import com.example.demo.entity.QuotationDateSettingsBackup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuotationDateSettingsBackupRepository extends JpaRepository<QuotationDateSettingsBackup, Long> {
    List<QuotationDateSettingsBackup> findAllByOrderByBackupDateTimeDesc();
    List<QuotationDateSettingsBackup> findByReferenceNoOrderByBackupDateTimeDesc(String referenceNo);
}
