package com.example.demo.repository;

import com.example.demo.entity.ETenderCompanyMapping;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ETenderCompanyMappingRepository extends JpaRepository<ETenderCompanyMapping, Long> {
    Optional<ETenderCompanyMapping> findByCompanyId(Long companyId);
    List<ETenderCompanyMapping> findByIsActiveTrueOrderByCreatedAtDesc();
    List<ETenderCompanyMapping> findAllByOrderByCreatedAtDesc();
    boolean existsByCompanyIdAndIsActiveTrue(Long companyId);
}
