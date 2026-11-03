package com.example.demo.controller;

import com.example.demo.entity.DailyWardDietEntry;
import com.example.demo.entity.DietConfigRecord;
import com.example.demo.entity.DietItemAssignment;
import com.example.demo.entity.DietReceivedRecord;
import com.example.demo.entity.ManualDietRecord;
import com.example.demo.repository.DailyWardDietEntryRepository;
import com.example.demo.repository.DietConfigRecordRepository;
import com.example.demo.repository.DietItemAssignmentRepository;
import com.example.demo.repository.DietReceivedRecordRepository;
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
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/diet")
public class ManualDietController {

    @Autowired
    private ManualDietRecordRepository manualDietRepository;

    @Autowired(required = false)
    private DailyWardDietEntryRepository dailyWardDietEntryRepository;

    @Autowired
    private DietConfigRecordRepository dietConfigRepository;

    @Autowired
    private DietItemAssignmentRepository dietItemAssignmentRepository;

    @Autowired
    private DietReceivedRecordRepository dietReceivedRecordRepository;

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

    @GetMapping("/daily-entries")
    public ResponseEntity<?> getDailyWardDietEntries(@RequestParam String date) {
        if (dailyWardDietEntryRepository == null) {
            return ResponseEntity.ok(Collections.emptyList());
        }
        return ResponseEntity.ok(dailyWardDietEntryRepository.findByDietDateOrderByIdAsc(date));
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

        int computedTotalDiet = totalDiet != null ? Math.max(0, totalDiet.intValue()) : 0;
        int computedTotalSelfFood = totalSelfFood != null ? Math.max(0, totalSelfFood.intValue()) : 0;
        int computedTotalEgg = totalEgg != null ? Math.max(0, totalEgg.intValue()) : 0;

        if (dataJson != null && !dataJson.trim().isEmpty()) {
            try {
                if (objectMapper == null) objectMapper = new ObjectMapper();
                Map<String, Object> parsedObj = objectMapper.readValue(dataJson, new TypeReference<Map<String, Object>>() {});
                Object rowsObj = parsedObj != null ? parsedObj.get("rows") : null;
                if (rowsObj instanceof List<?>) {
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> rowsList = (List<Map<String, Object>>) rowsObj;
                    int sumDiet = 0;
                    int sumSelfFood = 0;
                    int sumEgg = 0;
                    String[] dateParts = date.trim().split("-");
                    String displayDate = dateParts.length == 3
                            ? (dateParts[2] + "-" + dateParts[1] + "-" + dateParts[0])
                            : date;

                    Set<String> seenWardIds = new HashSet<>();
                    for (int idx = 0; idx < rowsList.size(); idx++) {
                        Map<String, Object> rowMap = rowsList.get(idx);
                        if (rowMap == null) continue;
                        rowMap.put("isLocked", false);

                        String wardName = rowMap.get("wardName") != null ? rowMap.get("wardName").toString().trim() : ("Ward-" + (idx + 1));
                        String wardCode = rowMap.get("wardCode") != null ? rowMap.get("wardCode").toString().trim() : "";
                        if (wardCode.isEmpty()) {
                            wardCode = wardName.contains(" - ") ? wardName.split(" - ")[0].trim() : wardName;
                        }
                        String uniqueWardKey = seenWardIds.contains(wardCode) ? (wardCode + "#" + (idx + 1)) : wardCode;
                        seenWardIds.add(uniqueWardKey);

                        int dCount = 0;
                        int sCount = 0;
                        int eCount = 0;
                        try { if (rowMap.get("dietCount") != null) dCount = Math.max(0, Integer.parseInt(rowMap.get("dietCount").toString())); } catch (Exception ignored) {}
                        try { if (rowMap.get("selfFoodCount") != null) sCount = Math.max(0, Integer.parseInt(rowMap.get("selfFoodCount").toString())); } catch (Exception ignored) {}
                        try { if (rowMap.get("eggCount") != null) eCount = Math.max(0, Integer.parseInt(rowMap.get("eggCount").toString())); } catch (Exception ignored) {}
                        String remarks = rowMap.get("remarks") != null ? rowMap.get("remarks").toString() : "";

                        sumDiet += dCount;
                        sumSelfFood += sCount;
                        sumEgg += eCount;

                        if (dailyWardDietEntryRepository != null) {
                            DailyWardDietEntry entry = dailyWardDietEntryRepository
                                    .findByDietDateAndWardId(date, uniqueWardKey)
                                    .orElse(new DailyWardDietEntry());
                            entry.setDietDate(date);
                            entry.setDisplayDate(displayDate);
                            entry.setWardId(uniqueWardKey);
                            entry.setWardName(wardName);
                            entry.setDietCount(dCount);
                            entry.setSelfFoodCount(sCount);
                            entry.setEggCount(eCount);
                            entry.setRemarks(remarks);
                            entry.setUpdatedAt(LocalDateTime.now());
                            dailyWardDietEntryRepository.save(entry);
                        }
                    }
                    parsedObj.put("isLocked", false);
                    dataJson = objectMapper.writeValueAsString(parsedObj);
                    computedTotalDiet = sumDiet;
                    computedTotalSelfFood = sumSelfFood;
                    computedTotalEgg = sumEgg;
                }
            } catch (Exception e) {
                System.err.println("Warning syncing daily_ward_diet_entries: " + e.getMessage());
            }
        }

        ManualDietRecord record = manualDietRepository.findById(date).orElse(new ManualDietRecord());
        record.setDietDate(date);
        record.setDataJson(dataJson);
        record.setTotalDiet(computedTotalDiet);
        record.setTotalSelfFood(computedTotalSelfFood);
        record.setTotalEgg(computedTotalEgg);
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

                            Double approvedRate = 0.0;
                            if (map.get("approvedRate") != null) {
                                try { approvedRate = Double.valueOf(map.get("approvedRate").toString()); } catch (Exception ignored) {}
                            } else if (map.get("rate") != null) {
                                try { approvedRate = Double.valueOf(map.get("rate").toString()); } catch (Exception ignored) {}
                            }

                            DietItemAssignment itemEntity = new DietItemAssignment(
                                itemId, itemName, itemNameEn, approvedRate, contractorId, contractorName,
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
        sql.append("    approved_rate NUMERIC(10, 2) DEFAULT 0.00,\n");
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
                Locale.US,
                "INSERT INTO diet_item_supplier_assignments (item_id, item_name, item_name_en, approved_rate, contractor_id, contractor_name, per_person_qty, unit, wastage_rate, is_egg, is_custom, is_locked) VALUES (%d, '%s', '%s', %.2f, %d, '%s', '%s', '%s', %f, %b, %b, %b) ON CONFLICT (item_id) DO UPDATE SET approved_rate = EXCLUDED.approved_rate, contractor_id = EXCLUDED.contractor_id, contractor_name = EXCLUDED.contractor_name, per_person_qty = EXCLUDED.per_person_qty, unit = EXCLUDED.unit, wastage_rate = EXCLUDED.wastage_rate, is_locked = EXCLUDED.is_locked, updated_at = CURRENT_TIMESTAMP;\n",
                i.getItemId(),
                i.getItemName() != null ? i.getItemName().replace("'", "''") : "",
                i.getItemNameEn() != null ? i.getItemNameEn().replace("'", "''") : "",
                i.getApprovedRate() != null ? i.getApprovedRate() : 0.0,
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
        backupData.put("dietReceivedRecords", dietReceivedRecordRepository.findAll());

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

            if (backupData.containsKey("dietReceivedRecords")) {
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> receivedRecords = (List<Map<String, Object>>) backupData.get("dietReceivedRecords");
                if (receivedRecords != null) {
                    for (Map<String, Object> r : receivedRecords) {
                        String date = (String) r.get("receivedDate");
                        if (date != null && !date.trim().isEmpty()) {
                            DietReceivedRecord record = dietReceivedRecordRepository.findById(date).orElse(new DietReceivedRecord());
                            record.setReceivedDate(date);
                            record.setDataJson((String) r.get("dataJson"));
                            Number ta = (Number) r.get("totalAmount");
                            record.setTotalAmount(ta != null ? ta.doubleValue() : 0.0);
                            Number ti = (Number) r.get("totalItems");
                            record.setTotalItems(ti != null ? ti.intValue() : 0);
                            record.setIsLocked(r.get("isLocked") != null && Boolean.parseBoolean(r.get("isLocked").toString()));
                            record.setReceivedBy((String) r.get("receivedBy"));
                            record.setUpdatedAt(LocalDateTime.now());
                            dietReceivedRecordRepository.save(record);
                        }
                    }
                }
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Hospital Diet backup restored successfully!"));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Restore failed: " + e.getMessage()));
        }
    }

    // --- DIET ITEMS RECEIVED RECORD ENDPOINTS ---

    @GetMapping("/received/{date}")
    public ResponseEntity<?> getDietReceivedRecord(@PathVariable String date) {
        Optional<DietReceivedRecord> record = dietReceivedRecordRepository.findById(date);
        if (record.isPresent()) {
            return ResponseEntity.ok(record.get());
        }
        return ResponseEntity.ok(Map.of("receivedDate", date, "exists", false));
    }

    @PostMapping("/received")
    public ResponseEntity<?> saveDietReceivedRecord(@RequestBody Map<String, Object> payload) {
        try {
            String date = (String) payload.get("receivedDate");
            if (date == null || date.trim().isEmpty()) {
                date = (String) payload.get("date");
            }
            if (date == null || date.trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Received date is required"));
            }

            String dataJson = (String) payload.get("dataJson");
            Number totalAmountNum = (Number) payload.get("totalAmount");
            Double totalAmount = totalAmountNum != null ? totalAmountNum.doubleValue() : 0.0;
            Number totalItemsNum = (Number) payload.get("totalItems");
            Integer totalItems = totalItemsNum != null ? totalItemsNum.intValue() : 0;
            Boolean isLocked = payload.get("isLocked") != null && Boolean.parseBoolean(payload.get("isLocked").toString());
            String receivedBy = (String) payload.get("receivedBy");

            DietReceivedRecord record = dietReceivedRecordRepository.findById(date).orElse(new DietReceivedRecord());
            record.setReceivedDate(date);
            record.setDataJson(dataJson);
            record.setTotalAmount(totalAmount);
            record.setTotalItems(totalItems);
            record.setIsLocked(isLocked);
            record.setReceivedBy(receivedBy);
            record.setUpdatedAt(LocalDateTime.now());
            dietReceivedRecordRepository.save(record);

            return ResponseEntity.ok(Map.of(
                "status", "SUCCESS",
                "message", "Diet received record saved successfully",
                "date", date,
                "isLocked", isLocked
            ));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/received/all")
    public ResponseEntity<?> getAllDietReceivedRecords() {
        return ResponseEntity.ok(dietReceivedRecordRepository.findAll());
    }

    @GetMapping("/received/sql/{date}")
    public ResponseEntity<?> getDietReceivedSql(@PathVariable String date) {
        Optional<DietReceivedRecord> recordOpt = dietReceivedRecordRepository.findById(date);
        StringBuilder sql = new StringBuilder();
        sql.append("-- ================================================================\n");
        sql.append("-- Government Hospital, Virudhachalam - Diet Items Received SQL Dump\n");
        sql.append("-- Generated: ").append(LocalDateTime.now().toString()).append("\n");
        sql.append("-- Date: ").append(date).append("\n");
        sql.append("-- ================================================================\n\n");

        sql.append("CREATE TABLE IF NOT EXISTS diet_received_records (\n");
        sql.append("    received_date VARCHAR(30) PRIMARY KEY,\n");
        sql.append("    data_json TEXT,\n");
        sql.append("    total_amount DOUBLE PRECISION,\n");
        sql.append("    total_items INTEGER,\n");
        sql.append("    is_locked BOOLEAN DEFAULT FALSE,\n");
        sql.append("    received_by VARCHAR(150),\n");
        sql.append("    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n");
        sql.append(");\n\n");

        if (recordOpt.isPresent()) {
            DietReceivedRecord r = recordOpt.get();
            String escapedJson = r.getDataJson() != null ? r.getDataJson().replace("'", "''") : "[]";
            String escapedBy = r.getReceivedBy() != null ? r.getReceivedBy().replace("'", "''") : "";
            sql.append(String.format(
                Locale.US,
                "INSERT INTO diet_received_records (received_date, data_json, total_amount, total_items, is_locked, received_by, updated_at) VALUES ('%s', '%s', %.2f, %d, %b, '%s', CURRENT_TIMESTAMP) ON CONFLICT (received_date) DO UPDATE SET data_json = EXCLUDED.data_json, total_amount = EXCLUDED.total_amount, total_items = EXCLUDED.total_items, is_locked = EXCLUDED.is_locked, received_by = EXCLUDED.received_by, updated_at = CURRENT_TIMESTAMP;\n",
                r.getReceivedDate(),
                escapedJson,
                r.getTotalAmount() != null ? r.getTotalAmount() : 0.0,
                r.getTotalItems() != null ? r.getTotalItems() : 0,
                r.getIsLocked() != null ? r.getIsLocked() : false,
                escapedBy
            ));
        }

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"diet_received_" + date + ".sql\"")
            .contentType(MediaType.TEXT_PLAIN)
            .body(sql.toString());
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

    // --- CONTRACTOR-WISE EMAIL DISPATCH ENDPOINT ---

    @PostMapping("/send-contractor-emails")
    public ResponseEntity<?> sendContractorEmails(@RequestBody Map<String, Object> payload) {
        try {
            String date = (String) payload.getOrDefault("date", "");
            Number totalDiet = (Number) payload.getOrDefault("totalDiet", 0);
            Number totalEgg = (Number) payload.getOrDefault("totalEgg", 0);
            String contractor1Name = (String) payload.getOrDefault("contractor1Name", "Srinivasan B");
            String contractor2Name = (String) payload.getOrDefault("contractor2Name", "Jamunali JM");

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> rawC1 = (List<Map<String, Object>>) payload.getOrDefault("contractor1Items", Collections.emptyList());
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> rawC2 = (List<Map<String, Object>>) payload.getOrDefault("contractor2Items", Collections.emptyList());

            List<Map<String, Object>> c1Items = rawC1.stream().filter(this::isPositiveItem).collect(Collectors.toList());
            List<Map<String, Object>> c2Items = rawC2.stream().filter(this::isPositiveItem).collect(Collectors.toList());

            LocalDateTime now = LocalDateTime.now();
            String sentDateFormatted = now.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
            String sentTimeFormatted = now.format(DateTimeFormatter.ofPattern("hh:mm:ss a"));

            String dateFormatted = date;
            if (date != null && date.contains("-")) {
                String[] parts = date.split("-");
                if (parts.length == 3) {
                    dateFormatted = parts[2] + "/" + parts[1] + "/" + parts[0];
                }
            }

            // 1. Send Contractor 1 email (srinivasanbalu23@gmail.com) ONLY with Contractor 1 items
            String c1Email = "srinivasanbalu23@gmail.com";
            String c1Subject = "GH Virudhachalam - Diet Requirement: Contractor 1 (" + contractor1Name + ") - Date: " + dateFormatted;
            String c1Html = buildContractorEmailHtml("Contractor 1", contractor1Name, dateFormatted, totalDiet, totalEgg, c1Items, sentDateFormatted, sentTimeFormatted);
            if (emailService != null) {
                emailService.sendHtmlEmail(new String[]{c1Email}, c1Subject, c1Html);
            }

            // 2. Send Contractor 2 email (jamoonali7@gmail.com) ONLY with Contractor 2 items
            String c2Email = "jamoonali7@gmail.com";
            String c2Subject = "GH Virudhachalam - Diet Requirement: Contractor 2 (" + contractor2Name + ") - Date: " + dateFormatted;
            String c2Html = buildContractorEmailHtml("Contractor 2", contractor2Name, dateFormatted, totalDiet, totalEgg, c2Items, sentDateFormatted, sentTimeFormatted);
            if (emailService != null) {
                emailService.sendHtmlEmail(new String[]{c2Email}, c2Subject, c2Html);
            }

            // 3. Send Consolidated Report to viruthachalamgh@gmail.com and rajaji.gh@gmail.com
            String[] officialEmails = new String[]{"viruthachalamgh@gmail.com", "rajaji.gh@gmail.com"};
            String reportSubject = "GH Virudhachalam - Diet Dispatch Confirmation Report - Date: " + dateFormatted + " (" + sentDateFormatted + " " + sentTimeFormatted + ")";
            String reportHtml = buildConsolidatedReportHtml(dateFormatted, totalDiet, totalEgg, contractor1Name, c1Email, c1Items, contractor2Name, c2Email, c2Items, sentDateFormatted, sentTimeFormatted);
            if (emailService != null) {
                emailService.sendHtmlEmail(officialEmails, reportSubject, reportHtml);
            }

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("sentDate", sentDateFormatted);
            resp.put("sentTime", sentTimeFormatted);
            resp.put("contractor1Email", c1Email);
            resp.put("contractor2Email", c2Email);
            resp.put("officialEmails", Arrays.asList(officialEmails));
            resp.put("c1ItemCount", c1Items.size());
            resp.put("c2ItemCount", c2Items.size());
            resp.put("message", "Emails sent successfully to contractors and official hospital emails!");

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "error", e.getMessage()));
        }
    }

    // --- DIET ITEMS RECEIVED CONTRACTOR EMAIL DISPATCH ENDPOINT ---

    @PostMapping("/send-received-contractor-emails")
    public ResponseEntity<?> sendReceivedContractorEmails(@RequestBody Map<String, Object> payload) {
        try {
            String date = (String) payload.getOrDefault("date", "");
            String receivedBy = (String) payload.getOrDefault("receivedBy", "Staff Nurse / Diet In-Charge");
            Number totalAmount = (Number) payload.getOrDefault("totalAmount", 0.0);

            @SuppressWarnings("unchecked")
            List<Map<String, Object>> items = (List<Map<String, Object>>) payload.getOrDefault("items", Collections.emptyList());

            List<Map<String, Object>> c1Items = items.stream()
                .filter(it -> {
                    Object cid = it.get("contractorId");
                    return cid != null && (cid.toString().equals("1") || cid.toString().equals("C-1"));
                })
                .collect(Collectors.toList());

            List<Map<String, Object>> c2Items = items.stream()
                .filter(it -> {
                    Object cid = it.get("contractorId");
                    return cid != null && (cid.toString().equals("2") || cid.toString().equals("C-2"));
                })
                .collect(Collectors.toList());

            LocalDateTime now = LocalDateTime.now();
            String sentDateFormatted = now.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
            String sentTimeFormatted = now.format(DateTimeFormatter.ofPattern("hh:mm:ss a"));

            String dateFormatted = date;
            if (date != null && date.contains("-")) {
                String[] parts = date.split("-");
                if (parts.length == 3) {
                    dateFormatted = parts[2] + "/" + parts[1] + "/" + parts[0];
                }
            }

            // 1. Send to Contractor 1 (srinivasanbalu23@gmail.com)
            String c1Email = "srinivasanbalu23@gmail.com";
            if (!c1Items.isEmpty()) {
                String c1Subject = "GH Virudhachalam - Diet Items Received Register: Contractor 1 (Srinivasan B) - Date: " + dateFormatted;
                String c1Html = buildReceivedContractorEmailHtml("Contractor 1", "Srinivasan B", dateFormatted, receivedBy, c1Items, sentDateFormatted, sentTimeFormatted);
                if (emailService != null) {
                    emailService.sendHtmlEmail(new String[]{c1Email}, c1Subject, c1Html);
                }
            }

            // 2. Send to Contractor 2 (jamoonali7@gmail.com)
            String c2Email = "jamoonali7@gmail.com";
            if (!c2Items.isEmpty()) {
                String c2Subject = "GH Virudhachalam - Diet Items Received Register: Contractor 2 (Jamunali JM) - Date: " + dateFormatted;
                String c2Html = buildReceivedContractorEmailHtml("Contractor 2", "Jamunali JM", dateFormatted, receivedBy, c2Items, sentDateFormatted, sentTimeFormatted);
                if (emailService != null) {
                    emailService.sendHtmlEmail(new String[]{c2Email}, c2Subject, c2Html);
                }
            }

            // 3. Send Consolidated Received Register to officials
            String[] officialEmails = new String[]{"viruthachalamgh@gmail.com", "rajaji.gh@gmail.com"};
            String reportSubject = "GH Virudhachalam - Diet Items Received Register (Consolidated) - Date: " + dateFormatted;
            String reportHtml = buildReceivedConsolidatedReportHtml(dateFormatted, receivedBy, totalAmount, items, sentDateFormatted, sentTimeFormatted);
            if (emailService != null) {
                emailService.sendHtmlEmail(officialEmails, reportSubject, reportHtml);
            }

            Map<String, Object> resp = new HashMap<>();
            resp.put("success", true);
            resp.put("sentDate", sentDateFormatted);
            resp.put("sentTime", sentTimeFormatted);
            resp.put("c1ItemCount", c1Items.size());
            resp.put("c2ItemCount", c2Items.size());
            resp.put("totalItems", items.size());
            resp.put("message", "Diet received register emailed successfully to contractors and hospital administration!");

            return ResponseEntity.ok(resp);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "error", e.getMessage()));
        }
    }

    private String buildReceivedContractorEmailHtml(String contractorCode, String contractorName, String dateStr, String receivedBy, List<Map<String, Object>> items, String sentDate, String sentTime) {
        StringBuilder sb = new StringBuilder();
        sb.append("<div style='font-family: Arial, sans-serif; max-width: 820px; margin: 0 auto; padding: 20px; border: 2px solid #059669; border-radius: 10px; background-color: #ffffff;'>");
        sb.append("<div style='text-align: center; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 15px;'>");
        sb.append("<h2 style='margin: 0; color: #047857; font-size: 20px;'>அரசு தலைமை மருத்துவமனை, விருத்தாசலம்</h2>");
        sb.append("<h4 style='margin: 4px 0 0 0; color: #334155; font-size: 14px;'>Government Hospital, Virudhachalam • Diet Items Received Register</h4>");
        sb.append("<div style='display: inline-block; margin-top: 8px; background-color: #ecfdf5; color: #065f46; padding: 4px 14px; border-radius: 4px; font-weight: bold; font-size: 13px; border: 1px solid #a7f3d0;'>");
        sb.append(contractorCode).append(" (").append(contractorName).append(") - வரப்பெற்ற உணவுப் பொருட்கள் விவரம்");
        sb.append("</div>");
        sb.append("</div>");

        sb.append("<div style='background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 15px; font-size: 13px;'>");
        sb.append("<table style='width: 100%; border-collapse: collapse;'>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>தேதி (Received Date):</strong> ").append(dateStr).append("</td>");
        sb.append("<td style='padding: 3px 0; text-align: right;'><strong>பதிவு செய்தவர்:</strong> ").append(receivedBy).append("</td>");
        sb.append("</tr>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>அனுப்பப்பட்ட நேரம்:</strong> ").append(sentDate).append(" ").append(sentTime).append("</td>");
        sb.append("<td style='padding: 3px 0; text-align: right;'><strong>பொருட்கள் எண்ணிக்கை:</strong> ").append(items.size()).append("</td>");
        sb.append("</tr>");
        sb.append("</table>");
        sb.append("</div>");

        sb.append(buildReceivedItemsTableHtml(items));

        sb.append("<div style='margin-top: 20px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center;'>");
        sb.append("தமிழ்நாடு அரசு மருத்துவமனை உணவுப் பொருட்கள் வரவு பதிவேடு (Diet Items Received Register) • தானாக உருவாக்கப்பட்ட அறிக்கை.<br />");
        sb.append("Govt Hospital Virudhachalam • Diet Section");
        sb.append("</div>");
        sb.append("</div>");
        return sb.toString();
    }

    private String buildReceivedConsolidatedReportHtml(String dateStr, String receivedBy, Number totalAmount, List<Map<String, Object>> items, String sentDate, String sentTime) {
        StringBuilder sb = new StringBuilder();
        sb.append("<div style='font-family: Arial, sans-serif; max-width: 860px; margin: 0 auto; padding: 20px; border: 2px solid #0f3b8c; border-radius: 10px; background-color: #ffffff;'>");
        sb.append("<div style='text-align: center; border-bottom: 2px solid #0f3b8c; padding-bottom: 12px; margin-bottom: 15px;'>");
        sb.append("<h2 style='margin: 0; color: #0f3b8c; font-size: 22px;'>அரசு தலைமை மருத்துவமனை, விருத்தாசலம்</h2>");
        sb.append("<h3 style='margin: 4px 0 0 0; color: #1e3a8a; font-size: 16px;'>உணவுப் பொருட்கள் பெறப்பட்ட பதிவேடு - ஒருங்கிணைந்த அறிக்கை (Consolidated Received Register)</h3>");
        sb.append("</div>");

        sb.append("<div style='background-color: #ecfdf5; border: 1.5px solid #10b981; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;'>");
        sb.append("<table style='width: 100%; border-collapse: collapse; font-size: 13px; color: #0f172a;'>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>வரவு தேதி (Date):</strong> ").append(dateStr).append("</td>");
        sb.append("<td style='padding: 3px 0; text-align: right;'><strong>பதிவு செய்தவர்:</strong> ").append(receivedBy).append("</td>");
        sb.append("</tr>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>அனுப்பப்பட்ட நாள் & நேரம்:</strong> ").append(sentDate).append(" ").append(sentTime).append("</td>");
        sb.append("<td style='padding: 3px 0; text-align: right;'><strong>மொத்த தொகை:</strong> ₹ ").append(totalAmount != null ? String.format("%.2f", totalAmount.doubleValue()) : "0.00").append("</td>");
        sb.append("</tr>");
        sb.append("</table>");
        sb.append("</div>");

        sb.append(buildReceivedItemsTableHtml(items));

        sb.append("<div style='margin-top: 25px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 12px; color: #64748b; text-align: center;'>");
        sb.append("அரசு தலைமை மருத்துவமனை, விருத்தாசலம் • Diet Items Received Register • Verified Copy<br />");
        sb.append("அதிகாரப்பூர்வ நகல்: viruthachalamgh@gmail.com, rajaji.gh@gmail.com");
        sb.append("</div>");
        sb.append("</div>");
        return sb.toString();
    }

    private String buildReceivedItemsTableHtml(List<Map<String, Object>> items) {
        StringBuilder sb = new StringBuilder();
        sb.append("<table style='width: 100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; margin: 0;'>");
        sb.append("<thead>");
        sb.append("<tr style='background-color: #0f3b8c; color: #ffffff;'>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 5px; width: 35px; text-align: center;'>#</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left;'>உணவுப் பொருள் / Item</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 55px; text-align: center;'>Unit</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 75px; text-align: right;'>Req Qty</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 75px; text-align: right;'>Supplied</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 65px; text-align: right;'>Wastage</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 75px; text-align: right;'>Net Accepted</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 75px; text-align: right;'>Rate ₹</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 7px 6px; width: 85px; text-align: right;'>Total ₹</th>");
        sb.append("</tr>");
        sb.append("</thead>");
        sb.append("<tbody>");

        int slNo = 1;
        double grandTotal = 0.0;
        for (Map<String, Object> it : items) {
            String name = (String) it.getOrDefault("itemName", "");
            String nameEn = (String) it.getOrDefault("itemNameEn", "");
            String unit = (String) it.getOrDefault("unit", "Kg");
            Object reqQty = it.getOrDefault("requiredQty", "0");
            Object supQty = it.getOrDefault("suppliedQty", "0");
            Object wstQty = it.getOrDefault("wastageQty", "0");
            Object netQty = it.getOrDefault("netAcceptedQty", "0");
            Object rate = it.getOrDefault("approvedRate", "0");
            Object tot = it.getOrDefault("totalAmount", "0");

            double itemTot = 0.0;
            try { itemTot = Double.parseDouble(tot.toString().replace(",", "")); } catch (Exception ignored) {}
            grandTotal += itemTot;

            String rowBg = (slNo % 2 == 0) ? "#f8fafc" : "#ffffff";
            sb.append("<tr style='background-color: ").append(rowBg).append(";'>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: center;'>").append(slNo++).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px 8px;'><strong>").append(name).append("</strong>");
            if (nameEn != null && !nameEn.isEmpty()) {
                sb.append("<br /><span style='font-size: 10.5px; color: #64748b;'>").append(nameEn).append("</span>");
            }
            sb.append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: center;'>").append(unit).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: right;'>").append(reqQty).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: right; color: #1d4ed8; font-weight: bold;'>").append(supQty).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: right; color: #b91c1c;'>").append(wstQty).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: right; color: #047857; font-weight: bold;'>").append(netQty).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: right;'>₹ ").append(rate).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: right; font-weight: bold; color: #15803d;'>₹ ").append(tot).append("</td>");
            sb.append("</tr>");
        }

        // Summary row
        sb.append("<tr style='background-color: #0f172a; color: #ffffff; font-weight: bold;'>");
        sb.append("<td colspan='8' style='border: 1px solid #cbd5e1; padding: 8px; text-align: right;'>TOTAL AMOUNT:</td>");
        sb.append("<td style='border: 1px solid #cbd5e1; padding: 8px; text-align: right; color: #4ade80;'>₹ ").append(String.format("%.2f", grandTotal)).append("</td>");
        sb.append("</tr>");

        sb.append("</tbody>");
        sb.append("</table>");
        return sb.toString();
    }

    private String buildContractorEmailHtml(String contractorCode, String contractorName, String dateStr, Number totalDiet, Number totalEgg, List<Map<String, Object>> items, String sentDate, String sentTime) {
        StringBuilder sb = new StringBuilder();
        sb.append("<div style='font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; padding: 20px; border: 1.5px solid #0f3b8c; border-radius: 10px; background-color: #ffffff;'>");
        
        // Header
        sb.append("<div style='text-align: center; border-bottom: 2px solid #0f3b8c; padding-bottom: 12px; margin-bottom: 15px;'>");
        sb.append("<h2 style='margin: 0; color: #0f3b8c; font-size: 20px;'>அரசு தலைமை மருத்துவமனை, விருத்தாசலம்</h2>");
        sb.append("<h4 style='margin: 4px 0 0 0; color: #334155; font-size: 14px;'>Government Hospital, Virudhachalam • Cuddalore District</h4>");
        sb.append("<div style='display: inline-block; margin-top: 8px; background-color: #e0f2fe; color: #0369a1; padding: 3px 12px; border-radius: 4px; font-weight: bold; font-size: 13px;'>");
        sb.append(contractorCode).append(" (").append(contractorName).append(") - DIET REQUIREMENT");
        sb.append("</div>");
        sb.append("</div>");

        // Metadata Info Box
        sb.append("<div style='background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; margin-bottom: 15px; font-size: 13px;'>");
        sb.append("<table style='width: 100%; border-collapse: collapse;'>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>தேதி (Diet Date):</strong> ").append(dateStr).append("</td>");
        sb.append("<td style='padding: 3px 0; text-align: right;'><strong>அனுப்பப்பட்ட நேரம்:</strong> ").append(sentDate).append(" ").append(sentTime).append("</td>");
        sb.append("</tr>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>உணவு உண்ணும் நோயாளிகள்:</strong> ").append(totalDiet).append("</td>");
        sb.append("<td style='padding: 3px 0; text-align: right;'><strong>முட்டை எண்ணிக்கை:</strong> ").append(totalEgg).append("</td>");
        sb.append("</tr>");
        sb.append("</table>");
        sb.append("</div>");

        // Table
        sb.append(buildItemsTableHtml(items));

        // Footer
        sb.append("<div style='margin-top: 20px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; text-align: center;'>");
        sb.append("இது தமிழ்நாடு அரசு மருத்துவமனை உணவு மேலாண்மை அமைப்பின் மூலம் தானாக உருவாக்கப்பட்ட அதிகாரப்பூர்வ தகவல்.<br />");
        sb.append("Govt Hospital Virudhachalam • Diet Management System");
        sb.append("</div>");

        sb.append("</div>");
        return sb.toString();
    }

    private String buildConsolidatedReportHtml(String dateStr, Number totalDiet, Number totalEgg, String c1Name, String c1Email, List<Map<String, Object>> c1Items, String c2Name, String c2Email, List<Map<String, Object>> c2Items, String sentDate, String sentTime) {
        StringBuilder sb = new StringBuilder();
        sb.append("<div style='font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; border: 2px solid #0f3b8c; border-radius: 10px; background-color: #ffffff;'>");
        
        // Header
        sb.append("<div style='text-align: center; border-bottom: 2px solid #0f3b8c; padding-bottom: 12px; margin-bottom: 15px;'>");
        sb.append("<h2 style='margin: 0; color: #0f3b8c; font-size: 22px;'>அரசு தலைமை மருத்துவமனை, விருத்தாசலம்</h2>");
        sb.append("<h3 style='margin: 4px 0 0 0; color: #1e3a8a; font-size: 16px;'>உணவுப் பொருட்கள் விநியோக அறிக்கை (Diet Dispatch Confirmation Report)</h3>");
        sb.append("</div>");

        // Dispatch Status Box
        sb.append("<div style='background-color: #ecfdf5; border: 1.5px solid #10b981; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px;'>");
        sb.append("<div style='font-weight: bold; color: #065f46; font-size: 15px; margin-bottom: 6px;'>");
        sb.append("✅ உணவுப் பொருட்கள் விவரம் சப்ளையர்களுக்கு வெற்றிகரமாக மின்னஞ்சல் மூலம் அனுப்பப்பட்டது!");
        sb.append("</div>");
        sb.append("<table style='width: 100%; border-collapse: collapse; font-size: 13px; color: #0f172a;'>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>அனுப்பப்பட்ட நாள் (Sent Date):</strong> ").append(sentDate).append("</td>");
        sb.append("<td style='padding: 3px 0;'><strong>அனுப்பப்பட்ட நேரம் (Sent Time):</strong> ").append(sentTime).append("</td>");
        sb.append("</tr>");
        sb.append("<tr>");
        sb.append("<td style='padding: 3px 0;'><strong>உணவுத் தேதி (Diet Date):</strong> ").append(dateStr).append("</td>");
        sb.append("<td style='padding: 3px 0;'><strong>நோயாளிகள் / முட்டை:</strong> Diet: ").append(totalDiet).append(" | Egg: ").append(totalEgg).append("</td>");
        sb.append("</tr>");
        sb.append("<tr>");
        sb.append("<td colspan='2' style='padding: 6px 0 2px 0; border-top: 1px dashed #6ee7b7;'>");
        sb.append("• <strong>Contractor 1 (").append(c1Name).append("):</strong> ").append(c1Email).append(" (").append(c1Items.size()).append(" பொருட்கள் அனுப்பப்பட்டது)<br />");
        sb.append("• <strong>Contractor 2 (").append(c2Name).append("):</strong> ").append(c2Email).append(" (").append(c2Items.size()).append(" பொருட்கள் அனுப்பப்பட்டது)");
        sb.append("</td>");
        sb.append("</tr>");
        sb.append("</table>");
        sb.append("</div>");

        // Section 1: Contractor 1
        sb.append("<div style='margin-bottom: 25px;'>");
        sb.append("<div style='background-color: #e0f2fe; color: #0369a1; padding: 6px 12px; font-weight: bold; font-size: 14px; border-radius: 6px 6px 0 0; border: 1.5px solid #0284c7; border-bottom: none;'>");
        sb.append("1. Contractor 1: ").append(c1Name).append(" (").append(c1Items.size()).append(" Items) - Sent to: ").append(c1Email);
        sb.append("</div>");
        sb.append(buildItemsTableHtml(c1Items));
        sb.append("</div>");

        // Section 2: Contractor 2
        sb.append("<div style='margin-bottom: 20px;'>");
        sb.append("<div style='background-color: #f0fdf4; color: #15803d; padding: 6px 12px; font-weight: bold; font-size: 14px; border-radius: 6px 6px 0 0; border: 1.5px solid #22c55e; border-bottom: none;'>");
        sb.append("2. Contractor 2: ").append(c2Name).append(" (").append(c2Items.size()).append(" Items) - Sent to: ").append(c2Email);
        sb.append("</div>");
        sb.append(buildItemsTableHtml(c2Items));
        sb.append("</div>");

        // Footer
        sb.append("<div style='margin-top: 25px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 12px; color: #64748b; text-align: center;'>");
        sb.append("அரசு தலைமை மருத்துவமனை, விருத்தாசலம் • Diet Management System<br />");
        sb.append("அதிகாரப்பூர்வ நகல்: viruthachalamgh@gmail.com, rajaji.gh@gmail.com");
        sb.append("</div>");

        sb.append("</div>");
        return sb.toString();
    }

    private String buildItemsTableHtml(List<Map<String, Object>> items) {
        StringBuilder sb = new StringBuilder();
        sb.append("<table style='width: 100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 13px; margin: 0;'>");
        sb.append("<thead>");
        sb.append("<tr style='background-color: #0f3b8c; color: #ffffff;'>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 8px 6px; width: 45px; text-align: center;'>#</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left;'>உணவுப் பொருள் / Diet Item</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 8px 10px; width: 75px; text-align: center;'>அலகு / Unit</th>");
        sb.append("<th style='border: 1px solid #cbd5e1; padding: 8px 10px; width: 130px; text-align: right;'>தேவை அளவு / Total Qty</th>");
        sb.append("</tr>");
        sb.append("</thead>");
        sb.append("<tbody>");

        int slNo = 1;
        for (Map<String, Object> item : items) {
            String name = (String) item.getOrDefault("itemName", "");
            String nameEn = (String) item.getOrDefault("itemNameEn", "");
            String unit = (String) item.getOrDefault("unit", "");
            String qty = item.get("totalQty") != null ? item.get("totalQty").toString() : "0.000";
            boolean isGrinding = name.contains("அறவை") || name.contains("மிளகாய்") || (item.get("isChilliGrinding") != null && Boolean.parseBoolean(item.get("isChilliGrinding").toString()));

            String rowStyle = isGrinding 
                ? "background-color: #fef2f2; color: #dc2626; font-weight: bold;" 
                : (slNo % 2 == 0 ? "background-color: #f8fafc;" : "background-color: #ffffff;");

            sb.append("<tr style='").append(rowStyle).append("'>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px; text-align: center;'>").append(slNo++).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px 10px;'>");
            sb.append("<span style='font-size: 13.5px;'>").append(name).append("</span>");
            if (nameEn != null && !nameEn.trim().isEmpty()) {
                sb.append(" <span style='font-size: 11px; color: ").append(isGrinding ? "#b91c1c" : "#64748b").append(";'>(").append(nameEn).append(")</span>");
            }
            if (isGrinding) {
                sb.append(" <span style='background-color: #fee2e2; color: #b91c1c; padding: 1px 6px; border-radius: 4px; font-size: 11px; margin-left: 6px;'>🌶️ அறவை பொருள்</span>");
            }
            sb.append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px 10px; text-align: center;'>").append(unit).append("</td>");
            sb.append("<td style='border: 1px solid #cbd5e1; padding: 6px 10px; text-align: right; font-weight: bold;'>").append(qty).append("</td>");
            sb.append("</tr>");
        }

        sb.append("</tbody>");
        sb.append("</table>");
        return sb.toString();
    }

    private boolean isPositiveItem(Map<String, Object> it) {
        if (it == null) return false;
        Object supplyVal = it.get("supplyVal");
        if (supplyVal instanceof Number && ((Number) supplyVal).doubleValue() > 0.0001) return true;
        Object requiredVal = it.get("requiredVal");
        if (requiredVal instanceof Number && ((Number) requiredVal).doubleValue() > 0.0001) return true;
        Object supplyFormatted = it.get("supplyFormatted");
        if (supplyFormatted != null) {
            try {
                double v = Double.parseDouble(supplyFormatted.toString().replace(",", ""));
                if (v > 0.0001) return true;
            } catch (Exception ignored) {}
        }
        Object reqFormatted = it.get("requiredFormatted");
        if (reqFormatted != null) {
            try {
                double v = Double.parseDouble(reqFormatted.toString().replace(",", ""));
                if (v > 0.0001) return true;
            } catch (Exception ignored) {}
        }
        Object reqQty = it.get("requiredQty");
        if (reqQty != null) {
            try {
                double v = Double.parseDouble(reqQty.toString().replace(",", ""));
                if (v > 0.0001) return true;
            } catch (Exception ignored) {}
        }
        return false;
    }

}
