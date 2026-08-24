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
            Long billId = payload.get("id") != null ? Long.valueOf(payload.get("id").toString()) : null;
            String billRegNo = payload.get("billRegisterNo") != null ? payload.get("billRegisterNo").toString() : null;
            String previousStage = (String) payload.getOrDefault("previousStage", "ASSISTANT");
            String returnReason = (String) payload.getOrDefault("returnReason", "Returned for verification / correction");
            String sourceAssistant = (String) payload.getOrDefault("sourceAssistant", "OS");

            // Lookup billRegisterNo across all tables if not provided
            if (billRegNo == null && billId != null) {
                Optional<ApprovalBill> appOpt = approvalBillRepository.findById(billId);
                if (appOpt.isPresent()) billRegNo = appOpt.get().getBillRegisterNo();
                
                if (billRegNo == null) {
                    Optional<AssistantBill> rcOpt = assistantBillRepository.findById(billId);
                    if (rcOpt.isPresent()) billRegNo = rcOpt.get().getBillRegisterNo();
                }
                if (billRegNo == null) {
                    Optional<A1> a1Opt = a1Repository.findById(billId);
                    if (a1Opt.isPresent()) billRegNo = a1Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null) {
                    Optional<A2> a2Opt = a2Repository.findById(billId);
                    if (a2Opt.isPresent()) billRegNo = a2Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null) {
                    Optional<A3> a3Opt = a3Repository.findById(billId);
                    if (a3Opt.isPresent()) billRegNo = a3Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null) {
                    Optional<A4> a4Opt = a4Repository.findById(billId);
                    if (a4Opt.isPresent()) billRegNo = a4Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null) {
                    Optional<NewBillDetail> nbOpt = repository.findById(billId);
                    if (nbOpt.isPresent()) billRegNo = nbOpt.get().getBillRegisterNo();
                }
            }

            if (billRegNo == null) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Bill register number or valid ID not found"));
            }

            final String finalRegNo = billRegNo;

            // Determine source dashboard name
            String sourceDashboardName = "Office Superintendent (Verifier)";
            if ("A1".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Assistant-1 (B1)";
            else if ("A2".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Assistant-2 (B2)";
            else if ("A3".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Assistant-3 (B3-CMCHIS)";
            else if ("A4".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Accountant";
            else if ("JAO".equalsIgnoreCase(sourceAssistant) || "JAO_APPROVER".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "JAO (Approver)";
            else if ("RC".equalsIgnoreCase(sourceAssistant)) sourceDashboardName = "Billing Entry";

            // 1. Update master NewBillDetail
            Optional<NewBillDetail> masterOpt = repository.findByBillRegisterNo(finalRegNo);
            if (masterOpt.isPresent()) {
                NewBillDetail master = masterOpt.get();
                master.setCurrentStage(previousStage);
                master.setReturnReason(returnReason);
                master.setBillStatus("Returned from " + sourceDashboardName);
                master.setPendingPaid("Process");
                master.setUpdatedAt(LocalDateTime.now());
                repository.save(master);
            }

            // 2. Remove/mark from ApprovalBill so OS (Verifier) NO LONGER SEES IT
            approvalBillRepository.findByBillRegisterNo(finalRegNo).ifPresent(app -> {
                app.setStatus("RETURNED_TO_" + previousStage);
                app.setApprovalStatus("RETURNED");
                approvalBillRepository.save(app);
            });

            // 3. If returning to ASSISTANT (A1/A2/A3/A4):
            boolean assistantUpdated = false;
            for (A1 b : a1Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED");
                    b.setPendingPaid("Process");
                    a1Repository.save(b);
                    assistantUpdated = true;
                }
            }
            for (A2 b : a2Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED");
                    b.setPendingPaid("Process");
                    a2Repository.save(b);
                    assistantUpdated = true;
                }
            }
            for (A3 b : a3Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED");
                    b.setPendingPaid("Process");
                    a3Repository.save(b);
                    assistantUpdated = true;
                }
            }
            for (A4 b : a4Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED");
                    b.setPendingPaid("Process");
                    a4Repository.save(b);
                    assistantUpdated = true;
                }
            }

            if (!assistantUpdated && "ASSISTANT".equalsIgnoreCase(previousStage) && masterOpt.isPresent()) {
                NewBillDetail master = masterOpt.get();
                A1 a1 = new A1();
                a1.setBillRegisterNo(master.getBillRegisterNo());
                a1.setReceivedDate(master.getReceivedDate());
                a1.setCompanyNameAndAddress(master.getCompanyNameAndAddress());
                a1.setInvoiceNo(master.getInvoiceNo());
                a1.setInvoiceDate(master.getInvoiceDate());
                a1.setAmount(master.getAmount());
                a1.setAttachedInvoiceName(master.getAttachedInvoiceName());
                a1.setAttachedInvoiceType(master.getAttachedInvoiceType());
                a1.setAttachedInvoiceData(master.getAttachedInvoiceData());
                a1.setAttachedSupplyOrderName(master.getAttachedSupplyOrderName());
                a1.setAttachedSupplyOrderType(master.getAttachedSupplyOrderType());
                a1.setAttachedSupplyOrderData(master.getAttachedSupplyOrderData());
                a1.setSupplyOrderNo(master.getSupplyOrderNo());
                a1.setSupplyOrderDate(master.getSupplyOrderDate());
                a1.setSupplyTo(master.getSupplyTo());
                a1.setPendingPaid("Process");
                a1.setStatus("RETURNED");
                a1Repository.save(a1);
            }

            // 4. If returning to RECORD_CLERK / Billing Entry:
            if ("RECORD_CLERK".equalsIgnoreCase(previousStage)) {
                a1Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a1Repository::delete);
                a2Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a2Repository::delete);
                a3Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a3Repository::delete);
                a4Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a4Repository::delete);

                List<AssistantBill> rcList = assistantBillRepository.findByBillRegisterNo(finalRegNo);
                if (rcList.isEmpty() && masterOpt.isPresent()) {
                    NewBillDetail master = masterOpt.get();
                    AssistantBill rc = new AssistantBill();
                    rc.setBillRegisterNo(master.getBillRegisterNo());
                    rc.setReceivedDate(master.getReceivedDate());
                    rc.setCompanyNameAndAddress(master.getCompanyNameAndAddress());
                    rc.setInvoiceNo(master.getInvoiceNo());
                    rc.setInvoiceDate(master.getInvoiceDate());
                    rc.setAmount(master.getAmount());
                    rc.setAttachedInvoiceName(master.getAttachedInvoiceName());
                    rc.setAttachedInvoiceType(master.getAttachedInvoiceType());
                    rc.setAttachedInvoiceData(master.getAttachedInvoiceData());
                    rc.setAttachedSupplyOrderName(master.getAttachedSupplyOrderName());
                    rc.setAttachedSupplyOrderType(master.getAttachedSupplyOrderType());
                    rc.setAttachedSupplyOrderData(master.getAttachedSupplyOrderData());
                    rc.setSupplyOrderNo(master.getSupplyOrderNo());
                    rc.setSupplyOrderDate(master.getSupplyOrderDate());
                    rc.setSupplyTo(master.getSupplyTo());
                    rc.setPendingPaid("Process");
                    rc.setStatus("PENDING");
                    rc.setTargetAssistant("RC");
                    assistantBillRepository.save(rc);
                } else {
                    for (AssistantBill rc : rcList) {
                        rc.setStatus("PENDING");
                        assistantBillRepository.save(rc);
                    }
                }
            }

            return ResponseEntity.ok(Map.of("success", true, "message", "Bill " + finalRegNo + " pushed back / returned to " + previousStage + " successfully."));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PostMapping("/bulk-return")
    public ResponseEntity<?> bulkReturnBills(@RequestBody Map<String, Object> payload) {
        try {
            @SuppressWarnings("unchecked")
            List<Object> rawIds = (List<Object>) payload.get("ids");
            String previousStage = (String) payload.getOrDefault("previousStage", "ASSISTANT");
            String returnReason = (String) payload.getOrDefault("returnReason", "Bulk returned / pushed back for verification");
            String sourceAssistant = (String) payload.getOrDefault("sourceAssistant", "OS");

            if (rawIds == null || rawIds.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs provided"));
            }

            int count = 0;
            for (Object idObj : rawIds) {
                try {
                    Map<String, Object> single = new HashMap<>();
                    if (idObj instanceof Map) {
                        @SuppressWarnings("unchecked")
                        Map<String, Object> mapObj = (Map<String, Object>) idObj;
                        single.putAll(mapObj);
                    } else {
                        String str = idObj.toString();
                        if (str.matches("^\\d+$")) {
                            single.put("id", Long.valueOf(str));
                        } else {
                            single.put("billRegisterNo", str);
                        }
                    }
                    single.put("previousStage", previousStage);
                    single.put("returnReason", returnReason);
                    single.put("sourceAssistant", sourceAssistant);
                    ResponseEntity<?> res = returnBill(single);
                    if (res.getStatusCode().is2xxSuccessful()) {
                        count++;
                    }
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
