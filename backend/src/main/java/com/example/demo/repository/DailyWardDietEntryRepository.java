package com.example.demo.repository;

import com.example.demo.entity.DailyWardDietEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DailyWardDietEntryRepository extends JpaRepository<DailyWardDietEntry, Long> {
    List<DailyWardDietEntry> findByDietDateOrderByIdAsc(String dietDate);
    Optional<DailyWardDietEntry> findByDietDateAndWardId(String dietDate, String wardId);
    void deleteByDietDate(String dietDate);
}
