package com.example.demo.repository;

import com.example.demo.entity.RecordRoomUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface RecordRoomUserRepository extends JpaRepository<RecordRoomUser, Long> {
    Optional<RecordRoomUser> findByUsername(String username);
}
