package com.example.demo.repository;

import com.example.demo.entity.MasterDepartment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface MasterDepartmentRepository extends JpaRepository<MasterDepartment, Long> {
    Optional<MasterDepartment> findByName(String name);
}
