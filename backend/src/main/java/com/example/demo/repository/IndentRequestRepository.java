package com.example.demo.repository;

import com.example.demo.entity.IndentRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface IndentRequestRepository extends JpaRepository<IndentRequest, Long> {
}
