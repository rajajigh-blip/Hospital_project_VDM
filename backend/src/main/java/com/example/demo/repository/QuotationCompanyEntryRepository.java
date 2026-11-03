package com.example.demo.repository;

import com.example.demo.entity.QuotationCompanyEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface QuotationCompanyEntryRepository extends JpaRepository<QuotationCompanyEntry, Long> {
    List<QuotationCompanyEntry> findByReferenceNoOrderByIdAsc(String referenceNo);
    List<QuotationCompanyEntry> findAllByOrderByIdAsc();
    Optional<QuotationCompanyEntry> findFirstByReferenceNoAndCompanyId(String referenceNo, String companyId);
    void deleteByReferenceNo(String referenceNo);
    void deleteByReferenceNoAndCompanyId(String referenceNo, String companyId);
}
