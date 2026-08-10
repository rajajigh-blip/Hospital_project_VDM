package com.example.demo.repository;

import com.example.demo.entity.RecordRoomEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface RecordRoomEntryRepository extends JpaRepository<RecordRoomEntry, Long> {
    List<RecordRoomEntry> findByRecordNameAndDepartmentOrderByEndDateDesc(String recordName, String department);
    List<RecordRoomEntry> findByLetterNumberAndDepartmentOrderByEndDateDesc(String letterNumber, String department);
    
    @Query("SELECT r FROM RecordRoomEntry r WHERE r.almirahNumber = :almirah")
    List<RecordRoomEntry> findByAlmirahNumber(@Param("almirah") String almirah);
    
    // Find the absolute latest entry globally or by type to auto-suggest previous location
    RecordRoomEntry findFirstByOrderByIdDesc();
}
