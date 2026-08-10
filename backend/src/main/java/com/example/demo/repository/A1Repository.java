package com.example.demo.repository;

import com.example.demo.entity.A1;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface A1Repository extends JpaRepository<A1, Long> {
    List<A1> findAllByOrderByIdDesc();
    org.springframework.data.domain.Page<A1> findAllByOrderByIdDesc(org.springframework.data.domain.Pageable pageable);
    java.util.Optional<A1> findByBillRegisterNo(String billRegisterNo);
}
