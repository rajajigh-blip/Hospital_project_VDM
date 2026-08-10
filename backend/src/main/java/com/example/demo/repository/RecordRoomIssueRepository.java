package com.example.demo.repository;

import com.example.demo.entity.RecordRoomIssue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface RecordRoomIssueRepository extends JpaRepository<RecordRoomIssue, Long> {
    List<RecordRoomIssue> findByRecordEntryIdOrderByIdDesc(Long recordEntryId);
    List<RecordRoomIssue> findByStatus(String status);
}
