package com.example.demo.repository;

import com.example.demo.entity.QuarterMaster;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface QuarterMasterRepository extends JpaRepository<QuarterMaster, Integer> {
}
