package com.example.demo.repository;

import com.example.demo.entity.A4;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface A4Repository extends JpaRepository<A4, Long> {
    List<A4> findAllByOrderByIdDesc();
    org.springframework.data.domain.Page<A4> findAllByOrderByIdDesc(org.springframework.data.domain.Pageable pageable);
    java.util.Optional<A4> findByBillRegisterNo(String billRegisterNo);
}
