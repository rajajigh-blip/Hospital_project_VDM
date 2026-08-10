package com.example.demo.controller;

import com.example.demo.entity.DischargeEntry;
import com.example.demo.entity.RecordMovement;
import com.example.demo.repository.DischargeEntryRepository;
import com.example.demo.repository.RecordMovementRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/records/movement")
public class RecordMovementController {

    @Autowired
    private RecordMovementRepository recordMovementRepository;

    @Autowired
    private DischargeEntryRepository dischargeEntryRepository;

    @Autowired
    private com.example.demo.service.PatientService patientService;

    // Retrieve all movements, optionally filtered by recordType or status
    @GetMapping
    public ResponseEntity<List<RecordMovement>> getAllMovements(
            @RequestParam(required = false) String recordType,
            @RequestParam(required = false) String status) {
        try {
            List<RecordMovement> list;
            if (recordType != null && status != null) {
                list = recordMovementRepository.findByStatusAndRecordType(status, recordType);
            } else if (recordType != null) {
                list = recordMovementRepository.findByRecordType(recordType);
            } else if (status != null) {
                list = recordMovementRepository.findByStatus(status);
            } else {
                list = recordMovementRepository.findAll();
            }
            // Sort by ID desc to see newest first
            list.sort((a, b) -> b.getId().compareTo(a.getId()));
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    // Retrieve active issued movements
    @GetMapping("/active")
    public ResponseEntity<List<RecordMovement>> getActiveMovements() {
        try {
            List<RecordMovement> list = recordMovementRepository.findByStatus("ISSUED");
            list.sort((a, b) -> b.getId().compareTo(a.getId()));
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    @GetMapping("/paginated")
    public ResponseEntity<org.springframework.data.domain.Page<RecordMovement>> getRecordMovementsPaginated(
            @RequestParam(required = true) String recordType,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        try {
            org.springframework.data.domain.Page<RecordMovement> p = patientService.getRecordMovementsPaginated(recordType, query, page, size);
            return ResponseEntity.ok(p);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    // Perform bulk record issuing
    @PostMapping("/bulk-issue")
    public ResponseEntity<List<RecordMovement>> bulkIssue(@RequestBody BulkIssueRequest request) {
        try {
            if (request.getDischargeEntryIds() == null || request.getDischargeEntryIds().isEmpty()) {
                return ResponseEntity.badRequest().build();
            }

            LocalDate parsedIssueDate = request.getIssueDate() != null && !request.getIssueDate().isEmpty()
                    ? LocalDate.parse(request.getIssueDate())
                    : LocalDate.now();

            List<RecordMovement> savedMovements = new ArrayList<>();

            for (Long dischargeId : request.getDischargeEntryIds()) {
                Optional<DischargeEntry> entryOpt = dischargeEntryRepository.findById(dischargeId);
                if (entryOpt.isPresent()) {
                    DischargeEntry entry = entryOpt.get();

                    // Check if already actively issued for this record type
                    Optional<RecordMovement> activeOpt = recordMovementRepository
                            .findFirstByDischargeEntryIdAndRecordTypeAndStatusOrderByIdDesc(dischargeId, request.getRecordType(), "ISSUED");

                    if (activeOpt.isPresent()) {
                        // Skip if already issued to avoid duplicate active issues
                        continue;
                    }

                    RecordMovement movement = new RecordMovement();
                    movement.setDischargeEntry(entry);
                    movement.setRecordType(request.getRecordType());
                    movement.setStatus("ISSUED");
                    movement.setIssueDate(parsedIssueDate);
                    movement.setReceiverName(request.getReceiverName());
                    movement.setReceiverAddress(request.getReceiverAddress());
                    movement.setReceiverPhone(request.getReceiverPhone());
                    movement.setPurpose(request.getPurpose());
                    movement.setRemarks(request.getRemarks());

                    savedMovements.add(recordMovementRepository.save(movement));
                }
            }

            return ResponseEntity.status(HttpStatus.CREATED).body(savedMovements);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    // Perform bulk record receiving
    @PostMapping("/bulk-receive")
    public ResponseEntity<List<RecordMovement>> bulkReceive(@RequestBody BulkReceiveRequest request) {
        try {
            if (request.getDischargeEntryIds() == null || request.getDischargeEntryIds().isEmpty()) {
                return ResponseEntity.badRequest().build();
            }

            LocalDate parsedReceiveDate = request.getReceiveDate() != null && !request.getReceiveDate().isEmpty()
                    ? LocalDate.parse(request.getReceiveDate())
                    : LocalDate.now();

            List<RecordMovement> updatedMovements = new ArrayList<>();

            for (Long dischargeId : request.getDischargeEntryIds()) {
                Optional<RecordMovement> activeOpt = recordMovementRepository
                        .findFirstByDischargeEntryIdAndRecordTypeAndStatusOrderByIdDesc(dischargeId, request.getRecordType(), "ISSUED");

                if (activeOpt.isPresent()) {
                    RecordMovement movement = activeOpt.get();
                    movement.setStatus("RECEIVED");
                    movement.setReceiveDate(parsedReceiveDate);
                    movement.setReceiveTime(LocalTime.now());
                    movement.setReceivedBy(request.getReceivedBy());
                    movement.setReceivedPhone(request.getReceivedPhone());
                    movement.setReceiveRemarks(request.getRemarks());

                    updatedMovements.add(recordMovementRepository.save(movement));
                }
            }

            return ResponseEntity.ok(updatedMovements);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    // Retrieve summary counts for a specific record type
    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getSummary(@RequestParam(defaultValue = "Case Sheet") String recordType) {
        try {
            long totalDischarges = dischargeEntryRepository.count();
            List<RecordMovement> activeIssued = recordMovementRepository.findByStatusAndRecordType("ISSUED", recordType);
            List<RecordMovement> allReceived = recordMovementRepository.findByStatusAndRecordType("RECEIVED", recordType);

            long activeIssuedCount = activeIssued.size();
            long receivedCount = allReceived.size();
            long availableCount = Math.max(0, totalDischarges - activeIssuedCount);

            long orangeCount = 0;
            long redCount = 0;
            LocalDate today = LocalDate.now();

            for (RecordMovement mv : activeIssued) {
                if (mv.getIssueDate() != null) {
                    long pendingDays = ChronoUnit.DAYS.between(mv.getIssueDate(), today);
                    if (pendingDays >= 1 && pendingDays <= 4) {
                        orangeCount++;
                    } else if (pendingDays >= 5) {
                        redCount++;
                    }
                }
            }

            Map<String, Object> summary = new HashMap<>();
            summary.put("availableRecords", availableCount);
            summary.put("issuedRecords", activeIssuedCount);
            summary.put("receivedRecords", receivedCount);
            summary.put("orangeRecords", orangeCount);
            summary.put("redRecords", redCount);

            return ResponseEntity.ok(summary);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    // Helper classes for request mapping
    public static class BulkIssueRequest {
        private String recordType;
        private List<Long> dischargeEntryIds;
        private String issueDate;
        private String receiverName;
        private String receiverAddress;
        private String receiverPhone;
        private String purpose;
        private String remarks;

        public String getRecordType() { return recordType; }
        public void setRecordType(String recordType) { this.recordType = recordType; }

        public List<Long> getDischargeEntryIds() { return dischargeEntryIds; }
        public void setDischargeEntryIds(List<Long> dischargeEntryIds) { this.dischargeEntryIds = dischargeEntryIds; }

        public String getIssueDate() { return issueDate; }
        public void setIssueDate(String issueDate) { this.issueDate = issueDate; }

        public String getReceiverName() { return receiverName; }
        public void setReceiverName(String receiverName) { this.receiverName = receiverName; }

        public String getReceiverAddress() { return receiverAddress; }
        public void setReceiverAddress(String receiverAddress) { this.receiverAddress = receiverAddress; }

        public String getReceiverPhone() { return receiverPhone; }
        public void setReceiverPhone(String receiverPhone) { this.receiverPhone = receiverPhone; }

        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }

        public String getRemarks() { return remarks; }
        public void setRemarks(String remarks) { this.remarks = remarks; }
    }

    public static class BulkReceiveRequest {
        private String recordType;
        private List<Long> dischargeEntryIds;
        private String receiveDate;
        private String receivedBy;
        private String receivedPhone;
        private String remarks;

        public String getRecordType() { return recordType; }
        public void setRecordType(String recordType) { this.recordType = recordType; }

        public List<Long> getDischargeEntryIds() { return dischargeEntryIds; }
        public void setDischargeEntryIds(List<Long> dischargeEntryIds) { this.dischargeEntryIds = dischargeEntryIds; }

        public String getReceiveDate() { return receiveDate; }
        public void setReceiveDate(String receiveDate) { this.receiveDate = receiveDate; }

        public String getReceivedBy() { return receivedBy; }
        public void setReceivedBy(String receivedBy) { this.receivedBy = receivedBy; }

        public String getReceivedPhone() { return receivedPhone; }
        public void setReceivedPhone(String receivedPhone) { this.receivedPhone = receivedPhone; }

        public String getRemarks() { return remarks; }
        public void setRemarks(String remarks) { this.remarks = remarks; }
    }
}
