package com.example.demo.controller;

import com.example.demo.entity.A1;
import com.example.demo.entity.A2;
import com.example.demo.entity.A3;
import com.example.demo.entity.A4;
import com.example.demo.entity.ApprovalBill;
import com.example.demo.entity.AssistantBill;
import com.example.demo.entity.AssistantBaseTable;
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
@org.springframework.transaction.annotation.Transactional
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

    @Autowired
    private com.example.demo.repository.PaidBillRepository paidBillRepository;

    @Autowired
    private com.example.demo.repository.BillCorrectionAuditTrailRepository auditTrailRepository;

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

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
            Long billId = payload.get("id") != null ? Long.valueOf(payload.get("id").toString()) : null;
            String targetStage = (String) payload.get("targetStage");
            String stockBookName = (String) payload.get("stockBookName");
            String pageNo = (String) payload.get("stockBookPageNo");
            String batchNoPayload = payload.get("batchNo") != null ? String.valueOf(payload.get("batchNo")).trim() : "";
            String sourceStage = payload.get("sourceStage") != null ? String.valueOf(payload.get("sourceStage")).trim().toUpperCase() : "";

            String billRegNo = payload.get("billRegisterNo") != null ? String.valueOf(payload.get("billRegisterNo")).trim() : null;
            if (billRegNo != null && billRegNo.isEmpty()) billRegNo = null;

            // If forwarding from an Assistant batch (or batchNo indicates section), resolve billRegNo from the matching Assistant repository first!
            if (billRegNo == null && billId != null) {
                String hint = (!sourceStage.isEmpty() ? sourceStage : batchNoPayload).toUpperCase();
                if (hint.contains("A1") || hint.contains("B1")) {
                    Optional<com.example.demo.entity.A1> aOpt = a1Repository.findById(billId);
                    if (aOpt.isPresent()) billRegNo = aOpt.get().getBillRegisterNo();
                } else if (hint.contains("A2") || hint.contains("B2")) {
                    Optional<com.example.demo.entity.A2> aOpt = a2Repository.findById(billId);
                    if (aOpt.isPresent()) billRegNo = aOpt.get().getBillRegisterNo();
                } else if (hint.contains("A3") || hint.contains("B3")) {
                    Optional<com.example.demo.entity.A3> aOpt = a3Repository.findById(billId);
                    if (aOpt.isPresent()) billRegNo = aOpt.get().getBillRegisterNo();
                } else if (hint.contains("A4") || hint.contains("B4") || hint.contains("CMCHIS")) {
                    Optional<com.example.demo.entity.A4> aOpt = a4Repository.findById(billId);
                    if (aOpt.isPresent()) billRegNo = aOpt.get().getBillRegisterNo();
                }
            }

            // Only fall back to findById in approval_bills / assistant_bills / new_bill_details if billRegNo is still unknown
            if (billRegNo == null && billId != null) {
                Optional<ApprovalBill> appOpt = approvalBillRepository.findById(billId);
                if (appOpt.isPresent()) {
                    ApprovalBill app = appOpt.get();
                    app.setStatus("FORWARDED_TO_" + targetStage);
                    approvalBillRepository.save(app);
                    billRegNo = app.getBillRegisterNo();
                }

                if (billRegNo == null) {
                    Optional<AssistantBill> rcOpt = assistantBillRepository.findById(billId);
                    if (rcOpt.isPresent()) {
                        AssistantBill rc = rcOpt.get();
                        rc.setStatus("FORWARDED_TO_" + targetStage);
                        assistantBillRepository.save(rc);
                        billRegNo = rc.getBillRegisterNo();
                    }
                }
            }

            // 3. Try finding in new_bill_details by billRegisterNo first, then by billId
            Optional<NewBillDetail> opt = Optional.empty();
            if (billRegNo != null) {
                opt = repository.findByBillRegisterNo(billRegNo);
            }
            if (!opt.isPresent() && billId != null && billRegNo == null) {
                opt = repository.findById(billId);
            }

            if (opt.isPresent()) {
                NewBillDetail bill = opt.get();
                bill.setCurrentStage(targetStage);
                bill.setUpdatedAt(LocalDateTime.now());
                if (stockBookName != null) bill.setStockBookName(stockBookName);
                if (pageNo != null) bill.setStockBookPageNo(pageNo);

                LocalDateTime now = LocalDateTime.now();
                if (("RECORD_CLERK".equalsIgnoreCase(targetStage) || "RC".equalsIgnoreCase(targetStage)) && bill.getRecordClerkReceivedAt() == null) {
                    bill.setRecordClerkReceivedAt(now);
                } else if ("A1".equalsIgnoreCase(targetStage) && bill.getB1ReceivedAt() == null) {
                    bill.setB1ReceivedAt(now);
                } else if ("A2".equalsIgnoreCase(targetStage) && bill.getB2ReceivedAt() == null) {
                    bill.setB2ReceivedAt(now);
                } else if ("A3".equalsIgnoreCase(targetStage) && bill.getB3ReceivedAt() == null) {
                    bill.setB3ReceivedAt(now);
                } else if (("A4".equalsIgnoreCase(targetStage) || "CMCHIS".equalsIgnoreCase(targetStage)) && bill.getCmchisReceivedAt() == null) {
                    bill.setCmchisReceivedAt(now);
                }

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
                LocalDateTime nowTime = LocalDateTime.now();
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
                        if (rc.getRecordClerkReceivedAt() == null && ("RECORD_CLERK".equalsIgnoreCase(targetStage) || "RC".equalsIgnoreCase(targetStage))) {
                            rc.setRecordClerkReceivedAt(nowTime);
                        }
                    }
                    assistantBillRepository.save(rc);
                });
                final String fStage = "PAID_CLOSED".equalsIgnoreCase(targetStage) ? "PAID_CLOSED" : "FORWARDED_TO_" + targetStage;
                Optional<NewBillDetail> masterForSync = repository.findByBillRegisterNo(finalRegNo);
                if ("A1".equalsIgnoreCase(targetStage) || "B1".equalsIgnoreCase(targetStage)) {
                    Optional<A1> exA1 = a1Repository.findByBillRegisterNo(finalRegNo);
                    if (exA1.isPresent()) {
                        A1 a = exA1.get();
                        a.setStatus(fStage);
                        if (a.getB1ReceivedAt() == null) a.setB1ReceivedAt(nowTime);
                        a1Repository.save(a);
                    } else if (masterForSync.isPresent()) {
                        A1 a = new A1();
                        copyMasterToAssistantBase(masterForSync.get(), a);
                        a.setB1ReceivedAt(nowTime);
                        a.setStatus(fStage);
                        a.setPendingPaid("Pending");
                        a1Repository.save(a);
                    }
                } else {
                    a1Repository.findByBillRegisterNo(finalRegNo).ifPresent(a -> { a.setStatus(fStage); if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) { a.setPendingPaid("Paid"); if (a.getPaidDate() == null) a.setPaidDate(today); } a1Repository.save(a); });
                }
                a2Repository.findByBillRegisterNo(finalRegNo).ifPresent(a -> { a.setStatus(fStage); if (a.getB2ReceivedAt() == null && "A2".equalsIgnoreCase(targetStage)) a.setB2ReceivedAt(nowTime); if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) { a.setPendingPaid("Paid"); if (a.getPaidDate() == null) a.setPaidDate(today); } a2Repository.save(a); });
                a3Repository.findByBillRegisterNo(finalRegNo).ifPresent(a -> { a.setStatus(fStage); if (a.getB3ReceivedAt() == null && "A3".equalsIgnoreCase(targetStage)) a.setB3ReceivedAt(nowTime); if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) { a.setPendingPaid("Paid"); if (a.getPaidDate() == null) a.setPaidDate(today); } a3Repository.save(a); });
                if ("A4".equalsIgnoreCase(targetStage) || "CMCHIS".equalsIgnoreCase(targetStage) || "B4".equalsIgnoreCase(targetStage)) {
                    Optional<A4> exA4 = a4Repository.findByBillRegisterNo(finalRegNo);
                    if (exA4.isPresent()) {
                        A4 a = exA4.get();
                        a.setStatus(fStage);
                        if (a.getCmchisReceivedAt() == null) a.setCmchisReceivedAt(nowTime);
                        a4Repository.save(a);
                    } else if (masterForSync.isPresent()) {
                        A4 a = new A4();
                        copyMasterToAssistantBase(masterForSync.get(), a);
                        a.setCmchisReceivedAt(nowTime);
                        a.setStatus(fStage);
                        a.setPendingPaid("Pending");
                        a4Repository.save(a);
                    }
                } else {
                    a4Repository.findByBillRegisterNo(finalRegNo).ifPresent(a -> { a.setStatus(fStage); if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) { a.setPendingPaid("Paid"); if (a.getPaidDate() == null) a.setPaidDate(today); } a4Repository.save(a); });
                }

                try {
                    if (auditTrailRepository != null) {
                        com.example.demo.entity.BillCorrectionAuditTrail trail = new com.example.demo.entity.BillCorrectionAuditTrail();
                        trail.setBillRegisterNo(finalRegNo);
                        trail.setCreatedAt(nowTime);
                        trail.setFromRole(!sourceStage.isEmpty() ? sourceStage : "BILLING_ENTRY");
                        trail.setFromUserName("Billing Entry Staff");
                        trail.setToRole(targetStage != null ? targetStage : "A1");
                        trail.setAction("FORWARDED");
                        trail.setReasons("Forwarded to " + targetStage);
                        trail.setRemarks("Bill " + finalRegNo + " forwarded from " + (!sourceStage.isEmpty() ? sourceStage : "BILLING_ENTRY") + " to " + targetStage);
                        auditTrailRepository.save(trail);
                    }
                } catch (Exception ignored) {}

                if ("PAID_CLOSED".equalsIgnoreCase(targetStage)) {

                    try {
                        java.util.Optional<com.example.demo.entity.PaidBill> pbOpt = paidBillRepository.findByBillRegisterNo(finalRegNo.trim());
                        com.example.demo.entity.PaidBill pb = pbOpt.orElseGet(com.example.demo.entity.PaidBill::new);
                        pb.setBillRegisterNo(finalRegNo.trim());
                        repository.findByBillRegisterNo(finalRegNo.trim()).ifPresent(nb -> {
                            if (nb.getCompanyNameAndAddress() != null) pb.setCompanyName(nb.getCompanyNameAndAddress());
                            if (nb.getInvoiceNo() != null) {
                                String cleanInv = nb.getInvoiceNo().replaceAll("[^0-9]", "");
                                pb.setInvoiceNo(!cleanInv.isEmpty() ? cleanInv : nb.getInvoiceNo());
                                pb.setFullInvoiceNo(nb.getInvoiceNo());
                            }
                            if (nb.getInvoiceDate() != null) pb.setInvoiceDate(nb.getInvoiceDate());
                            if (nb.getAmount() != null) {
                                pb.setAmount(nb.getAmount());
                                pb.setInvoiceAmount(nb.getAmount());
                                pb.setGrossAmount(nb.getAmount());
                            }
                        });
                        if (pb.getCompanyName() == null || pb.getCompanyName().isBlank()) pb.setCompanyName("Hospital Vendor");
                        if (pb.getInvoiceNo() == null || pb.getInvoiceNo().isBlank()) { pb.setInvoiceNo("1"); pb.setFullInvoiceNo("1"); }
                        if (pb.getInvoiceDate() == null) pb.setInvoiceDate(today);
                        if (pb.getPaidDate() == null) pb.setPaidDate(today);
                        if (pb.getAmount() == null) pb.setAmount(0.0);
                        paidBillRepository.save(pb);
                    } catch (Exception ignored) {}
                }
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
            String returnedBy = payload.get("returnedBy") != null && !payload.get("returnedBy").toString().isBlank()
                ? payload.get("returnedBy").toString().trim()
                : "Office Superintendent";
            String batchNo = payload.get("batchNo") != null ? payload.get("batchNo").toString().trim() : "";
            LocalDateTime now = LocalDateTime.now();

            // Lookup billRegisterNo across all tables if not provided (check previousStage repository first to avoid ID collision!)
            if ((billRegNo == null || billRegNo.isBlank()) && billId != null) {
                if ("A1".equalsIgnoreCase(previousStage) || "B1".equalsIgnoreCase(previousStage)) {
                    Optional<A1> a1Opt = a1Repository.findById(billId);
                    if (a1Opt.isPresent()) billRegNo = a1Opt.get().getBillRegisterNo();
                } else if ("A2".equalsIgnoreCase(previousStage) || "B2".equalsIgnoreCase(previousStage)) {
                    Optional<A2> a2Opt = a2Repository.findById(billId);
                    if (a2Opt.isPresent()) billRegNo = a2Opt.get().getBillRegisterNo();
                } else if ("A3".equalsIgnoreCase(previousStage) || "B3".equalsIgnoreCase(previousStage)) {
                    Optional<A3> a3Opt = a3Repository.findById(billId);
                    if (a3Opt.isPresent()) billRegNo = a3Opt.get().getBillRegisterNo();
                } else if ("A4".equalsIgnoreCase(previousStage) || "CMCHIS".equalsIgnoreCase(previousStage) || "B4".equalsIgnoreCase(previousStage)) {
                    Optional<A4> a4Opt = a4Repository.findById(billId);
                    if (a4Opt.isPresent()) billRegNo = a4Opt.get().getBillRegisterNo();
                }

                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<ApprovalBill> appOpt = approvalBillRepository.findById(billId);
                    if (appOpt.isPresent()) billRegNo = appOpt.get().getBillRegisterNo();
                }
                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<AssistantBill> rcOpt = assistantBillRepository.findById(billId);
                    if (rcOpt.isPresent()) billRegNo = rcOpt.get().getBillRegisterNo();
                }
                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<A1> a1Opt = a1Repository.findById(billId);
                    if (a1Opt.isPresent()) billRegNo = a1Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<A2> a2Opt = a2Repository.findById(billId);
                    if (a2Opt.isPresent()) billRegNo = a2Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<A3> a3Opt = a3Repository.findById(billId);
                    if (a3Opt.isPresent()) billRegNo = a3Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<A4> a4Opt = a4Repository.findById(billId);
                    if (a4Opt.isPresent()) billRegNo = a4Opt.get().getBillRegisterNo();
                }
                if (billRegNo == null || billRegNo.isBlank()) {
                    Optional<NewBillDetail> nbOpt = repository.findById(billId);
                    if (nbOpt.isPresent()) billRegNo = nbOpt.get().getBillRegisterNo();
                }
            }

            if (billRegNo == null || billRegNo.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Bill register number or valid ID not found"));
            }

            final String finalRegNo = billRegNo.trim();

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
                master.setBillStatus("RETURNED_TO_ASSISTANT");
                master.setPendingPaid("Process");
                master.setUpdatedAt(now);
                repository.save(master);
            }

            // 2. Remove/mark from ApprovalBill so OS (Verifier) NO LONGER SEES IT
            approvalBillRepository.findByBillRegisterNo(finalRegNo).ifPresent(app -> {
                app.setStatus("RETURNED_TO_ASSISTANT");
                app.setApprovalStatus("RETURNED_TO_ASSISTANT");
                app.setReturnReason(returnReason);
                app.setReturnedBy(returnedBy);
                app.setReturnedAt(now);
                approvalBillRepository.save(app);
            });

            // 3. If returning to ASSISTANT (A1/A2/A3/A4):
            boolean assistantUpdated = false;
            for (A1 b : a1Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED_TO_ASSISTANT");
                    b.setReturnReason(returnReason);
                    b.setReturnedBy(returnedBy);
                    b.setReturnedAt(now);
                    b.setPendingPaid("Process");
                    a1Repository.save(b);
                    assistantUpdated = true;
                }
            }
            for (A2 b : a2Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED_TO_ASSISTANT");
                    b.setReturnReason(returnReason);
                    b.setReturnedBy(returnedBy);
                    b.setReturnedAt(now);
                    b.setPendingPaid("Process");
                    a2Repository.save(b);
                    assistantUpdated = true;
                }
            }
            for (A3 b : a3Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED_TO_ASSISTANT");
                    b.setReturnReason(returnReason);
                    b.setReturnedBy(returnedBy);
                    b.setReturnedAt(now);
                    b.setPendingPaid("Process");
                    a3Repository.save(b);
                    assistantUpdated = true;
                }
            }
            for (A4 b : a4Repository.findAll()) {
                if (finalRegNo.equals(b.getBillRegisterNo())) {
                    b.setStatus("RETURNED_TO_ASSISTANT");
                    b.setReturnReason(returnReason);
                    b.setReturnedBy(returnedBy);
                    b.setReturnedAt(now);
                    b.setPendingPaid("Process");
                    a4Repository.save(b);
                    assistantUpdated = true;
                }
            }

            // Also update RC table if it was marked FORWARDED_TO_DISTRIBUTE so OS doesn't pick it up
            assistantBillRepository.findByBillRegisterNo(finalRegNo).forEach(rc -> {
                String st = rc.getStatus() != null ? rc.getStatus().toUpperCase() : "";
                if (st.contains("DISTRIBUTE") || st.contains("OS") || st.contains("SUPERINTENDENT")) {
                    rc.setStatus("FORWARDED_TO_" + ("CMCHIS".equalsIgnoreCase(previousStage) ? "CMCHIS" : previousStage));
                    rc.setReturnReason(returnReason);
                    rc.setReturnedBy(returnedBy);
                    rc.setReturnedAt(now);
                    assistantBillRepository.save(rc);
                }
            });

            // Record in Audit History (BillCorrectionAuditTrail)
            try {
                if (auditTrailRepository != null) {
                    com.example.demo.entity.BillCorrectionAuditTrail trail = new com.example.demo.entity.BillCorrectionAuditTrail();
                    trail.setBillRegisterNo(finalRegNo);
                    trail.setCreatedAt(now);
                    trail.setFromRole("SUPERINTENDENT");
                    trail.setFromUserName(returnedBy);
                    trail.setToRole(previousStage);
                    trail.setAction("RETURNED_TO_ASSISTANT");
                    trail.setReasons(returnReason);
                    trail.setRemarks("Batch " + batchNo + " / Bill " + finalRegNo + " returned to " + previousStage + " by " + returnedBy + ". Reason: " + returnReason);
                    auditTrailRepository.save(trail);
                }
            } catch (Exception ignored) {}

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

            // 4. If returning to BILLING_ENTRY or RECORD_CLERK:
            if ("BILLING_ENTRY".equalsIgnoreCase(previousStage) || "ENTRY".equalsIgnoreCase(previousStage)) {
                a1Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a1Repository::delete);
                a2Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a2Repository::delete);
                a3Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a3Repository::delete);
                a4Repository.findAll().stream().filter(b -> finalRegNo.equals(b.getBillRegisterNo())).forEach(a4Repository::delete);
                assistantBillRepository.findByBillRegisterNo(finalRegNo).forEach(assistantBillRepository::delete);
                approvalBillRepository.findByBillRegisterNo(finalRegNo).ifPresent(approvalBillRepository::delete);

                if (masterOpt.isPresent()) {
                    NewBillDetail master = masterOpt.get();
                    master.setCurrentStage("BILLING_ENTRY");
                    master.setBillStatus("REGISTERING");
                    master.setReturnReason(returnReason);
                    master.setUpdatedAt(LocalDateTime.now());
                    repository.save(master);
                }
            } else if ("RECORD_CLERK".equalsIgnoreCase(previousStage) || "RC".equalsIgnoreCase(previousStage)) {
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

    @PostMapping("/move-bills")
    public ResponseEntity<?> moveBills(@RequestBody Map<String, Object> payload) {
        try {
            @SuppressWarnings("unchecked")
            List<Object> rawIds = payload.get("ids") instanceof List ? (List<Object>) payload.get("ids") : new java.util.ArrayList<>();
            @SuppressWarnings("unchecked")
            List<Object> rawRegNos = payload.get("regNos") instanceof List ? (List<Object>) payload.get("regNos") : new java.util.ArrayList<>();
            String targetStage = (String) payload.getOrDefault("targetStage", "RC");
            String action = (String) payload.getOrDefault("action", "FORWARD"); // FORWARD or PUSHBACK
            String reason = (String) payload.getOrDefault("reason", action + " to " + targetStage);
            String sourceAssistant = (String) payload.getOrDefault("sourceAssistant", "RC");

            if ((rawIds == null || rawIds.isEmpty()) && (rawRegNos == null || rawRegNos.isEmpty())) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs or register numbers provided"));
            }

            String targetNorm = targetStage.toUpperCase();
            if ("S1".equals(targetNorm) || "B1".equals(targetNorm)) targetNorm = "A1";
            else if ("S2".equals(targetNorm) || "B2".equals(targetNorm)) targetNorm = "A2";
            else if ("B3".equals(targetNorm) || "S3".equals(targetNorm)) targetNorm = "A3";
            else if ("A4".equals(targetNorm) || "B4".equals(targetNorm) || "CMCHIS".equals(targetNorm) || "CMCHIS-1".equals(targetNorm) || "ACCOUNTANT".equals(targetNorm)) targetNorm = "A4";
            else if ("OS_VERIFIER".equals(targetNorm) || "SUPERINTENDENT".equals(targetNorm) || "VERIFIER".equals(targetNorm)) targetNorm = "OS";
            else if ("JAO_APPROVER".equals(targetNorm) || "APPROVER".equals(targetNorm)) targetNorm = "JAO";
            else if ("BILLING_ENTRY".equals(targetNorm) || "ENTRY".equals(targetNorm) || "NEW_BILLS".equals(targetNorm)) targetNorm = "BILLING_ENTRY";
            else if ("RECORD_CLERK".equals(targetNorm) || "RC".equals(targetNorm)) targetNorm = "RC";
            else if (targetNorm.startsWith("SO-") || targetNorm.startsWith("SO_") || targetNorm.contains("STOCK")) {
                String soNum = targetNorm.replaceAll("\\D+", "");
                targetNorm = soNum.isEmpty() ? "SO-1" : ("SO-" + soNum);
            }

            final String finalTarget = targetNorm;
            String statusDisplayName = ("PUSHBACK".equalsIgnoreCase(action) ? "Pushed back to " : "Forwarded to ") + getStageDisplayName(targetNorm);

            List<Long> idsList = new java.util.ArrayList<>();
            List<String> regNosList = new java.util.ArrayList<>();

            for (Object idObj : rawIds) {
                if (idObj instanceof Map) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> mapObj = (Map<String, Object>) idObj;
                    if (mapObj.get("id") != null && !mapObj.get("id").toString().isBlank()) {
                        try { idsList.add(Long.valueOf(mapObj.get("id").toString().trim())); } catch (Exception ignored) {}
                    }
                    if (mapObj.get("billRegisterNo") != null && !mapObj.get("billRegisterNo").toString().isBlank()) {
                        regNosList.add(mapObj.get("billRegisterNo").toString().trim());
                    }
                } else if (idObj != null) {
                    String str = idObj.toString().trim();
                    if (str.matches("^\\d+$")) {
                        try { idsList.add(Long.valueOf(str)); } catch (Exception ignored) {}
                    } else {
                        regNosList.add(str);
                    }
                }
            }

            if (payload.get("regNos") instanceof List) {
                for (Object rObj : (List<?>) payload.get("regNos")) {
                    if (rObj != null && !rObj.toString().isBlank()) {
                        String cleanR = rObj.toString().trim();
                        if (!regNosList.contains(cleanR)) regNosList.add(cleanR);
                    }
                }
            }

            if (!idsList.isEmpty() && regNosList.size() < idsList.size()) {
                try {
                    List<String> foundRegs = entityManager.createQuery(
                        "SELECT b.billRegisterNo FROM NewBillDetail b WHERE b.id IN :ids AND b.billRegisterNo IS NOT NULL", String.class)
                        .setParameter("ids", idsList).getResultList();
                    for (String r : foundRegs) {
                        if (r != null && !r.isBlank() && !regNosList.contains(r.trim())) {
                            regNosList.add(r.trim());
                        }
                    }
                    List<String> foundRcRegs = entityManager.createQuery(
                        "SELECT b.billRegisterNo FROM AssistantBill b WHERE b.id IN :ids AND b.billRegisterNo IS NOT NULL", String.class)
                        .setParameter("ids", idsList).getResultList();
                    for (String r : foundRcRegs) {
                        if (r != null && !r.isBlank() && !regNosList.contains(r.trim())) {
                            regNosList.add(r.trim());
                        }
                    }
                } catch (Exception ignored) {}
            }

            int chunkSize = 400;
            int maxLen = Math.max(idsList.size(), regNosList.size());
            int totalProcessed = 0;

            for (int i = 0; i < maxLen; i += chunkSize) {
                List<Long> idChunk = i < idsList.size() ? idsList.subList(i, Math.min(i + chunkSize, idsList.size())) : List.of();
                List<String> regChunk = i < regNosList.size() ? regNosList.subList(i, Math.min(i + chunkSize, regNosList.size())) : List.of();

                boolean hasIds = !idChunk.isEmpty();
                boolean hasRegs = !regChunk.isEmpty();

                String whereSql = "";
                if (hasIds && hasRegs) whereSql = " WHERE id IN :ids OR billRegisterNo IN :regs";
                else if (hasIds) whereSql = " WHERE id IN :ids";
                else if (hasRegs) whereSql = " WHERE billRegisterNo IN :regs";

                // 1. Update Master NewBillDetail
                if (hasRegs) {
                    try {
                        var nbQ = entityManager.createQuery("UPDATE NewBillDetail SET currentStage = :stage, billStatus = :status, returnReason = :reason, updatedAt = :now WHERE billRegisterNo IN :regs");
                        nbQ.setParameter("stage", finalTarget);
                        nbQ.setParameter("status", statusDisplayName);
                        nbQ.setParameter("reason", reason);
                        nbQ.setParameter("now", LocalDateTime.now());
                        nbQ.setParameter("regs", regChunk);
                        nbQ.executeUpdate();
                    } catch (Exception ignored) {}
                }

                // 2. Stage-specific batch operations
                if ("BILLING_ENTRY".equals(finalTarget)) {
                    for (String tbl : List.of("A1", "A2", "A3", "A4", "AssistantBill", "ApprovalBill")) {
                        try {
                            var q = entityManager.createQuery("DELETE FROM " + tbl + whereSql);
                            if (hasIds) q.setParameter("ids", idChunk);
                            if (hasRegs) q.setParameter("regs", regChunk);
                            q.executeUpdate();
                        } catch (Exception ignored) {}
                    }
                } else if (finalTarget.startsWith("SO-")) {
                    for (String tbl : List.of("A1", "A2", "A3", "A4", "AssistantBill", "ApprovalBill")) {
                        try {
                            var q = entityManager.createQuery("DELETE FROM " + tbl + whereSql);
                            if (hasIds) q.setParameter("ids", idChunk);
                            if (hasRegs) q.setParameter("regs", regChunk);
                            q.executeUpdate();
                        } catch (Exception ignored) {}
                    }
                    if (hasRegs) {
                        try {
                            String soOfficerName = "Stock Officer-" + finalTarget.replaceAll("\\D+", "");
                            var soQ = entityManager.createQuery("UPDATE StockOfficerBill SET status = 'PENDING', targetOfficer = :to WHERE billRegisterNo IN :regs");
                            soQ.setParameter("to", soOfficerName);
                            soQ.setParameter("regs", regChunk);
                            int aff = soQ.executeUpdate();
                            if (aff == 0) {
                                List<NewBillDetail> masters = entityManager.createQuery("SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                                    .setParameter("regs", regChunk).getResultList();
                                for (NewBillDetail m : masters) {
                                    StockOfficerBill sob = new StockOfficerBill();
                                    sob.setBillRegisterNo(m.getBillRegisterNo());
                                    sob.setTargetOfficer(soOfficerName);
                                    sob.setReceivedDate(m.getReceivedDate());
                                    sob.setCompanyNameAndAddress(m.getCompanyNameAndAddress());
                                    sob.setInvoiceNo(m.getInvoiceNo());
                                    sob.setInvoiceDate(m.getInvoiceDate());
                                    sob.setAmount(m.getAmount());
                                    sob.setAttachedInvoiceName(m.getAttachedInvoiceName());
                                    sob.setAttachedInvoiceType(m.getAttachedInvoiceType());
                                    sob.setAttachedInvoiceData(m.getAttachedInvoiceData());
                                    sob.setAttachedSupplyOrderName(m.getAttachedSupplyOrderName());
                                    sob.setAttachedSupplyOrderType(m.getAttachedSupplyOrderType());
                                    sob.setAttachedSupplyOrderData(m.getAttachedSupplyOrderData());
                                    sob.setSupplyOrderNo(m.getSupplyOrderNo());
                                    sob.setSupplyOrderDate(m.getSupplyOrderDate());
                                    sob.setSupplyTo(m.getSupplyTo());
                                    sob.setStatus("PENDING");
                                    sob.setCreatedAt(LocalDateTime.now());
                                    stockOfficerBillRepository.save(sob);
                                }
                            }
                        } catch (Exception ignored) {}
                    }
                } else if ("RC".equals(finalTarget)) {
                    for (String tbl : List.of("A1", "A2", "A3", "A4", "ApprovalBill")) {
                        try {
                            var q = entityManager.createQuery("DELETE FROM " + tbl + whereSql);
                            if (hasIds) q.setParameter("ids", idChunk);
                            if (hasRegs) q.setParameter("regs", regChunk);
                            q.executeUpdate();
                        } catch (Exception ignored) {}
                    }
                    if (hasRegs) {
                        try {
                            var rcQ = entityManager.createQuery("UPDATE AssistantBill SET status = 'PENDING', targetAssistant = 'RC' WHERE billRegisterNo IN :regs");
                            rcQ.setParameter("regs", regChunk);
                            int aff = rcQ.executeUpdate();
                            if (aff == 0) {
                                // Fetch master details to create AssistantBill records if needed
                                List<NewBillDetail> masters = entityManager.createQuery("SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                                    .setParameter("regs", regChunk).getResultList();
                                for (NewBillDetail m : masters) {
                                    AssistantBill rc = new AssistantBill();
                                    copyMasterToAssistantBase(m, rc);
                                    rc.setStatus("PENDING");
                                    rc.setTargetAssistant("RC");
                                    assistantBillRepository.save(rc);
                                }
                            }
                        } catch (Exception ignored) {}
                    }
                } else if ("A1".equals(finalTarget) || "A2".equals(finalTarget) || "A3".equals(finalTarget) || "A4".equals(finalTarget)) {
                    try {
                        var delApp = entityManager.createQuery("DELETE FROM ApprovalBill" + whereSql);
                        if (hasIds) delApp.setParameter("ids", idChunk);
                        if (hasRegs) delApp.setParameter("regs", regChunk);
                        delApp.executeUpdate();
                    } catch (Exception ignored) {}

                    for (String tbl : List.of("A1", "A2", "A3", "A4")) {
                        if (!tbl.equalsIgnoreCase(finalTarget)) {
                            try {
                                var q = entityManager.createQuery("DELETE FROM " + tbl + whereSql);
                                if (hasIds) q.setParameter("ids", idChunk);
                                if (hasRegs) q.setParameter("regs", regChunk);
                                q.executeUpdate();
                            } catch (Exception ignored) {}
                        }
                    }
                    try {
                        var rcQ = entityManager.createQuery("UPDATE AssistantBill SET status = :status" + whereSql);
                        rcQ.setParameter("status", "FORWARDED_TO_" + finalTarget);
                        if (hasIds) rcQ.setParameter("ids", idChunk);
                        if (hasRegs) rcQ.setParameter("regs", regChunk);
                        rcQ.executeUpdate();
                    } catch (Exception ignored) {}

                    // Update target table to PENDING or insert from Master
                    try {
                        var tgtQ = entityManager.createQuery("UPDATE " + finalTarget + " SET status = 'PENDING'" + whereSql);
                        if (hasIds) tgtQ.setParameter("ids", idChunk);
                        if (hasRegs) tgtQ.setParameter("regs", regChunk);
                        tgtQ.executeUpdate();
                    } catch (Exception ignored) {}

                    try {
                        if (hasRegs) {
                            LocalDateTime nowStamp = LocalDateTime.now();
                            List<NewBillDetail> masters = entityManager.createQuery("SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                                .setParameter("regs", regChunk).getResultList();
                            for (NewBillDetail m : masters) {
                                String cleanReg = m.getBillRegisterNo() != null ? m.getBillRegisterNo().trim() : "";
                                if ("A1".equalsIgnoreCase(finalTarget)) {
                                    if (m.getB1ReceivedAt() == null) { m.setB1ReceivedAt(nowStamp); }
                                    m.setCurrentStage("A1");
                                    m.setBillStatus("FORWARDED_TO_A1");
                                    repository.save(m);
                                    Optional<A1> ex = a1Repository.findByBillRegisterNo(cleanReg);
                                    if (ex.isEmpty()) { A1 a = new A1(); copyMasterToAssistantBase(m, a); a.setB1ReceivedAt(m.getB1ReceivedAt() != null ? m.getB1ReceivedAt() : nowStamp); a.setStatus("FORWARDED_TO_A1"); a1Repository.save(a); }
                                    else { A1 a = ex.get(); if (a.getB1ReceivedAt() == null) a.setB1ReceivedAt(nowStamp); a.setStatus("FORWARDED_TO_A1"); a1Repository.save(a); }
                                } else if ("A2".equalsIgnoreCase(finalTarget)) {
                                    if (m.getB2ReceivedAt() == null) { m.setB2ReceivedAt(nowStamp); repository.save(m); }
                                    Optional<A2> ex = a2Repository.findByBillRegisterNo(cleanReg);
                                    if (ex.isEmpty()) { A2 a = new A2(); copyMasterToAssistantBase(m, a); a.setB2ReceivedAt(m.getB2ReceivedAt() != null ? m.getB2ReceivedAt() : nowStamp); a.setStatus("FORWARDED_TO_A2"); a2Repository.save(a); }
                                    else { A2 a = ex.get(); if (a.getB2ReceivedAt() == null) a.setB2ReceivedAt(nowStamp); a.setStatus("FORWARDED_TO_A2"); a2Repository.save(a); }
                                } else if ("A3".equalsIgnoreCase(finalTarget)) {
                                    if (m.getB3ReceivedAt() == null) { m.setB3ReceivedAt(nowStamp); repository.save(m); }
                                    Optional<A3> ex = a3Repository.findByBillRegisterNo(cleanReg);
                                    if (ex.isEmpty()) { A3 a = new A3(); copyMasterToAssistantBase(m, a); a.setB3ReceivedAt(m.getB3ReceivedAt() != null ? m.getB3ReceivedAt() : nowStamp); a.setStatus("FORWARDED_TO_A3"); a3Repository.save(a); }
                                    else { A3 a = ex.get(); if (a.getB3ReceivedAt() == null) a.setB3ReceivedAt(nowStamp); a.setStatus("FORWARDED_TO_A3"); a3Repository.save(a); }
                                } else if ("A4".equalsIgnoreCase(finalTarget)) {
                                    if (m.getCmchisReceivedAt() == null) { m.setCmchisReceivedAt(nowStamp); repository.save(m); }
                                    Optional<A4> ex = a4Repository.findByBillRegisterNo(cleanReg);
                                    if (ex.isEmpty()) { A4 a = new A4(); copyMasterToAssistantBase(m, a); a.setCmchisReceivedAt(m.getCmchisReceivedAt() != null ? m.getCmchisReceivedAt() : nowStamp); a.setStatus("FORWARDED_TO_A4"); a4Repository.save(a); }
                                    else { A4 a = ex.get(); if (a.getCmchisReceivedAt() == null) a.setCmchisReceivedAt(nowStamp); a.setStatus("FORWARDED_TO_A4"); a4Repository.save(a); }
                                }
                            }
                        }
                    } catch (Exception ignored) {}
                } else if ("OS".equals(finalTarget)) {
                    for (String tbl : List.of("A1", "A2", "A3", "A4", "AssistantBill")) {
                        try {
                            var q = entityManager.createQuery("UPDATE " + tbl + " SET status = 'FORWARDED_TO_DISTRIBUTE'" + whereSql);
                            if (hasIds) q.setParameter("ids", idChunk);
                            if (hasRegs) q.setParameter("regs", regChunk);
                            q.executeUpdate();
                        } catch (Exception ignored) {}
                    }
                    if (hasRegs) {
                        try {
                            List<NewBillDetail> masters = entityManager.createQuery("SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                                .setParameter("regs", regChunk).getResultList();
                            for (NewBillDetail m : masters) {
                                Optional<ApprovalBill> appOpt = approvalBillRepository.findByBillRegisterNo(m.getBillRegisterNo());
                                ApprovalBill app = appOpt.orElse(new ApprovalBill());
                                copyMasterToAssistantBase(m, app);
                                app.setStatus("FORWARDED_TO_DISTRIBUTE");
                                app.setApprovalStatus("PENDING");
                                app.setSourceAssistant(sourceAssistant != null ? sourceAssistant : "A1");
                                app.setAssistantTypeSource(sourceAssistant != null ? sourceAssistant : "A1");
                                approvalBillRepository.save(app);
                            }
                        } catch (Exception ignored) {}
                    }
                } else if ("JAO".equals(finalTarget)) {
                    for (String tbl : List.of("A1", "A2", "A3", "A4", "AssistantBill")) {
                        try {
                            var q = entityManager.createQuery("UPDATE " + tbl + " SET status = 'FORWARDED_TO_JAO'" + whereSql);
                            if (hasIds) q.setParameter("ids", idChunk);
                            if (hasRegs) q.setParameter("regs", regChunk);
                            q.executeUpdate();
                        } catch (Exception ignored) {}
                    }
                    if (hasRegs) {
                        try {
                            List<NewBillDetail> masters = entityManager.createQuery("SELECT b FROM NewBillDetail b WHERE b.billRegisterNo IN :regs", NewBillDetail.class)
                                .setParameter("regs", regChunk).getResultList();
                            for (NewBillDetail m : masters) {
                                Optional<ApprovalBill> appOpt = approvalBillRepository.findByBillRegisterNo(m.getBillRegisterNo());
                                ApprovalBill app = appOpt.orElse(new ApprovalBill());
                                copyMasterToAssistantBase(m, app);
                                app.setStatus("FORWARDED_TO_JAO");
                                app.setApprovalStatus("PENDING");
                                app.setSourceAssistant(sourceAssistant != null ? sourceAssistant : "OS");
                                app.setAssistantTypeSource(sourceAssistant != null ? sourceAssistant : "OS");
                                approvalBillRepository.save(app);
                            }
                        } catch (Exception ignored) {}
                    }
                }

                totalProcessed += Math.max(idChunk.size(), regChunk.size());
            }

            String msg = ("PUSHBACK".equalsIgnoreCase(action) ? "Pushback Successfully" : "Forwarded Successfully");
            return ResponseEntity.ok(Map.of("success", true, "message", msg, "count", totalProcessed, "targetStage", targetStage));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    private boolean matchBill(com.example.demo.entity.AssistantBaseTable b, Long billId, String regNo) {
        if (b == null) return false;
        if (billId != null && billId.equals(b.getId())) return true;
        if (regNo != null && !regNo.isBlank() && b.getBillRegisterNo() != null && !b.getBillRegisterNo().isBlank()) {
            return regNo.trim().equalsIgnoreCase(b.getBillRegisterNo().trim());
        }
        return false;
    }

    private AssistantBaseTable findBillInAssistantRepos(Long billId, String regNo) {
        if (billId != null) {
            Optional<ApprovalBill> app = approvalBillRepository.findById(billId);
            if (app.isPresent()) return app.get();
            Optional<A1> a1 = a1Repository.findById(billId);
            if (a1.isPresent()) return a1.get();
            Optional<A2> a2 = a2Repository.findById(billId);
            if (a2.isPresent()) return a2.get();
            Optional<A3> a3 = a3Repository.findById(billId);
            if (a3.isPresent()) return a3.get();
            Optional<A4> a4 = a4Repository.findById(billId);
            if (a4.isPresent()) return a4.get();
            Optional<AssistantBill> rc = assistantBillRepository.findById(billId);
            if (rc.isPresent()) return rc.get();
        }
        if (regNo != null && !regNo.isBlank()) {
            String clean = regNo.trim();
            Optional<ApprovalBill> app = approvalBillRepository.findAll().stream().filter(b -> clean.equalsIgnoreCase(b.getBillRegisterNo() != null ? b.getBillRegisterNo().trim() : "")).findFirst();
            if (app.isPresent()) return app.get();
            Optional<A1> a1 = a1Repository.findAll().stream().filter(b -> clean.equalsIgnoreCase(b.getBillRegisterNo() != null ? b.getBillRegisterNo().trim() : "")).findFirst();
            if (a1.isPresent()) return a1.get();
            Optional<A2> a2 = a2Repository.findAll().stream().filter(b -> clean.equalsIgnoreCase(b.getBillRegisterNo() != null ? b.getBillRegisterNo().trim() : "")).findFirst();
            if (a2.isPresent()) return a2.get();
            Optional<A3> a3 = a3Repository.findAll().stream().filter(b -> clean.equalsIgnoreCase(b.getBillRegisterNo() != null ? b.getBillRegisterNo().trim() : "")).findFirst();
            if (a3.isPresent()) return a3.get();
            Optional<A4> a4 = a4Repository.findAll().stream().filter(b -> clean.equalsIgnoreCase(b.getBillRegisterNo() != null ? b.getBillRegisterNo().trim() : "")).findFirst();
            if (a4.isPresent()) return a4.get();
            Optional<AssistantBill> rc = assistantBillRepository.findAll().stream().filter(b -> clean.equalsIgnoreCase(b.getBillRegisterNo() != null ? b.getBillRegisterNo().trim() : "")).findFirst();
            if (rc.isPresent()) return rc.get();
        }
        return null;
    }

    private void copyAssistantBaseFields(AssistantBaseTable source, AssistantBaseTable target) {
        if (source.getReceivedDate() != null) target.setReceivedDate(source.getReceivedDate());
        if (source.getCompanyNameAndAddress() != null) target.setCompanyNameAndAddress(source.getCompanyNameAndAddress());
        if (source.getInvoiceNo() != null) target.setInvoiceNo(source.getInvoiceNo());
        if (source.getInvoiceDate() != null) target.setInvoiceDate(source.getInvoiceDate());
        if (source.getAmount() != null) target.setAmount(source.getAmount());
        if (source.getSupplyOrderNo() != null) target.setSupplyOrderNo(source.getSupplyOrderNo());
        if (source.getSupplyOrderDate() != null) target.setSupplyOrderDate(source.getSupplyOrderDate());
        if (source.getSupplyTo() != null) target.setSupplyTo(source.getSupplyTo());
        if (source.getStockBookName() != null) target.setStockBookName(source.getStockBookName());
        if (source.getStockBookPageNo() != null) target.setStockBookPageNo(source.getStockBookPageNo());
        if (source.getPendingPaid() != null) target.setPendingPaid(source.getPendingPaid());
        if (source.getPaymentMode() != null) target.setPaymentMode(source.getPaymentMode());
        if (source.getPaidInvoiceAmount() != null) target.setPaidInvoiceAmount(source.getPaidInvoiceAmount());
        if (source.getBillNetAmount() != null) target.setBillNetAmount(source.getBillNetAmount());
        if (source.getPaidDate() != null) target.setPaidDate(source.getPaidDate());
        if (source.getPaymentChequeTokenNo() != null) target.setPaymentChequeTokenNo(source.getPaymentChequeTokenNo());
        if (source.getAttachedInvoiceName() != null) target.setAttachedInvoiceName(source.getAttachedInvoiceName());
        if (source.getAttachedInvoiceType() != null) target.setAttachedInvoiceType(source.getAttachedInvoiceType());
        if (source.getAttachedInvoiceData() != null) target.setAttachedInvoiceData(source.getAttachedInvoiceData());
        if (source.getAttachedSupplyOrderName() != null) target.setAttachedSupplyOrderName(source.getAttachedSupplyOrderName());
        if (source.getAttachedSupplyOrderType() != null) target.setAttachedSupplyOrderType(source.getAttachedSupplyOrderType());
        if (source.getAttachedSupplyOrderData() != null) target.setAttachedSupplyOrderData(source.getAttachedSupplyOrderData());
    }

    private void copyMasterToAssistantBase(NewBillDetail master, com.example.demo.entity.AssistantBaseTable target) {
        target.setBillRegisterNo(master.getBillRegisterNo());
        target.setReceivedDate(master.getReceivedDate());
        target.setCompanyNameAndAddress(master.getCompanyNameAndAddress());
        target.setInvoiceNo(master.getInvoiceNo());
        target.setInvoiceDate(master.getInvoiceDate());
        target.setAmount(master.getAmount());
        target.setSupplyOrderNo(master.getSupplyOrderNo());
        target.setSupplyOrderDate(master.getSupplyOrderDate());
        target.setSupplyTo(master.getSupplyTo());
        target.setStockBookName(master.getStockBookName());
        target.setStockBookPageNo(master.getStockBookPageNo());
        target.setPaymentMode(master.getPaymentMode());
        target.setPendingPaid(master.getPendingPaid() != null ? master.getPendingPaid() : "Pending");
        target.setPaidInvoiceAmount(master.getPaidInvoiceAmount());
        target.setBillNetAmount(master.getBillNetAmount());
        target.setPaidDate(master.getPaidDate());
        target.setPaymentChequeTokenNo(master.getPaymentChequeTokenNo());
        target.setAttachedInvoiceName(master.getAttachedInvoiceName());
        target.setAttachedInvoiceType(master.getAttachedInvoiceType());
        target.setAttachedInvoiceData(master.getAttachedInvoiceData());
        target.setAttachedSupplyOrderName(master.getAttachedSupplyOrderName());
        target.setAttachedSupplyOrderType(master.getAttachedSupplyOrderType());
        target.setAttachedSupplyOrderData(master.getAttachedSupplyOrderData());
    }

    @PostMapping("/return-for-correction")
    public ResponseEntity<?> returnBillForCorrection(
            @RequestParam(required = false) List<String> regNos,
            @RequestParam(required = false) List<Long> ids,
            @RequestParam(required = false) String reasons,
            @RequestParam(required = false) String remarks,
            @RequestParam(required = false, defaultValue = "BILL_ENTRY") String returnTo,
            @RequestParam(required = false, defaultValue = "Stock Officer") String fromRole,
            @RequestParam(required = false) String fromUserName,
            @RequestParam(required = false) org.springframework.web.multipart.MultipartFile attachment) {
        try {
            List<String> resolvedRegNos = new java.util.ArrayList<>();
            if (regNos != null) resolvedRegNos.addAll(regNos);

            if (ids != null && !ids.isEmpty()) {
                for (Long id : ids) {
                    repository.findById(id).ifPresent(b -> {
                        if (b.getBillRegisterNo() != null && !b.getBillRegisterNo().isBlank()) {
                            resolvedRegNos.add(b.getBillRegisterNo().trim());
                        }
                    });
                    stockOfficerBillRepository.findById(id).ifPresent(b -> {
                        if (b.getBillRegisterNo() != null && !b.getBillRegisterNo().isBlank()) {
                            resolvedRegNos.add(b.getBillRegisterNo().trim());
                        }
                    });
                }
            }

            if (resolvedRegNos.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No valid bills provided for return"));
            }

            String reasonText = (reasons != null && !reasons.isBlank()) ? reasons : "Correction required";
            String fullReason = reasonText + (remarks != null && !remarks.isBlank() ? " | " + remarks : "");
            LocalDateTime now = LocalDateTime.now();

            byte[] attachBytes = null;
            String attachName = null;
            String attachType = null;
            if (attachment != null && !attachment.isEmpty()) {
                attachBytes = attachment.getBytes();
                attachName = attachment.getOriginalFilename();
                attachType = attachment.getContentType();
            }

            int count = 0;
            for (String reg : resolvedRegNos) {
                if (reg == null || reg.isBlank()) continue;
                String regClean = reg.trim();

                // 1. Log Audit Trail
                com.example.demo.entity.BillCorrectionAuditTrail audit = new com.example.demo.entity.BillCorrectionAuditTrail();
                audit.setBillRegisterNo(regClean);
                audit.setCreatedAt(now);
                audit.setFromRole(fromRole);
                audit.setFromUserName(fromUserName != null ? fromUserName : fromRole);
                audit.setToRole(returnTo);
                audit.setAction("RETURNED_FOR_CORRECTION");
                audit.setReasons(reasonText);
                audit.setRemarks(remarks != null ? remarks : "");
                audit.setAttachmentName(attachName);
                audit.setAttachmentType(attachType);
                audit.setAttachmentData(attachBytes);
                auditTrailRepository.save(audit);

                // 2. Update NewBillDetail master
                Optional<NewBillDetail> masterOpt = repository.findByBillRegisterNo(regClean);
                if (masterOpt.isPresent()) {
                    NewBillDetail nb = masterOpt.get();
                    nb.setBillStatus("RETURNED_FOR_CORRECTION");
                    nb.setCurrentStage(returnTo);
                    nb.setReturnReason(fullReason);
                    nb.setPendingPaid("Process");
                    nb.setUpdatedAt(now);
                    repository.save(nb);
                }

                // 3. Update or remove from StockOfficerBill pending list
                Optional<StockOfficerBill> soOpt = stockOfficerBillRepository.findByBillRegisterNo(regClean);
                if (soOpt.isPresent()) {
                    StockOfficerBill so = soOpt.get();
                    so.setStatus("RETURNED_FOR_CORRECTION");
                    stockOfficerBillRepository.save(so);
                }

                count++;
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "count", count,
                    "message", "Successfully returned " + count + " bill(s) for correction to " + returnTo
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Return failed: " + e.getMessage()));
        }
    }

    @GetMapping("/audit-trail/{billRegisterNo}")
    public ResponseEntity<?> getAuditTrailForBill(@PathVariable String billRegisterNo) {
        try {
            List<com.example.demo.entity.BillCorrectionAuditTrail> list = 
                    auditTrailRepository.findByBillRegisterNoOrderByCreatedAtDesc(billRegisterNo.trim());
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @GetMapping("/returned-bills")
    public ResponseEntity<?> getReturnedBills(@RequestParam(required = false) String returnTo) {
        try {
            List<NewBillDetail> list = repository.findByBillStatusOrderByIdDesc("RETURNED_FOR_CORRECTION");
            if (returnTo != null && !returnTo.isBlank()) {
                list = list.stream()
                        .filter(b -> b.getCurrentStage() != null && b.getCurrentStage().equalsIgnoreCase(returnTo.trim()))
                        .toList();
            }
            return ResponseEntity.ok(list);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    private String getStageDisplayName(String stage) {
        if (stage == null) return "Unknown Stage";
        String s = stage.toUpperCase().trim();
        if ("BILLING_ENTRY".equals(s) || "ENTRY".equals(s) || "NEW_BILLS".equals(s)) return "Billing Entry";
        if ("SO1".equals(s) || "SO-1".equals(s) || "STOCK_OFFICER_1".equals(s)) return "Stock Officer-1 (SO-1)";
        if ("SO2".equals(s) || "SO-2".equals(s) || "STOCK_OFFICER_2".equals(s)) return "Stock Officer-2 (SO-2)";
        if ("SO3".equals(s) || "SO-3".equals(s) || "STOCK_OFFICER_3".equals(s)) return "Stock Officer-3 (SO-3)";
        if ("SO4".equals(s) || "SO-4".equals(s) || "STOCK_OFFICER_4".equals(s)) return "Stock Officer-4 (SO-4)";
        if ("SO5".equals(s) || "SO-5".equals(s) || "STOCK_OFFICER_5".equals(s)) return "Stock Officer-5 (SO-5)";
        if ("RC".equals(s) || "RECORD_CLERK".equals(s) || "RC_SECTION".equals(s)) return "Record Clerk (RC Section)";
        if ("A1".equals(s) || "S1".equals(s) || "B1".equals(s)) return "Assistant-1 (A1)";
        if ("A2".equals(s) || "S2".equals(s) || "B2".equals(s)) return "Assistant-2 (A2)";
        if ("A3".equals(s) || "B3".equals(s) || "CMCHIS".equals(s) || "CMCHIS-1".equals(s)) return "CMCHIS (A3)";
        if ("A4".equals(s) || "ACCOUNTANT".equals(s)) return "Accountant (A4)";
        if ("OS".equals(s) || "OS_VERIFIER".equals(s) || "SUPERINTENDENT".equals(s) || "VERIFIER".equals(s)) return "Office Superintendent (OS)";
        if ("JAO".equals(s) || "JAO_APPROVER".equals(s) || "APPROVER".equals(s)) return "JAO (Approver)";
        if ("PAID_CLOSED".equals(s) || "PAID".equals(s)) return "Paid / Closed";
        return stage;
    }
}
