package com.example.demo.repository;

import com.example.demo.entity.RecordRoomAuditTrail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RecordRoomAuditTrailRepository extends JpaRepository<RecordRoomAuditTrail, Long> {
}
