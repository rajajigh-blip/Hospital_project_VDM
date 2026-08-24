package com.example.demo.controller;

import com.example.demo.entity.A1;
import com.example.demo.entity.A2;
import com.example.demo.entity.A3;
import com.example.demo.entity.A4;
import com.example.demo.entity.ApprovalBill;
import com.example.demo.entity.AssistantBill;
import com.example.demo.entity.NewBillDetail;
import com.example.demo.entity.StockOfficerBill;
import com.example.demo.repository.A1Repository;
import com.example.demo.repository.A2Repository;
import com.example.demo.repository.A3Repository;
import com.example.demo.repository.A4Repository;
import com.example.demo.repository.ApprovalBillRepository;
import com.example.demo.repository.AssistantBillRepository;
import com.example.demo.repository.NewBillDetailRepository;
import com.example.demo.repository.StockOfficerBillRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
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

    @Autowired
    private StockOfficerBillRepository stockOfficerBillRepository;

    @Autowired
    private A1Repository a1Repository;

    @Autowired
    private A2Repository a2Repository;

    @Autowired
    private A3Repository a3Repository;

    @Autowired
    private A4Repository a4Repository;

    // Get live pipeline stats for Route 1 verification cards
    @GetMapping("/pipeline-stats")
    public ResponseEntity<?> getPipelineStats() {
        try {
            Map<String, Object> stats = new HashMap<>();

            // Stock Officers 1..5
            List<StockOfficerBill> soBills = stockOfficerBillRepository.findByStatusOrderByCreatedAtDesc("PENDING");
            for (int i = 1; i <= 5; i++) {
                final int officerNum = i;
                String soKey = "SO-" + officerNum;
                long count = soBills.stream().filter(b -> {
                    String t = b.getTargetOfficer();
                    return t != null && (t.equalsIgnoreCase(soKey) || t.contains(soKey) || t.contains(String.valueOf(officerNum)));
                }).count();
                stats.put("so" + officerNum, Map.of("pending", count));
            }

            // Record Clerk
            List<AssistantBill> rcList = assistantBillRepository.findAll();
            long rcPending = rcList.stream().filter(b -> {
                String st = b.getStatus();
                return st == null || (!st.startsWith("FORWARDED") && !"PAID_CLOSED".equalsIgnoreCase(st) && !"Paid".equalsIgnoreCase(b.getPendingPaid()));
            }).count();
            long rcCompleted = rcList.stream().filter(b -> {
                String st = b.getStatus();
                return st != null && (st.startsWith("FORWARDED") || "PAID_CLOSED".equalsIgnoreCase(st) || "Paid".equalsIgnoreCase(b.getPendingPaid()));
            }).count();
            stats.put("rc", Map.of("pending", rcPending, "completed", rcCompleted));

            // Assistant (A1, A2, A3, A4)
            List<A1> a1List = a1Repository.findAll();
            List<A2> a2List = a2Repository.findAll();
            List<A3> a3List = a3Repository.findAll();
            List<A4> a4List = a4Repository.findAll();

            long asstPending = a1List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count()
                    + a2List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count()
                    + a3List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count()
                    + a4List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count();

            long asstCompleted = a1List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count()
                    + a2List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count()
                    + a3List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count()
                    + a4List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count();

            long a1Pending = a1List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            long a1Completed = a1List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            stats.put("a1", Map.of("pending", a1Pending, "completed", a1Completed));

            long a2Pending = a2List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            long a2Completed = a2List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            stats.put("a2", Map.of("pending", a2Pending, "completed", a2Completed));

            long a3Pending = a3List.stream().filter(b -> !"FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) && !"PAID_CLOSED".equals(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            long a3Completed = a3List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus()) || "PAID_CLOSED".equals(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            stats.put("a3", Map.of("pending", a3Pending, "completed", a3Completed));

            stats.put("asst", Map.of("pending", asstPending, "completed", asstCompleted));

            // Office Superintendent (Verifier)
            long osPending = a1List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus())).count()
                    + a2List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus())).count()
                    + a3List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus())).count()
                    + a4List.stream().filter(b -> "FORWARDED_TO_DISTRIBUTE".equals(b.getStatus())).count();

            long osCompleted = approvalBillRepository.findAll().stream().filter(b -> b.getStatus() != null && (b.getStatus().contains("JAO") || "PAID_CLOSED".equalsIgnoreCase(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid()))).count();
            stats.put("os", Map.of("pending", osPending, "completed", osCompleted));

            // JAO (Approver)
            List<ApprovalBill> allApprovals = approvalBillRepository.findAll();
            long jaoPending = allApprovals.stream().filter(b -> b.getStatus() != null && b.getStatus().contains("JAO") && !"PAID_CLOSED".equalsIgnoreCase(b.getStatus()) && !"Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            long jaoClosed = allApprovals.stream().filter(b -> "PAID_CLOSED".equalsIgnoreCase(b.getStatus()) || "Paid".equalsIgnoreCase(b.getPendingPaid())).count();
            stats.put("jao", Map.of("pending", jaoPending, "completed", jaoClosed));

            // Billing Entry
            List<NewBillDetail> allNewBills = repository.findAll();
            long billingEntryPending = allNewBills.stream().filter(b -> b.getBillStatus() == null || "PENDING".equalsIgnoreCase(b.getBillStatus()) || "SAVED".equalsIgnoreCase(b.getBillStatus())).count();
            stats.put("billingEntry", Map.of("pending", billingEntryPending, "total", (long) allNewBills.size()));

            long totalBills = Math.max(allNewBills.size(), (rcList.size() + a1List.size() + a2List.size() + a3List.size() + allApprovals.size()));
            long totalPaid = jaoClosed;
            long totalPending = soBills.size() + rcPending + asstPending + osPending + jaoPending;
            double pendingPct = totalBills > 0 ? (Math.round(((double) totalPending / totalBills) * 1000.0) / 10.0) : 0.0;
            stats.put("summary", Map.of(
                "totalBills", totalBills,
                "totalPaid", totalPaid,
                "totalPending", totalPending,
                "pendingPercent", pendingPct
            ));

            return ResponseEntity.ok(stats);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }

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
            String sourceAssistant = (String) payload.getOrDefault("sourceAssistant", null);

            String billRegNo = null;

            Optional<ApprovalBill> appOpt = approvalBillRepository.findById(billId);
            if (appOpt.isPresent()) {
                ApprovalBill app = appOpt.get();
                app.setStatus("RETURNED_TO_RC");
                app.setApprovalStatus("RETURNED");
                approvalBillRepository.save(app);
                billRegNo = app.getBillRegisterNo();
            }

            Optional<AssistantBill> rcOpt = assistantBillRepository.findById(billId);
            if (rcOpt.isPresent()) {
                AssistantBill rc = rcOpt.get();
                rc.setStatus("RETURNED_TO_RC");
                assistantBillRepository.save(rc);
                if (billRegNo == null) billRegNo = rc.getBillRegisterNo();
            }

            Optional<NewBillDetail> opt = repository.findById(billId);
            if (!opt.isPresent() && billRegNo != null) {
                opt = repository.findByBillRegisterNo(billRegNo);
            }

            // Determine the source dashboard name for status
            String sourceDashboardName = "Assistant";
            if (sourceAssistant != null) {
                if ("A1".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Assistant-1 (B1)";
                else if ("A2".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Assistant-2 (B2)";
                else if ("A3".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Assistant-3 (B3-CMCHIS)";
                else if ("A4".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Accountant";
                else if ("OS".equalsIgnoreCase(sourceAssistant) || "OS_VERIFIER".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Office Superintendent (Verifier)";
                else if ("JAO".equalsIgnoreCase(sourceAssistant) || "JAO_APPROVER".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "JAO (Approver)";
                else sourceDashboardName = sourceAssistant;
            }

            if (opt.isPresent()) {
                NewBillDetail bill = opt.get();
                bill.setCurrentStage(previousStage);
                bill.setReturnReason(returnReason);
                bill.setBillStatus("Received from " + sourceDashboardName);
                bill.setUpdatedAt(LocalDateTime.now());
                repository.save(bill);
                if (billRegNo == null) billRegNo = bill.getBillRegisterNo();
            }

            // Delete from assistant-specific tables (A1/A2/A3/A4) so bill is removed from their dashboard
            if (billRegNo != null) {
                String finalRegNo = billRegNo;
                
                // Delete from A1 table
                a1Repository.findAll().stream()
                    .filter(b -> finalRegNo.equals(b.getBillRegisterNo()))
                    .forEach(b -> {
                        b.setStatus("RETURNED_TO_RC");
                        a1Repository.save(b);
                    });
                
                // Delete from A2 table
                a2Repository.findAll().stream()
                    .filter(b -> finalRegNo.equals(b.getBillRegisterNo()))
                    .forEach(b -> {
                        b.setStatus("RETURNED_TO_RC");
                        a2Repository.save(b);
                    });
                
                // Delete from A3 table
                a3Repository.findAll().stream()
                    .filter(b -> finalRegNo.equals(b.getBillRegisterNo()))
                    .forEach(b -> {
                        b.setStatus("RETURNED_TO_RC");
                        a3Repository.save(b);
                    });
                
                // Delete from A4 table
                a4Repository.findAll().stream()
                    .filter(b -> finalRegNo.equals(b.getBillRegisterNo()))
                    .forEach(b -> {
                        b.setStatus("RETURNED_TO_RC");
                        a4Repository.save(b);
                    });

                approvalBillRepository.findByBillRegisterNo(finalRegNo).ifPresent(app -> {
                    app.setStatus("RETURNED_TO_RC");
                    app.setApprovalStatus("RETURNED");
                    approvalBillRepository.save(app);
                });
                assistantBillRepository.findByBillRegisterNo(finalRegNo).forEach(rc -> {
                    rc.setStatus("RETURNED_TO_RC");
                    assistantBillRepository.save(rc);
                });
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Bill returned to " + previousStage));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PostMapping("/bulk-return")
    public ResponseEntity<?> bulkReturnBills(@RequestBody Map<String, Object> payload) {
        try {
            @SuppressWarnings("unchecked")
            List<Object> rawIds = (List<Object>) payload.get("ids");
            String previousStage = (String) payload.getOrDefault("previousStage", "RECORD_CLERK");
            String returnReason = (String) payload.getOrDefault("returnReason", "Bulk returned / pushed back");
            String sourceAssistant = (String) payload.getOrDefault("sourceAssistant", null);

            if (rawIds == null || rawIds.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs provided"));
            }

            int count = 0;
            for (Object idObj : rawIds) {
                try {
                    Long billId = Long.valueOf(idObj.toString());
                    Map<String, Object> single = new HashMap<>();
                    single.put("id", billId);
                    single.put("previousStage", previousStage);
                    single.put("returnReason", returnReason);
                    single.put("sourceAssistant", sourceAssistant);
                    returnBill(single);
                    count++;
                } catch (Exception e) {
                    e.printStackTrace();
                }
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Successfully pushed back " + count + " bill(s) to " + previousStage, "count", count));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }
}
