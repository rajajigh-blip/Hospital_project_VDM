package com.example.demo.controller;

import com.example.demo.entity.DietConfigRecord;
import com.example.demo.entity.DietItemAssignment;
import com.example.demo.entity.ManualDietRecord;
import com.example.demo.repository.DietConfigRecordRepository;
import com.example.demo.repository.DietItemAssignmentRepository;
import com.example.demo.repository.ManualDietRecordRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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

    @Autowired
    private DietItemAssignmentRepository dietItemAssignmentRepository;

    @Autowired(required = false)
    private ObjectMapper objectMapper;

    @Autowired(required = false)
    private com.example.demo.service.EmailService emailService;

    private static String activeUnlockOtp = null;
    private static LocalDateTime unlockOtpExpiry = null;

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

            // Also persist individual rows into dedicated relational SQL table: diet_item_supplier_assignments
            try {
                if (objectMapper == null) objectMapper = new ObjectMapper();
                List<Map<String, Object>> itemList = objectMapper.readValue(itemsJson, new TypeReference<List<Map<String, Object>>>() {});
                if (itemList != null) {
                    for (Map<String, Object> map : itemList) {
                        Integer itemId = map.get("itemId") != null ? Integer.valueOf(map.get("itemId").toString()) : null;
                        if (itemId != null) {
                            String itemName = (String) map.get("itemName");
                            String itemNameEn = (String) map.get("itemNameEn");
                            Integer contractorId = map.get("contractorId") != null ? Integer.valueOf(map.get("contractorId").toString()) : 1;
                            String contractorName = (String) map.get("contractorName");
                            String perPersonQty = map.get("perPersonQty") != null ? map.get("perPersonQty").toString() : "0.050";
                            String unit = map.get("unit") != null ? map.get("unit").toString() : "Kg";
                            Double wastageRate = map.get("wastageRate") != null ? Double.valueOf(map.get("wastageRate").toString()) : 0.0;
                            Boolean isEgg = map.get("isEgg") != null && Boolean.parseBoolean(map.get("isEgg").toString());
                            Boolean isCustom = map.get("isCustom") != null && Boolean.parseBoolean(map.get("isCustom").toString());
                            Boolean isLocked = map.get("isLocked") != null && Boolean.parseBoolean(map.get("isLocked").toString());

                            DietItemAssignment itemEntity = new DietItemAssignment(
                                itemId, itemName, itemNameEn, contractorId, contractorName,
                                perPersonQty, unit, wastageRate, isEgg, isCustom, isLocked
                            );
                            dietItemAssignmentRepository.save(itemEntity);
                        }
                    }
                }
            } catch (Exception e) {
                System.err.println("Error saving relational diet items to SQL table: " + e.getMessage());
            }
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Diet configuration saved to SQL database table successfully"));
    }

    // --- SQL TABLE EXPORT ENDPOINT ---

    @GetMapping("/assignments/sql")
    public ResponseEntity<String> getAssignmentsSqlDump() {
        List<DietItemAssignment> list = dietItemAssignmentRepository.findAllByOrderByItemIdAsc();
        StringBuilder sql = new StringBuilder();
        sql.append("-- =================================================================\n");
        sql.append("-- SQL TABLE: diet_item_supplier_assignments\n");
        sql.append("-- Government Hospital, Virudhachalam\n");
        sql.append("-- Generated: ").append(LocalDateTime.now()).append("\n");
        sql.append("-- =================================================================\n\n");
        sql.append("CREATE TABLE IF NOT EXISTS diet_item_supplier_assignments (\n");
        sql.append("    item_id INT PRIMARY KEY,\n");
        sql.append("    item_name VARCHAR(150),\n");
        sql.append("    item_name_en VARCHAR(150),\n");
        sql.append("    contractor_id INT,\n");
        sql.append("    contractor_name VARCHAR(150),\n");
        sql.append("    per_person_qty VARCHAR(50),\n");
        sql.append("    unit VARCHAR(20),\n");
        sql.append("    wastage_rate DOUBLE PRECISION,\n");
        sql.append("    is_egg BOOLEAN DEFAULT FALSE,\n");
        sql.append("    is_custom BOOLEAN DEFAULT FALSE,\n");
        sql.append("    is_locked BOOLEAN DEFAULT FALSE,\n");
        sql.append("    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n");
        sql.append(");\n\n");
        for (DietItemAssignment i : list) {
            sql.append(String.format(
                "INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (%d, '%s', '%s', %d, '%s', '%s', '%s', %f, %b, %b, %b) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n",
                i.getItemId(),
                i.getItemName() != null ? i.getItemName().replace("'", "''") : "",
                i.getItemNameEn() != null ? i.getItemNameEn().replace("'", "''") : "",
                i.getContractorId() != null ? i.getContractorId() : 1,
                i.getContractorName() != null ? i.getContractorName().replace("'", "''") : "",
                i.getPerPersonQty() != null ? i.getPerPersonQty() : "0.050",
                i.getUnit() != null ? i.getUnit() : "Kg",
                i.getWastageRate() != null ? i.getWastageRate() : 0.0,
                i.getIsEgg() != null ? i.getIsEgg() : false,
                i.getIsCustom() != null ? i.getIsCustom() : false,
                i.getIsLocked() != null ? i.getIsLocked() : false
            ));
        }
        boolean hasChilliMaster = list.stream().anyMatch(i -> i.getItemId() != null && i.getItemId() == 999);
        if (!hasChilliMaster) {
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (999, 'மிளகாய் அறவை', 'Chilli Grinding Set', 1, 'Multi-Supplier (Srinivasan B & Jamunali JM)', '1', 'Set', 0.000000, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (1001, 'காய்ந்த மிளகாய்- அறவை ஜாமான்', 'Dry Red Chilli (Grinding)', 1, 'Srinivasan B', '9.563 Kg/set', 'Kg', 0.058889, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (1002, 'கொத்தமல்லி விதை- அறவை ஜாமான்', 'Coriander Seeds (Grinding)', 1, 'Srinivasan B', '8.500 Kg/set', 'Kg', 0.058824, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (1003, 'சீரகம் அறவை ஜாமான்', 'Cumin Seeds (Grinding)', 2, 'Jamunali JM', '1.400 Kg/set', 'Kg', 0.000000, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (1004, 'மிளகு- அறவை ஜாமான்', 'Black Pepper (Grinding)', 1, 'Srinivasan B', '1.000 Kg/set', 'Kg', 0.000000, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (1005, 'வெந்தயம்- அறவை ஜாமான்', 'Fenugreek Seeds (Grinding)', 2, 'Jamunali JM', '0.600 Kg/set', 'Kg', 0.000000, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
            sql.append("INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (1006, 'மஞ்சள்- அறவை ஜாமான்', 'Turmeric (Grinding)', 1, 'Srinivasan B', '1.000 Kg/set', 'Kg', 0.000000, false, false, true) ON CONFLICT (item_id) DO UPDATE SET contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n");
        }
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"diet_item_supplier_assignments.sql\"")
            .contentType(MediaType.TEXT_PLAIN)
            .body(sql.toString());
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

    // --- FOOD ITEM LOCK / UNLOCK OTP ENDPOINTS (rajaji.gh@gmail.com) ---

    @PostMapping("/unlock-otp/request")
    public ResponseEntity<?> requestDietUnlockOtp() {
        try {
            // Generate 6-digit numeric OTP
            String otp = String.format("%06d", new java.util.Random().nextInt(900000) + 100000);
            activeUnlockOtp = otp;
            unlockOtpExpiry = LocalDateTime.now().plusMinutes(10);

            if (emailService != null) {
                emailService.sendOtpEmail("rajaji.gh@gmail.com", otp);
            }

            System.out.println("==================================================");
            System.out.println("🔐 FOOD ITEM UNLOCK OTP FOR rajaji.gh@gmail.com: " + otp);
            System.out.println("==================================================");

            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Verification OTP code has been successfully sent to rajaji.gh@gmail.com."
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500)
                    .body(Map.of("success", false, "message", "Failed to generate OTP: " + e.getMessage()));
        }
    }

    @PostMapping("/unlock-otp/verify")
    public ResponseEntity<?> verifyDietUnlockOtp(@RequestBody(required = false) Map<String, String> payload) {
        String enteredOtp = payload != null ? payload.get("otp") : null;
        if (activeUnlockOtp == null || unlockOtpExpiry == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "No active OTP request found. Please click 'Send OTP' first."));
        }
        if (LocalDateTime.now().isAfter(unlockOtpExpiry)) {
            activeUnlockOtp = null;
            unlockOtpExpiry = null;
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "The OTP code has expired. Please request a new OTP."));
        }
        if (enteredOtp == null || !enteredOtp.trim().equals(activeUnlockOtp)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Incorrect OTP entered. Authorization denied."));
        }

        // Success! Clear active OTP
        activeUnlockOtp = null;
        unlockOtpExpiry = null;

        // Unlock all rows in PostgreSQL SQL table
        try {
            List<DietItemAssignment> allItems = dietItemAssignmentRepository.findAll();
            for (DietItemAssignment item : allItems) {
                item.setIsLocked(false);
                item.setUpdatedAt(LocalDateTime.now());
                dietItemAssignmentRepository.save(item);
            }
        } catch (Exception e) {
            System.err.println("Error unlocking items in SQL table: " + e.getMessage());
        }

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "OTP verified successfully! All food item locks on this page have been opened."
        ));
    }
}
