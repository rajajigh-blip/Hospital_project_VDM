package com.example.demo.controller;

import com.example.demo.service.AssistantDatabaseService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/assistant-db")
public class AssistantDatabaseController {

    @Autowired
    private AssistantDatabaseService assistantDatabaseService;

    @GetMapping("/live-scope-bills")
    public ResponseEntity<List<Map<String, Object>>> getLiveScopeBills() {
        return ResponseEntity.ok(assistantDatabaseService.getLiveScopeBills());
    }

    @GetMapping("/check-duplicate")
    public ResponseEntity<Map<String, Object>> checkDuplicate(
            @RequestParam(required = false, defaultValue = "") String companyCode,
            @RequestParam(required = false, defaultValue = "") String companyName,
            @RequestParam String invoiceNo) {
        return ResponseEntity.ok(assistantDatabaseService.checkDuplicate(companyCode, companyName, invoiceNo));
    }

    @GetMapping("/{assistantType}/status")
    public ResponseEntity<Map<String, Object>> getDatabaseStatus(@PathVariable String assistantType) {
        return ResponseEntity.ok(assistantDatabaseService.getDatabaseStatus(assistantType));
    }

    @GetMapping("/{assistantType}/pending")
    public ResponseEntity<List<Map<String, Object>>> getPendingBills(@PathVariable String assistantType) {
        return ResponseEntity.ok(assistantDatabaseService.getPendingBills(assistantType));
    }

    @PostMapping("/{assistantType}/pending")
    public ResponseEntity<Map<String, Object>> savePendingBill(@PathVariable String assistantType, @RequestBody Map<String, Object> bill) {
        boolean ok = assistantDatabaseService.savePendingBill(assistantType, bill);
        return ResponseEntity.ok(Map.of("success", ok, "billRegisterNo", bill.getOrDefault("billRegisterNo", "")));
    }

    @GetMapping("/{assistantType}/paid")
    public ResponseEntity<List<Map<String, Object>>> getPaidBills(@PathVariable String assistantType) {
        return ResponseEntity.ok(assistantDatabaseService.getPaidBills(assistantType));
    }

    @PostMapping("/{assistantType}/paid")
    public ResponseEntity<Map<String, Object>> savePaidBill(@PathVariable String assistantType, @RequestBody Map<String, Object> bill) {
        boolean ok = assistantDatabaseService.savePaidBill(assistantType, bill);
        return ResponseEntity.ok(Map.of("success", ok, "billRegisterNo", bill.getOrDefault("billRegisterNo", "")));
    }

    @GetMapping("/{assistantType}/audit")
    public ResponseEntity<List<Map<String, Object>>> getAuditHistory(@PathVariable String assistantType) {
        return ResponseEntity.ok(assistantDatabaseService.getAuditHistory(assistantType));
    }

    @PostMapping("/{assistantType}/audit")
    public ResponseEntity<Map<String, Object>> recordAudit(
            @PathVariable String assistantType,
            @RequestBody Map<String, String> auditData) {
        assistantDatabaseService.recordAudit(
                assistantType,
                auditData.getOrDefault("billRegisterNo", ""),
                auditData.getOrDefault("action", "USER_ACTION"),
                auditData.getOrDefault("performedBy", "USER"),
                auditData.getOrDefault("details", "")
        );
        return ResponseEntity.ok(Map.of("success", true));
    }

    @GetMapping("/{assistantType}/backup/sql")
    public ResponseEntity<byte[]> downloadSqlBackup(@PathVariable String assistantType) {
        String clean = assistantDatabaseService.normalizeAssistantType(assistantType);
        String sql = assistantDatabaseService.generateSqlBackup(clean);
        byte[] bytes = sql.getBytes(StandardCharsets.UTF_8);

        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss"));
        String filename = clean.toLowerCase() + "_database_backup_" + timestamp + ".sql";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    @GetMapping("/{assistantType}/backup/json")
    public ResponseEntity<Map<String, Object>> downloadJsonBackup(@PathVariable String assistantType) {
        String clean = assistantDatabaseService.normalizeAssistantType(assistantType);
        return ResponseEntity.ok(assistantDatabaseService.generateJsonBackup(clean));
    }

    @PostMapping("/{assistantType}/restore")
    public ResponseEntity<Map<String, Object>> restoreBackup(
            @PathVariable String assistantType,
            @RequestBody Map<String, Object> backupData) {
        Map<String, Object> res = assistantDatabaseService.restoreBackup(assistantType, backupData);
        return ResponseEntity.ok(res);
    }
}
