package com.example.demo.repository;

import com.example.demo.entity.TenderUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface TenderUserRepository extends JpaRepository<TenderUser, Long> {
    Optional<TenderUser> findByUsername(String username);
}
