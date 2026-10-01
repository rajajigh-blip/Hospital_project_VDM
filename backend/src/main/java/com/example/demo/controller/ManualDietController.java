package com.example.demo.controller;

import com.example.demo.entity.DietConfigRecord;
import com.example.demo.entity.ManualDietRecord;
import com.example.demo.repository.DietConfigRecordRepository;
import com.example.demo.repository.ManualDietRecordRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/diet")
public class ManualDietController {

    @Autowired
    private ManualDietRecordRepository manualDietRepository;

    @Autowired
    private DietConfigRecordRepository dietConfigRepository;

    // Default contractors with Code 1 = Srinivasan B, Code 2 = Jamunali JM
    private static final String DEFAULT_CONTRACTORS_JSON = "[" +
            "{\"code\":1,\"name\":\"Srinivasan B\",\"shortName\":\"Contractor 1\",\"category\":\"\"}," +
            "{\"code\":2,\"name\":\"Jamunali JM\",\"shortName\":\"Contractor 2\",\"category\":\"\"}," +
            "{\"code\":3,\"name\":\"\",\"shortName\":\"Contractor 3\",\"category\":\"\"}," +
            "{\"code\":4,\"name\":\"\",\"shortName\":\"Contractor 4\",\"category\":\"\"}," +
            "{\"code\":5,\"name\":\"\",\"shortName\":\"Contractor 5\",\"category\":\"\"}" +
            "]";

    // --- MANUAL DIET RECORD ENDPOINTS ---

    @GetMapping("/manual")
    public ResponseEntity<?> getManualDiet(@RequestParam String date) {
        Optional<ManualDietRecord> record = manualDietRepository.findById(date);
        if (record.isPresent()) {
            return ResponseEntity.ok(record.get());
        }
        return ResponseEntity.ok(Map.of("found", false));
    }

    @GetMapping("/records")
    public ResponseEntity<?> getAllManualDietRecords() {
        List<ManualDietRecord> records = manualDietRepository.findAll();
        records.sort((a, b) -> (b.getDietDate() != null && a.getDietDate() != null) 
                ? b.getDietDate().compareTo(a.getDietDate()) : 0);
        return ResponseEntity.ok(records);
    }

    @PostMapping("/manual")
    public ResponseEntity<?> saveManualDiet(@RequestBody Map<String, Object> payload) {
        String date = (String) payload.get("date");
        if (date == null || date.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Date is required"));
        }

        String dataJson = (String) payload.get("dataJson");
        Number totalDiet = (Number) payload.get("totalDiet");
        Number totalSelfFood = (Number) payload.get("totalSelfFood");
        Number totalEgg = (Number) payload.get("totalEgg");

        ManualDietRecord record = manualDietRepository.findById(date).orElse(new ManualDietRecord());
        record.setDietDate(date);
        record.setDataJson(dataJson);
        record.setTotalDiet(totalDiet != null ? totalDiet.intValue() : 0);
        record.setTotalSelfFood(totalSelfFood != null ? totalSelfFood.intValue() : 0);
        record.setTotalEgg(totalEgg != null ? totalEgg.intValue() : 0);
        record.setUpdatedAt(LocalDateTime.now());

        ManualDietRecord saved = manualDietRepository.save(record);
        return ResponseEntity.ok(saved);
    }

    // --- DIET CONFIG (CONTRACTORS & FOOD ITEMS) ENDPOINTS ---

    @GetMapping("/config")
    public ResponseEntity<?> getDietConfig() {
        Optional<DietConfigRecord> contractorsRec = dietConfigRepository.findById("contractors");
        Optional<DietConfigRecord> itemsRec = dietConfigRepository.findById("food_items");

        String contractorsJson = contractorsRec.map(DietConfigRecord::getConfigValue).orElse(DEFAULT_CONTRACTORS_JSON);
        String itemsJson = itemsRec.map(DietConfigRecord::getConfigValue).orElse(null);

        Map<String, Object> resp = new HashMap<>();
        resp.put("contractors", contractorsJson);
        resp.put("items", itemsJson);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/config")
    public ResponseEntity<?> saveDietConfig(@RequestBody Map<String, Object> payload) {
        String contractorsJson = (String) payload.get("contractors");
        String itemsJson = (String) payload.get("items");

        if (contractorsJson != null) {
            DietConfigRecord rec = dietConfigRepository.findById("contractors").orElse(new DietConfigRecord("contractors", ""));
            rec.setConfigValue(contractorsJson);
            rec.setUpdatedAt(LocalDateTime.now());
            dietConfigRepository.save(rec);
        }

        if (itemsJson != null) {
            DietConfigRecord rec = dietConfigRepository.findById("food_items").orElse(new DietConfigRecord("food_items", ""));
            rec.setConfigValue(itemsJson);
            rec.setUpdatedAt(LocalDateTime.now());
            dietConfigRepository.save(rec);
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Diet configuration saved to database successfully"));
    }

    // --- HOSPITAL DIET DB BACKUP ENDPOINT ---

    @GetMapping("/backup")
    public ResponseEntity<?> getHospitalDietBackup() {
        List<ManualDietRecord> allManualDiet = manualDietRepository.findAll();
        List<DietConfigRecord> allConfig = dietConfigRepository.findAll();

        Map<String, Object> backupData = new LinkedHashMap<>();
        backupData.put("backupType", "hospitalDiet_db_backup");
        backupData.put("hospital", "Government Hospital, Virudhachalam");
        backupData.put("timestamp", LocalDateTime.now().toString());
        backupData.put("contractorsDefault", DEFAULT_CONTRACTORS_JSON);
        backupData.put("dietConfig", allConfig);
        backupData.put("manualDietRecords", allManualDiet);

        String filename = "hospitalDiet_db_backup_" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss")) + ".json";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(backupData);
    }

    // --- HOSPITAL DIET DB RESTORE ENDPOINT ---

    @PostMapping("/restore")
    public ResponseEntity<?> restoreHospitalDietBackup(@RequestBody Map<String, Object> backupData) {
        try {
            if (backupData.containsKey("manualDietRecords")) {
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> manualRecords = (List<Map<String, Object>>) backupData.get("manualDietRecords");
                if (manualRecords != null) {
                    for (Map<String, Object> r : manualRecords) {
                        String date = (String) r.get("dietDate");
                        if (date != null && !date.trim().isEmpty()) {
                            ManualDietRecord record = manualDietRepository.findById(date).orElse(new ManualDietRecord());
                            record.setDietDate(date);
                            record.setDataJson((String) r.get("dataJson"));
                            Number td = (Number) r.get("totalDiet");
                            Number ts = (Number) r.get("totalSelfFood");
                            Number te = (Number) r.get("totalEgg");
                            record.setTotalDiet(td != null ? td.intValue() : 0);
                            record.setTotalSelfFood(ts != null ? ts.intValue() : 0);
                            record.setTotalEgg(te != null ? te.intValue() : 0);
                            record.setUpdatedAt(LocalDateTime.now());
                            manualDietRepository.save(record);
                        }
                    }
                }
            }

            if (backupData.containsKey("dietConfig")) {
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> configRecords = (List<Map<String, Object>>) backupData.get("dietConfig");
                if (configRecords != null) {
                    for (Map<String, Object> c : configRecords) {
                        String key = (String) c.get("configKey");
                        String val = (String) c.get("configValue");
                        if (key != null) {
                            DietConfigRecord rec = dietConfigRepository.findById(key).orElse(new DietConfigRecord(key, ""));
                            rec.setConfigValue(val);
                            rec.setUpdatedAt(LocalDateTime.now());
                            dietConfigRepository.save(rec);
                        }
                    }
                }
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Hospital Diet backup restored successfully!"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Restore failed: " + e.getMessage()));
        }
    }
}
