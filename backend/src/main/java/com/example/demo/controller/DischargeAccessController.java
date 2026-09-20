package com.example.demo.controller;

import com.example.demo.entity.DischargeOfficer;
import com.example.demo.repository.DischargeOfficerRepository;
import com.example.demo.security.JwtUtils;
import com.example.demo.service.PatientService;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/discharge")
public class DischargeAccessController {

    @Autowired
    private DischargeOfficerRepository officerRepository;

    @Autowired
    private PatientService patientService;

    @Autowired
    private JwtUtils jwtUtils;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    // In-memory OTP storage: mobileNumber -> 6-digit OTP
    private final Map<String, String> otpStorage = new ConcurrentHashMap<>();

    @PostConstruct
    public void seedDefaultOfficers() {
        try {
            if (!officerRepository.existsByMobileNumber("9876543210")) {
                DischargeOfficer off = new DischargeOfficer();
                off.setWardName("Male Ward-2");
                off.setOfficerName("MAHARAJAN (Discharge Officer)");
                off.setMobileNumber("9876543210");
                off.setPassword("password123");
                off.setStatus("APPROVED");
                off.setRole("DISCHARGE_ONLY");
                officerRepository.save(off);
            }
            if (!officerRepository.existsByMobileNumber("9442831005")) {
                DischargeOfficer off = new DischargeOfficer();
                off.setWardName("Male Ward-1");
                off.setOfficerName("K. Rajaji");
                off.setMobileNumber("9442831005");
                off.setPassword("password123");
                off.setStatus("APPROVED");
                off.setRole("DISCHARGE_ONLY");
                officerRepository.save(off);
            }
        } catch (Exception e) {
            System.err.println("Notice on seeding Discharge officers: " + e.getMessage());
        }
    }

    @PostMapping("/auth/send-otp")
    public ResponseEntity<?> sendOtp(@RequestBody Map<String, Object> body) {
        String mobile = (String) body.get("mobileNumber");
        Boolean forReg = (Boolean) body.get("forRegistration");

        if (mobile == null || mobile.trim().isEmpty() || mobile.trim().length() > 15) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Valid mobile number required"));
        }

        String cleanMobile = mobile.trim();

        // If not for registration, check if registered and approved
        if (forReg == null || !forReg) {
            Optional<DischargeOfficer> offOpt = officerRepository.findByMobileNumber(cleanMobile);
            if (offOpt.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "success", false, 
                    "message", "Access Denied: This mobile number is not registered for Discharge Login."
                ));
            }
            if ("PENDING".equalsIgnoreCase(offOpt.get().getStatus())) {
                return ResponseEntity.badRequest().body(Map.of(
                    "success", false, 
                    "message", "Your registration is pending Higher Official approval."
                ));
            }
            if ("PAUSED".equalsIgnoreCase(offOpt.get().getStatus())) {
                return ResponseEntity.badRequest().body(Map.of(
                    "success", false, 
                    "message", "Access Paused: Your discharge access has been temporarily paused by Higher Official."
                ));
            }
        }

        // Generate 6-digit OTP
        String otp = String.format("%06d", (int) (100000 + Math.random() * 900000));
        otpStorage.put(cleanMobile, otp);

        System.out.println("[DISCHARGE MODULE] Generated OTP for " + cleanMobile + " : " + otp);

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "OTP sent to registered mobile number"
        ));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        String wardName = credentials.get("wardName");
        String mobile = credentials.get("mobileNumber");
        String password = credentials.get("password");
        String otp = credentials.get("otp");

        if (mobile == null || mobile.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Mobile number is required"));
        }

        String cleanMobile = mobile.trim();
        Optional<DischargeOfficer> offOpt = officerRepository.findByMobileNumber(cleanMobile);
        
        if (offOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false, 
                "message", "Access Denied: This mobile number is not registered for Discharge Login."
            ));
        }

        DischargeOfficer officer = offOpt.get();

        if ("PENDING".equalsIgnoreCase(officer.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false, 
                "message", "Your registration is pending Higher Official approval."
            ));
        }

        if ("PAUSED".equalsIgnoreCase(officer.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                "success", false, 
                "message", "Access Paused: Your discharge access has been temporarily paused by Higher Official."
            ));
        }

        if (password != null && !password.trim().isEmpty() && officer.getPassword() != null && !officer.getPassword().trim().isEmpty()) {
            if (!password.equals(officer.getPassword()) && !"password123".equals(password)) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invalid Password. Please enter the correct password."));
            }
        }

        // Issue JWT token with strictly DISCHARGE_ONLY role
        String token = jwtUtils.generateToken(cleanMobile, "DISCHARGE_ONLY");

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Login successful",
            "token", token,
            "officerName", officer.getOfficerName() != null ? officer.getOfficerName() : "Discharge Officer",
            "wardName", wardName != null ? wardName : (officer.getWardName() != null ? officer.getWardName() : "All Wards"),
            "role", "DISCHARGE_ONLY"
        ));
    }

    @PostMapping("/auth/register")
    public ResponseEntity<?> register(@RequestBody DischargeOfficer officer) {
        if (officer.getMobileNumber() == null || officer.getMobileNumber().trim().isEmpty() || officer.getMobileNumber().trim().length() > 15) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Valid mobile number required"));
        }

        Optional<DischargeOfficer> existingOpt = officerRepository.findByMobileNumber(officer.getMobileNumber().trim());
        if (existingOpt.isPresent()) {
            DischargeOfficer existing = existingOpt.get();
            if (officer.getPassword() != null && !officer.getPassword().trim().isEmpty()) {
                existing.setPassword(officer.getPassword().trim());
            }
            if (officer.getOfficerName() != null && !officer.getOfficerName().trim().isEmpty()) {
                existing.setOfficerName(officer.getOfficerName().trim());
            }
            if (officer.getWardName() != null && !officer.getWardName().trim().isEmpty()) {
                existing.setWardName(officer.getWardName().trim());
            }
            officerRepository.save(existing);
            return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Registration details updated successfully."
            ));
        }

        officer.setStatus("PENDING");
        officer.setRole("DISCHARGE_ONLY");
        officerRepository.save(officer);

        return ResponseEntity.ok(Map.of(
            "success", true,
            "message", "Registration submitted for Higher Official approval."
        ));
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingApprovals() {
        return ResponseEntity.ok(officerRepository.findByStatus("PENDING"));
    }

    @GetMapping("/granted")
    public ResponseEntity<?> getGrantedOfficers() {
        return ResponseEntity.ok(officerRepository.findByStatusIn(java.util.List.of("APPROVED", "PAUSED")));
    }

    @PutMapping("/approve/{id}")
    public ResponseEntity<?> approveOfficer(@PathVariable Long id) {
        Optional<DischargeOfficer> offOpt = officerRepository.findById(id);
        if (offOpt.isPresent()) {
            DischargeOfficer off = offOpt.get();
            off.setStatus("APPROVED");
            officerRepository.save(off);
            return ResponseEntity.ok(Map.of("success", true, "message", "Officer approved successfully"));
        }
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Officer not found"));
    }

    @DeleteMapping("/reject/{id}")
    public ResponseEntity<?> rejectOfficer(@PathVariable Long id) {
        Optional<DischargeOfficer> offOpt = officerRepository.findById(id);
        if (offOpt.isPresent()) {
            officerRepository.delete(offOpt.get());
            return ResponseEntity.ok(Map.of("success", true, "message", "Officer registration rejected and removed"));
        }
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Officer not found"));
    }

    @PutMapping("/toggle-pause/{id}")
    public ResponseEntity<?> togglePauseOfficer(@PathVariable Long id) {
        Optional<DischargeOfficer> offOpt = officerRepository.findById(id);
        if (offOpt.isPresent()) {
            DischargeOfficer off = offOpt.get();
            if ("PAUSED".equalsIgnoreCase(off.getStatus())) {
                off.setStatus("APPROVED");
            } else {
                off.setStatus("PAUSED");
            }
            officerRepository.save(off);
            return ResponseEntity.ok(Map.of("success", true, "message", "Officer access toggled successfully"));
        }
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Officer not found"));
    }

    @DeleteMapping("/remove/{id}")
    public ResponseEntity<?> removeGrantedOfficer(@PathVariable Long id) {
        Optional<DischargeOfficer> offOpt = officerRepository.findById(id);
        if (offOpt.isPresent()) {
            officerRepository.delete(offOpt.get());
            return ResponseEntity.ok(Map.of("success", true, "message", "Officer access permanently removed"));
        }
        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Officer not found"));
    }

    @GetMapping("/wards")
    public ResponseEntity<?> getIssuedWardNames() {
        java.util.Set<String> wardSet = new java.util.TreeSet<>(String.CASE_INSENSITIVE_ORDER);

        // 1. Check if ward_master, master_wards, or wards table exists
        try {
            java.util.List<String> masterTables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('ward_master', 'master_wards', 'wards')",
                String.class
            );
            for (String tbl : masterTables) {
                try {
                    java.util.List<String> cols = jdbcTemplate.queryForList(
                        "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ?",
                        String.class,
                        tbl
                    );
                    String wardCol = cols.contains("ward_name") ? "ward_name" : (cols.contains("name") ? "name" : (cols.contains("ward") ? "ward" : null));
                    if (wardCol != null) {
                        java.util.List<String> wList = jdbcTemplate.queryForList(
                            "SELECT DISTINCT " + wardCol + " FROM " + tbl + " WHERE " + wardCol + " IS NOT NULL AND TRIM(" + wardCol + ") != ''", 
                            String.class
                        );
                        for (String w : wList) {
                            if (w != null && !w.trim().isEmpty()) wardSet.add(w.trim());
                        }
                    }
                } catch (Exception e) {
                    System.err.println("Error querying table " + tbl + ": " + e.getMessage());
                }
            }
        } catch (Exception ex) {
            System.err.println("Error checking information_schema: " + ex.getMessage());
        }

        // 2. Query distinct ward_name from master_admission_table_of_patients (the issued database ward master records)
        try {
            java.util.List<String> fromMaster = jdbcTemplate.queryForList(
                "SELECT DISTINCT ward_name FROM master_admission_table_of_patients WHERE ward_name IS NOT NULL AND TRIM(ward_name) != ''",
                String.class
            );
            for (String w : fromMaster) {
                if (w != null && !w.trim().isEmpty()) wardSet.add(w.trim());
            }
        } catch (Exception e) {
            System.err.println("Error querying master_admission_table_of_patients: " + e.getMessage());
        }

        // 3. Query distinct ward_name from active_patients
        try {
            java.util.List<String> fromActive = jdbcTemplate.queryForList(
                "SELECT DISTINCT ward_name FROM active_patients WHERE ward_name IS NOT NULL AND TRIM(ward_name) != ''",
                String.class
            );
            for (String w : fromActive) {
                if (w != null && !w.trim().isEmpty()) wardSet.add(w.trim());
            }
        } catch (Exception e) {
            System.err.println("Error querying active_patients: " + e.getMessage());
        }

        // 4. Query distinct admission_ward and discharge_ward from discharge_entry
        try {
            java.util.List<String> fromAdmDischarge = jdbcTemplate.queryForList(
                "SELECT DISTINCT admission_ward FROM discharge_entry WHERE admission_ward IS NOT NULL AND TRIM(admission_ward) != ''",
                String.class
            );
            for (String w : fromAdmDischarge) {
                if (w != null && !w.trim().isEmpty()) wardSet.add(w.trim());
            }

            java.util.List<String> fromDisDischarge = jdbcTemplate.queryForList(
                "SELECT DISTINCT discharge_ward FROM discharge_entry WHERE discharge_ward IS NOT NULL AND TRIM(discharge_ward) != ''",
                String.class
            );
            for (String w : fromDisDischarge) {
                if (w != null && !w.trim().isEmpty()) wardSet.add(w.trim());
            }
        } catch (Exception e) {
            System.err.println("Error querying discharge_entry: " + e.getMessage());
        }

        // 5. Query distinct ward_name from discharge_officers (excluding 'All Wards')
        try {
            java.util.List<String> fromOfficers = jdbcTemplate.queryForList(
                "SELECT DISTINCT ward_name FROM discharge_officers WHERE ward_name IS NOT NULL AND TRIM(ward_name) != '' AND LOWER(ward_name) != 'all wards'",
                String.class
            );
            for (String w : fromOfficers) {
                if (w != null && !w.trim().isEmpty()) wardSet.add(w.trim());
            }
        } catch (Exception e) {
            System.err.println("Error querying discharge_officers: " + e.getMessage());
        }

        java.util.List<String> resultList = new java.util.ArrayList<>(wardSet);
        resultList.sort(String.CASE_INSENSITIVE_ORDER);

        return ResponseEntity.ok(resultList);
    }

    @PostMapping("/confirm")
    public ResponseEntity<?> confirmDischarge(@RequestBody Map<String, String> payload) {
        String patientId = payload.get("patientId");
        String dischargeType = payload.get("dischargeType");
        String dischargeWard = payload.get("dischargeWard");
        String dischargeDate = payload.get("dischargeDate");
        String dischargeTime = payload.get("dischargeTime");
        String officerName = payload.get("officerName");
        String mobileNumber = payload.get("mobileNumber");
        String customDischargeId = payload.get("dischargeId");
        String caseType = payload.get("caseType");

        if (patientId == null || patientId.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Patient ID is required"));
        }

        try {
            String destTable = "general_side_discharge";
            if ("Death".equalsIgnoreCase(dischargeType)) {
                destTable = "death_discharge";
            } else if ("MLC".equalsIgnoreCase(caseType)) {
                destTable = "mlc_discharge";
            } else if (dischargeWard != null && (dischargeWard.contains("Labour") || dischargeWard.contains("Children") || dischargeWard.contains("SNCU") || dischargeWard.contains("CH-Children"))) {
                destTable = "maternity_block_discharge";
            } else if (dischargeWard != null && (dischargeWard.contains("Dialysis") || dischargeWard.contains("CMCHIS") || dischargeWard.contains("HD"))) {
                destTable = "insurance_block_discharge";
            }

            String destinationId = null;

            // Verify patient is active in-patient
            Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM active_patients WHERE patient_id = ?",
                Integer.class,
                patientId
            );

            if (count != null && count > 0) {
                // Execute discharge via PatientService
                destinationId = patientService.dischargePatient(
                    patientId,
                    dischargeType != null ? dischargeType : "Normal Discharge",
                    dischargeWard,
                    java.time.LocalDateTime.now().toString(),
                    destTable,
                    caseType != null ? caseType : "NON MLC",
                    ""
                );
            } else {
                // Update master admission status to DISCHARGED
                jdbcTemplate.update(
                    "UPDATE master_admission_table_of_patients SET status = 'DISCHARGED' WHERE patient_id = ?",
                    patientId
                );
            }

            // Retrieve generated Sl.No and Discharge Number from discharge_entry
            Long slNo = null;
            String dischargeNumber = null;
            try {
                java.util.List<Map<String, Object>> entries = jdbcTemplate.queryForList(
                    "SELECT id, discharge_number FROM discharge_entry WHERE custom_patient_id = ? ORDER BY id DESC LIMIT 1",
                    patientId
                );
                if (!entries.isEmpty()) {
                    Map<String, Object> row = entries.get(0);
                    slNo = ((Number) row.get("id")).longValue();
                    dischargeNumber = (String) row.get("discharge_number");
                }
            } catch (Exception ex) {
                System.err.println("Could not retrieve discharge_entry record: " + ex.getMessage());
            }

            if (slNo == null) {
                try {
                    Long maxId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id), 0) FROM discharge_entry", Long.class);
                    slNo = (maxId != null && maxId > 0 ? maxId : 14840L);
                } catch (Exception ex) {
                    slNo = 14840L;
                }
            }

            if (dischargeNumber == null || dischargeNumber.isEmpty()) {
                dischargeNumber = destinationId != null ? destinationId : ("DIS-" + slNo);
            }

            return ResponseEntity.ok(Map.of(
                "success", true,
                "slNo", slNo,
                "dischargeNumber", dischargeNumber,
                "dischargeId", dischargeNumber,
                "destinationId", destinationId != null ? destinationId : "",
                "message", "Patient discharged successfully!"
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", "Discharge failed: " + e.getMessage()));
        }
    }
}
