package com.example.demo.repository;

import com.example.demo.entity.QuotationReceived;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface QuotationReceivedRepository extends JpaRepository<QuotationReceived, Long> {
    List<QuotationReceived> findByIndentId(Long indentId);
}
