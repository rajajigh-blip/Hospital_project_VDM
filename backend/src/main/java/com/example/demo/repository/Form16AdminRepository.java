package com.example.demo.repository;

import com.example.demo.entity.Form16Admin;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface Form16AdminRepository extends JpaRepository<Form16Admin, Long> {
    Optional<Form16Admin> findByUsername(String username);
}
