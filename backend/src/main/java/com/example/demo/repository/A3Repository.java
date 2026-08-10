package com.example.demo.repository;

import com.example.demo.entity.A3;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface A3Repository extends JpaRepository<A3, Long> {
    List<A3> findAllByOrderByIdDesc();
    org.springframework.data.domain.Page<A3> findAllByOrderByIdDesc(org.springframework.data.domain.Pageable pageable);
    java.util.Optional<A3> findByBillRegisterNo(String billRegisterNo);
}
