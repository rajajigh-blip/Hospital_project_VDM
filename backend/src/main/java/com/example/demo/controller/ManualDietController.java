package com.example.demo.controller;

import com.example.demo.entity.ManualDietRecord;
import com.example.demo.repository.ManualDietRecordRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/diet/manual")
public class ManualDietController {

    @Autowired
    private ManualDietRecordRepository repository;

    @GetMapping
    public ResponseEntity<?> getManualDiet(@RequestParam String date) {
        Optional<ManualDietRecord> record = repository.findById(date);
        if (record.isPresent()) {
            return ResponseEntity.ok(record.get());
        }
        return ResponseEntity.ok(Map.of("found", false));
    }

    @PostMapping
    public ResponseEntity<?> saveManualDiet(@RequestBody Map<String, Object> payload) {
        String date = (String) payload.get("date");
        if (date == null || date.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Date is required"));
        }

        String dataJson = (String) payload.get("dataJson");
        Number totalDiet = (Number) payload.get("totalDiet");
        Number totalSelfFood = (Number) payload.get("totalSelfFood");
        Number totalEgg = (Number) payload.get("totalEgg");

        ManualDietRecord record = repository.findById(date).orElse(new ManualDietRecord());
        record.setDietDate(date);
        record.setDataJson(dataJson);
        record.setTotalDiet(totalDiet != null ? totalDiet.intValue() : 0);
        record.setTotalSelfFood(totalSelfFood != null ? totalSelfFood.intValue() : 0);
        record.setTotalEgg(totalEgg != null ? totalEgg.intValue() : 0);
        record.setUpdatedAt(LocalDateTime.now());

        ManualDietRecord saved = repository.save(record);
        return ResponseEntity.ok(saved);
    }
}
