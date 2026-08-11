package com.example.demo.controller;

import com.example.demo.entity.A1;
import com.example.demo.entity.A2;
import com.example.demo.entity.A3;
import com.example.demo.entity.A4;
import com.example.demo.entity.AssistantBill;
import com.example.demo.entity.ApprovalBill;
import com.example.demo.entity.AssistantBaseTable;
import com.example.demo.repository.A1Repository;
import com.example.demo.repository.A2Repository;
import com.example.demo.repository.A3Repository;
import com.example.demo.repository.A4Repository;
import com.example.demo.repository.AssistantBillRepository;
import com.example.demo.repository.ApprovalBillRepository;
import com.example.demo.repository.NewBillDetailRepository;
import com.example.demo.entity.NewBillDetail;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/assistant-tables")
@Transactional
public class AssistantTableController {

    @Autowired
    private A1Repository a1Repository;

    @Autowired
    private A2Repository a2Repository;

    @Autowired
    private A3Repository a3Repository;

    @Autowired
    private A4Repository a4Repository;

    @Autowired
    private AssistantBillRepository assistantBillRepository;

    @Autowired
    private ApprovalBillRepository approvalBillRepository;

    @Autowired
    private NewBillDetailRepository newBillDetailRepository;

    @GetMapping("/{assistantType}")
    public ResponseEntity<?> getTableData(
            @PathVariable String assistantType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        try {
            org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
            if ("A1".equalsIgnoreCase(assistantType)) {
                return ResponseEntity.ok(a1Repository.findAllByOrderByIdDesc(pageable));
            } else if ("A2".equalsIgnoreCase(assistantType)) {
                return ResponseEntity.ok(a2Repository.findAllByOrderByIdDesc(pageable));
            } else if ("A3".equalsIgnoreCase(assistantType)) {
                return ResponseEntity.ok(a3Repository.findAllByOrderByIdDesc(pageable));
            } else if ("A4".equalsIgnoreCase(assistantType)) {
                return ResponseEntity.ok(a4Repository.findAllByOrderByIdDesc(pageable));
            } else if ("RC".equalsIgnoreCase(assistantType) || "ASST".equalsIgnoreCase(assistantType)) {
                return ResponseEntity.ok(assistantBillRepository.findAllByOrderByIdDesc(pageable));
            } else {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid assistant type"));
            }
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{assistantType}/download/{id}")
    public ResponseEntity<byte[]> downloadInvoice(@PathVariable String assistantType, @PathVariable Long id) {
        Optional<? extends AssistantBaseTable> billOpt = Optional.empty();
        if ("A1".equalsIgnoreCase(assistantType)) billOpt = a1Repository.findById(id);
        else if ("A2".equalsIgnoreCase(assistantType)) billOpt = a2Repository.findById(id);
        else if ("A3".equalsIgnoreCase(assistantType)) billOpt = a3Repository.findById(id);
        else if ("A4".equalsIgnoreCase(assistantType)) billOpt = a4Repository.findById(id);
        else if ("RC".equalsIgnoreCase(assistantType) || "ASST".equalsIgnoreCase(assistantType)) billOpt = assistantBillRepository.findById(id);

        if (billOpt.isPresent() && billOpt.get().getAttachedInvoiceData() != null) {
            AssistantBaseTable bill = billOpt.get();
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + bill.getAttachedInvoiceName() + "\"")
                    .contentType(org.springframework.http.MediaType.parseMediaType(bill.getAttachedInvoiceType()))
                    .body(bill.getAttachedInvoiceData());
        }
        return ResponseEntity.status(404).build();
    }

    @GetMapping("/{assistantType}/download-supply-order/{id}")
    public ResponseEntity<byte[]> downloadSupplyOrder(@PathVariable String assistantType, @PathVariable Long id) {
        Optional<? extends AssistantBaseTable> billOpt = Optional.empty();
        if ("A1".equalsIgnoreCase(assistantType)) billOpt = a1Repository.findById(id);
        else if ("A2".equalsIgnoreCase(assistantType)) billOpt = a2Repository.findById(id);
        else if ("A3".equalsIgnoreCase(assistantType)) billOpt = a3Repository.findById(id);
        else if ("A4".equalsIgnoreCase(assistantType)) billOpt = a4Repository.findById(id);
        else if ("RC".equalsIgnoreCase(assistantType) || "ASST".equalsIgnoreCase(assistantType)) billOpt = assistantBillRepository.findById(id);

        if (billOpt.isPresent() && billOpt.get().getAttachedSupplyOrderData() != null) {
            AssistantBaseTable bill = billOpt.get();
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + bill.getAttachedSupplyOrderName() + "\"")
                    .contentType(org.springframework.http.MediaType.parseMediaType(bill.getAttachedSupplyOrderType()))
                    .body(bill.getAttachedSupplyOrderData());
        }
        return ResponseEntity.status(404).build();
    }

    @PutMapping("/{assistantType}/{id}")
    public ResponseEntity<?> updatePaymentDetails(@PathVariable String assistantType,
                                                  @PathVariable Long id,
                                                  @RequestBody AssistantBaseTable payload) {
        try {
            if ("A1".equalsIgnoreCase(assistantType)) {
                Optional<A1> a1Opt = a1Repository.findById(id);
                if (a1Opt.isPresent()) {
                    A1 a1 = a1Opt.get();
                    updateFields(a1, payload);
                    a1Repository.save(a1);
                    
                    syncNewBillDetailPaymentFields(a1);
                    return ResponseEntity.ok(Map.of("success", true));
                }
            } else if ("A2".equalsIgnoreCase(assistantType)) {
                Optional<A2> a2Opt = a2Repository.findById(id);
                if (a2Opt.isPresent()) {
                    A2 a2 = a2Opt.get();
                    updateFields(a2, payload);
                    a2Repository.save(a2);
                    
                    syncNewBillDetailPaymentFields(a2);
                    return ResponseEntity.ok(Map.of("success", true));
                }
            } else if ("A3".equalsIgnoreCase(assistantType)) {
                Optional<A3> a3Opt = a3Repository.findById(id);
                if (a3Opt.isPresent()) {
                    A3 a3 = a3Opt.get();
                    updateFields(a3, payload);
                    a3Repository.save(a3);
                    
                    syncNewBillDetailPaymentFields(a3);
                    return ResponseEntity.ok(Map.of("success", true));
                }
            } else if ("A4".equalsIgnoreCase(assistantType)) {
                Optional<A4> a4Opt = a4Repository.findById(id);
                if (a4Opt.isPresent()) {
                    A4 a4 = a4Opt.get();
                    updateFields(a4, payload);
                    a4Repository.save(a4);
                    syncNewBillDetailPaymentFields(a4);
                    return ResponseEntity.ok(Map.of("success", true));
                }
            } else if ("RC".equalsIgnoreCase(assistantType) || "ASST".equalsIgnoreCase(assistantType)) {
                Optional<AssistantBill> rcOpt = assistantBillRepository.findById(id);
                if (rcOpt.isPresent()) {
                    AssistantBill rc = rcOpt.get();
                    updateFields(rc, payload);
                    assistantBillRepository.save(rc);
                    syncNewBillDetailPaymentFields(rc);
                    return ResponseEntity.ok(Map.of("success", true));
                }
            }
            return ResponseEntity.status(404).body(Map.of("error", "Record not found or invalid assistant type"));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/{assistantType}/{id}/forward-to-distribute")
    public ResponseEntity<?> forwardToDistribute(@PathVariable String assistantType,
                                                 @PathVariable Long id) {
        try {
            AssistantBaseTable bill = null;

            if ("A1".equalsIgnoreCase(assistantType)) {
                Optional<A1> opt = a1Repository.findById(id);
                if (opt.isPresent()) {
                    bill = opt.get();
                    opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                    a1Repository.save(opt.get());
                }
            } else if ("A2".equalsIgnoreCase(assistantType)) {
                Optional<A2> opt = a2Repository.findById(id);
                if (opt.isPresent()) {
                    bill = opt.get();
                    opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                    a2Repository.save(opt.get());
                }
            } else if ("A3".equalsIgnoreCase(assistantType)) {
                Optional<A3> opt = a3Repository.findById(id);
                if (opt.isPresent()) {
                    bill = opt.get();
                    opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                    a3Repository.save(opt.get());
                }
            } else if ("A4".equalsIgnoreCase(assistantType)) {
                Optional<A4> opt = a4Repository.findById(id);
                if (opt.isPresent()) {
                    bill = opt.get();
                    opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                    a4Repository.save(opt.get());
                }
            } else if ("RC".equalsIgnoreCase(assistantType) || "ASST".equalsIgnoreCase(assistantType)) {
                Optional<AssistantBill> opt = assistantBillRepository.findById(id);
                if (opt.isPresent()) {
                    bill = opt.get();
                    opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                    assistantBillRepository.save(opt.get());
                }
            }

            if (bill == null) {
                return ResponseEntity.status(404).body(Map.of("success", false, "message", "Bill not found"));
            }

            // Create an ApprovalBill record for the Distribute Officer
            ApprovalBill approval = new ApprovalBill();
            approval.setBillRegisterNo(bill.getBillRegisterNo());
            approval.setSourceAssistant(assistantType.toUpperCase());
            approval.setReceivedDate(bill.getReceivedDate());
            approval.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            approval.setInvoiceNo(bill.getInvoiceNo());
            approval.setInvoiceDate(bill.getInvoiceDate());
            approval.setAmount(bill.getAmount());
            approval.setSupplyOrderNo(bill.getSupplyOrderNo());
            approval.setSupplyOrderDate(bill.getSupplyOrderDate());
            approval.setSupplyTo(bill.getSupplyTo());
            approval.setStockBookName(bill.getStockBookName());
            approval.setStockBookPageNo(bill.getStockBookPageNo());
            approval.setPendingPaid(bill.getPendingPaid());
            approval.setPaymentMode(bill.getPaymentMode());
            approval.setPaidInvoiceAmount(bill.getPaidInvoiceAmount());
            approval.setBillNetAmount(bill.getBillNetAmount());
            approval.setPaidDate(bill.getPaidDate());
            approval.setPaymentChequeTokenNo(bill.getPaymentChequeTokenNo());
            approval.setAttachedInvoiceName(bill.getAttachedInvoiceName());
            approval.setAttachedInvoiceType(bill.getAttachedInvoiceType());
            approval.setAttachedInvoiceData(bill.getAttachedInvoiceData());
            approval.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
            approval.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
            approval.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
            approval.setForwardedAt(LocalDateTime.now());

            approvalBillRepository.save(approval);

            syncNewBillDetailStatus(bill.getBillRegisterNo(), "FORWARDED_TO_DISTRIBUTE");

            return ResponseEntity.ok(Map.of("success", true, "message", "Bill forwarded to Distribute Officer for approval"));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }

    @PatchMapping("/{assistantType}/bulk-forward")
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> bulkForwardToDistribute(@PathVariable String assistantType,
                                                     @RequestBody Map<String, Object> payload) {
        try {
            List<Integer> idsRaw = (List<Integer>) payload.get("ids");
            if (idsRaw == null || idsRaw.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bills selected"));
            }

            int count = 0;
            for (Integer rawId : idsRaw) {
                Long id = Long.valueOf(rawId);
                AssistantBaseTable bill = null;

                if ("A1".equalsIgnoreCase(assistantType)) {
                    Optional<A1> opt = a1Repository.findById(id);
                    if (opt.isPresent() && !"FORWARDED_TO_DISTRIBUTE".equals(opt.get().getStatus())) {
                        bill = opt.get();
                        opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                        a1Repository.save(opt.get());
                    }
                } else if ("A2".equalsIgnoreCase(assistantType)) {
                    Optional<A2> opt = a2Repository.findById(id);
                    if (opt.isPresent() && !"FORWARDED_TO_DISTRIBUTE".equals(opt.get().getStatus())) {
                        bill = opt.get();
                        opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                        a2Repository.save(opt.get());
                    }
                } else if ("A3".equalsIgnoreCase(assistantType)) {
                    Optional<A3> opt = a3Repository.findById(id);
                    if (opt.isPresent() && !"FORWARDED_TO_DISTRIBUTE".equals(opt.get().getStatus())) {
                        bill = opt.get();
                        opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                        a3Repository.save(opt.get());
                    }
                } else if ("A4".equalsIgnoreCase(assistantType)) {
                    Optional<A4> opt = a4Repository.findById(id);
                    if (opt.isPresent() && !"FORWARDED_TO_DISTRIBUTE".equals(opt.get().getStatus())) {
                        bill = opt.get();
                        opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                        a4Repository.save(opt.get());
                    }
                } else if ("RC".equalsIgnoreCase(assistantType) || "ASST".equalsIgnoreCase(assistantType)) {
                    Optional<AssistantBill> opt = assistantBillRepository.findById(id);
                    if (opt.isPresent() && !"FORWARDED_TO_DISTRIBUTE".equals(opt.get().getStatus())) {
                        bill = opt.get();
                        opt.get().setStatus("FORWARDED_TO_DISTRIBUTE");
                        assistantBillRepository.save(opt.get());
                    }
                }

                if (bill != null) {
                    ApprovalBill approval = new ApprovalBill();
                    approval.setBillRegisterNo(bill.getBillRegisterNo());
                    approval.setSourceAssistant(assistantType.toUpperCase());
                    approval.setReceivedDate(bill.getReceivedDate());
                    approval.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
                    approval.setInvoiceNo(bill.getInvoiceNo());
                    approval.setInvoiceDate(bill.getInvoiceDate());
                    approval.setAmount(bill.getAmount());
                    approval.setSupplyOrderNo(bill.getSupplyOrderNo());
                    approval.setSupplyOrderDate(bill.getSupplyOrderDate());
                    approval.setSupplyTo(bill.getSupplyTo());
                    approval.setStockBookName(bill.getStockBookName());
                    approval.setStockBookPageNo(bill.getStockBookPageNo());
                    approval.setPendingPaid(bill.getPendingPaid());
                    approval.setPaymentMode(bill.getPaymentMode());
                    approval.setPaidInvoiceAmount(bill.getPaidInvoiceAmount());
                    approval.setBillNetAmount(bill.getBillNetAmount());
                    approval.setPaidDate(bill.getPaidDate());
                    approval.setPaymentChequeTokenNo(bill.getPaymentChequeTokenNo());
                    approval.setAttachedInvoiceName(bill.getAttachedInvoiceName());
                    approval.setAttachedInvoiceType(bill.getAttachedInvoiceType());
                    approval.setAttachedInvoiceData(bill.getAttachedInvoiceData());
                    approval.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
                    approval.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
                    approval.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
                    approval.setForwardedAt(LocalDateTime.now());

                    approvalBillRepository.save(approval);
                    syncNewBillDetailStatus(bill.getBillRegisterNo(), "FORWARDED_TO_DISTRIBUTE");
                    count++;
                }
            }

            return ResponseEntity.ok(Map.of("success", true, "message", count + " bills forwarded to Distribute Officer for approval"));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }

    private void updateFields(AssistantBaseTable target, AssistantBaseTable source) {
        // Payment Status is handled automatically, removed from manual update
        if (source.getPaymentMode() != null) target.setPaymentMode(source.getPaymentMode());
        if (source.getPaidInvoiceAmount() != null) target.setPaidInvoiceAmount(source.getPaidInvoiceAmount());
        if (source.getBillNetAmount() != null) target.setBillNetAmount(source.getBillNetAmount());
        if (source.getPaidDate() != null) target.setPaidDate(source.getPaidDate());
        if (source.getPaymentChequeTokenNo() != null) target.setPaymentChequeTokenNo(source.getPaymentChequeTokenNo());
        
        // Ensure it stays "Process" while in assistant's table
        target.setPendingPaid("Process");
    }

    private void syncNewBillDetailPaymentFields(AssistantBaseTable source) {
        Optional<NewBillDetail> opt = newBillDetailRepository.findByBillRegisterNo(source.getBillRegisterNo());
        if (opt.isPresent()) {
            NewBillDetail nb = opt.get();
            // nb.setPendingPaid is NOT updated here to preserve automatic transitions
            if (source.getPaymentMode() != null) nb.setPaymentMode(source.getPaymentMode());
            if (source.getPaidInvoiceAmount() != null) nb.setPaidInvoiceAmount(source.getPaidInvoiceAmount());
            if (source.getBillNetAmount() != null) nb.setBillNetAmount(source.getBillNetAmount());
            if (source.getPaidDate() != null) nb.setPaidDate(source.getPaidDate());
            if (source.getPaymentChequeTokenNo() != null) nb.setPaymentChequeTokenNo(source.getPaymentChequeTokenNo());
            
            // Ensure status is at least "Process" if payment info is being added
            if (!"Paid".equals(nb.getPendingPaid())) {
                nb.setPendingPaid("Process");
            }
            
            newBillDetailRepository.save(nb);
        }
    }

    private void syncNewBillDetailStatus(String billRegisterNo, String status) {
        Optional<NewBillDetail> opt = newBillDetailRepository.findByBillRegisterNo(billRegisterNo);
        if (opt.isPresent()) {
            NewBillDetail nb = opt.get();
            nb.setBillStatus(status);
            newBillDetailRepository.save(nb);
        }
    }
}

