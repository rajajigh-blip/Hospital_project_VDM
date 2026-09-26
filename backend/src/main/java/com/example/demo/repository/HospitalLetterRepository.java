package com.example.demo.repository;

import com.example.demo.entity.HospitalLetter;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface HospitalLetterRepository extends JpaRepository<HospitalLetter, Long> {
    List<HospitalLetter> findByStatus(String status);
    List<HospitalLetter> findByStatusIn(List<String> statuses);
    List<HospitalLetter> findByAssignedAssistant(String assignedAssistant);
    List<HospitalLetter> findByStatusAndAssignedAssistant(String status, String assignedAssistant);
}
