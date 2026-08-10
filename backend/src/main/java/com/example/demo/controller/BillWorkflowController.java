package com.example.demo.controller;

import com.example.demo.entity.NewBillDetail;
import com.example.demo.repository.NewBillDetailRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@CrossOrigin
@RestController
@RequestMapping("/api/bills/workflow")
public class BillWorkflowController {

    @Autowired
    private NewBillDetailRepository repository;

    // Get bills by stage
    @GetMapping("/stage/{stage}")
    public ResponseEntity<?> getBillsByStage(
            @PathVariable String stage,
            @RequestParam(required = false) String officerId) {
        
        List<NewBillDetail> bills;
        if ("STOCK_OFFICER".equalsIgnoreCase(stage) && officerId != null && !officerId.isBlank()) {
            bills = repository.findAll().stream()
                .filter(b -> "STOCK_OFFICER".equalsIgnoreCase(b.getCurrentStage()) && 
                             (officerId.equalsIgnoreCase(b.getTargetStockOfficer()) || 
                              officerId.equalsIgnoreCase(b.getBillForwardTo())))
                .toList();
        } else if ("MEDICAL_OFFICER".equalsIgnoreCase(stage)) {
            // Medical Officer receives ONLY Way 1 bills
            bills = repository.findAll().stream()
                .filter(b -> "MEDICAL_OFFICER".equalsIgnoreCase(b.getCurrentStage()) && 
                             "WAY_1".equalsIgnoreCase(b.getWorkflowType()))
                .toList();
        } else {
            bills = repository.findAll().stream()
                .filter(b -> stage.equalsIgnoreCase(b.getCurrentStage()))
                .toList();
        }
        return ResponseEntity.ok(bills);
    }

    // Forward bill to next stage
    @PostMapping("/forward")
    public ResponseEntity<?> forwardBill(@RequestBody Map<String, Object> payload) {
        try {
            Long billId = Long.valueOf(payload.get("id").toString());
            String targetStage = (String) payload.get("targetStage");
            String stockBookName = (String) payload.get("stockBookName");
            String pageNo = (String) payload.get("stockBookPageNo");

            Optional<NewBillDetail> opt = repository.findById(billId);
            if (!opt.isPresent()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Bill not found"));
            }

            NewBillDetail bill = opt.get();
            bill.setCurrentStage(targetStage);
            bill.setUpdatedAt(LocalDateTime.now());
            if (stockBookName != null) bill.setStockBookName(stockBookName);
            if (pageNo != null) bill.setStockBookPageNo(pageNo);

            if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) {
                bill.setBillStatus("PAID_CLOSED");
                bill.setPendingPaid("Paid");
            } else {
                bill.setBillStatus("IN_PROGRESS");
            }

            repository.save(bill);
            return ResponseEntity.ok(Map.of("success", true, "message", "Bill forwarded to " + targetStage));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    // Return bill to previous stage
    @PostMapping("/return")
    public ResponseEntity<?> returnBill(@RequestBody Map<String, Object> payload) {
        try {
            Long billId = Long.valueOf(payload.get("id").toString());
            String previousStage = (String) payload.get("previousStage");
            String returnReason = (String) payload.get("returnReason");

            Optional<NewBillDetail> opt = repository.findById(billId);
            if (!opt.isPresent()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Bill not found"));
            }

            NewBillDetail bill = opt.get();
            bill.setCurrentStage(previousStage);
            bill.setReturnReason(returnReason);
            bill.setBillStatus("RETURNED");
            bill.setUpdatedAt(LocalDateTime.now());

            repository.save(bill);
            return ResponseEntity.ok(Map.of("success", true, "message", "Bill returned to " + previousStage));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }
}
