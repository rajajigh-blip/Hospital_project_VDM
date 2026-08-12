package com.example.demo.controller;

import com.example.demo.entity.ApprovalBill;
import com.example.demo.entity.AssistantBill;
import com.example.demo.entity.NewBillDetail;
import com.example.demo.repository.ApprovalBillRepository;
import com.example.demo.repository.AssistantBillRepository;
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

    @Autowired
    private ApprovalBillRepository approvalBillRepository;

    @Autowired
    private AssistantBillRepository assistantBillRepository;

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
                .filter(b -> stage.equalsIgnoreCase(b.getCurrentStage()) || (b.getBillStatus() != null && b.getBillStatus().contains(stage)))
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

            String billRegNo = null;

            // 1. Try finding in approval_bills
            Optional<ApprovalBill> appOpt = approvalBillRepository.findById(billId);
            if (appOpt.isPresent()) {
                ApprovalBill app = appOpt.get();
                app.setStatus("FORWARDED_TO_" + targetStage);
                approvalBillRepository.save(app);
                billRegNo = app.getBillRegisterNo();
            }

            // 2. Try finding in assistant_bills
            Optional<AssistantBill> rcOpt = assistantBillRepository.findById(billId);
            if (rcOpt.isPresent()) {
                AssistantBill rc = rcOpt.get();
                rc.setStatus("FORWARDED_TO_" + targetStage);
                assistantBillRepository.save(rc);
                if (billRegNo == null) billRegNo = rc.getBillRegisterNo();
            }

            // 3. Try finding in new_bill_details
            Optional<NewBillDetail> opt = repository.findById(billId);
            if (!opt.isPresent() && billRegNo != null) {
                opt = repository.findByBillRegisterNo(billRegNo);
            }

            if (opt.isPresent()) {
                NewBillDetail bill = opt.get();
                bill.setCurrentStage(targetStage);
                bill.setUpdatedAt(LocalDateTime.now());
                if (stockBookName != null) bill.setStockBookName(stockBookName);
                if (pageNo != null) bill.setStockBookPageNo(pageNo);

                if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) {
                    bill.setCurrentStage("PAID_CLOSED");
                    bill.setBillStatus("PAID_CLOSED");
                    bill.setPendingPaid("Paid");
                    if (bill.getPaidDate() == null) bill.setPaidDate(java.time.LocalDate.now());
                } else {
                    bill.setBillStatus("FORWARDED_TO_" + targetStage);
                }

                repository.save(bill);
                if (billRegNo == null) billRegNo = bill.getBillRegisterNo();
            }

            if (billRegNo != null) {
                String finalRegNo = billRegNo;
                java.time.LocalDate today = java.time.LocalDate.now();
                approvalBillRepository.findByBillRegisterNo(finalRegNo).ifPresent(app -> {
                    if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) {
                        app.setStatus("PAID_CLOSED");
                        app.setPendingPaid("Paid");
                        if (app.getPaidDate() == null) app.setPaidDate(today);
                    } else {
                        app.setStatus("FORWARDED_TO_" + targetStage);
                    }
                    approvalBillRepository.save(app);
                });
                assistantBillRepository.findByBillRegisterNo(finalRegNo).forEach(rc -> {
                    if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) {
                        rc.setStatus("PAID_CLOSED");
                        rc.setPendingPaid("Paid");
                        if (rc.getPaidDate() == null) rc.setPaidDate(today);
                    } else {
                        rc.setStatus("FORWARDED_TO_" + targetStage);
                    }
                    assistantBillRepository.save(rc);
                });
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Bill forwarded to " + targetStage));
        } catch (Exception e) {
            e.printStackTrace();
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

            String billRegNo = null;

            Optional<ApprovalBill> appOpt = approvalBillRepository.findById(billId);
            if (appOpt.isPresent()) {
                ApprovalBill app = appOpt.get();
                app.setStatus("RETURNED");
                app.setApprovalStatus("RETURNED");
                approvalBillRepository.save(app);
                billRegNo = app.getBillRegisterNo();
            }

            Optional<AssistantBill> rcOpt = assistantBillRepository.findById(billId);
            if (rcOpt.isPresent()) {
                AssistantBill rc = rcOpt.get();
                rc.setStatus("RETURNED");
                assistantBillRepository.save(rc);
                if (billRegNo == null) billRegNo = rc.getBillRegisterNo();
            }

            Optional<NewBillDetail> opt = repository.findById(billId);
            if (!opt.isPresent() && billRegNo != null) {
                opt = repository.findByBillRegisterNo(billRegNo);
            }

            if (opt.isPresent()) {
                NewBillDetail bill = opt.get();
                bill.setCurrentStage(previousStage);
                bill.setReturnReason(returnReason);
                bill.setBillStatus("RETURNED");
                bill.setUpdatedAt(LocalDateTime.now());
                repository.save(bill);
                if (billRegNo == null) billRegNo = bill.getBillRegisterNo();
            }

            if (billRegNo != null) {
                String finalRegNo = billRegNo;
                approvalBillRepository.findByBillRegisterNo(finalRegNo).ifPresent(app -> {
                    app.setStatus("RETURNED");
                    app.setApprovalStatus("RETURNED");
                    approvalBillRepository.save(app);
                });
                assistantBillRepository.findByBillRegisterNo(finalRegNo).forEach(rc -> {
                    rc.setStatus("RETURNED");
                    assistantBillRepository.save(rc);
                });
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Bill returned to " + previousStage));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }
}
