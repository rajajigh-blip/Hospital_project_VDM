package com.example.demo.repository;

import com.example.demo.entity.A2;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface A2Repository extends JpaRepository<A2, Long> {
    List<A2> findAllByOrderByIdDesc();
    org.springframework.data.domain.Page<A2> findAllByOrderByIdDesc(org.springframework.data.domain.Pageable pageable);
    java.util.Optional<A2> findByBillRegisterNo(String billRegisterNo);
}
