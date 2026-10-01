package com.example.demo.repository;

import com.example.demo.entity.DietItemAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DietItemAssignmentRepository extends JpaRepository<DietItemAssignment, Integer> {
    List<DietItemAssignment> findAllByOrderByItemIdAsc();
}
