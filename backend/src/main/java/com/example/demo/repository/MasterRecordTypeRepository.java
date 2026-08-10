package com.example.demo.repository;

import com.example.demo.entity.MasterRecordType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface MasterRecordTypeRepository extends JpaRepository<MasterRecordType, Long> {
    Optional<MasterRecordType> findByName(String name);
}
