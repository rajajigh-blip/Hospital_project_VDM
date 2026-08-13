package com.example.demo.controller;

import com.example.demo.entity.StockOfficerBill;
import com.example.demo.entity.RejectedBill;
import com.example.demo.entity.AssistantBill;
import com.example.demo.repository.StockOfficerBillRepository;
import com.example.demo.repository.RejectedBillRepository;
import com.example.demo.repository.NewBillDetailRepository;
import com.example.demo.repository.AssistantBillRepository;
import com.example.demo.entity.NewBillDetail;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/stock-officer-bills")
@Transactional
public class StockOfficerBillController {

    @Autowired
    private StockOfficerBillRepository repository;

    @Autowired
    private RejectedBillRepository rejectedBillRepository;

    @Autowired
    private NewBillDetailRepository newBillDetailRepository;

    @Autowired
    private AssistantBillRepository assistantBillRepository;

    @GetMapping("/test")
    public ResponseEntity<String> test() {
        return ResponseEntity.ok("Controller is reachable");
    }

    @GetMapping("/officer/{officerType}")
    public ResponseEntity<?> getBillsByOfficer(@PathVariable String officerType) {
        try {
            List<StockOfficerBill> allPending = repository.findByStatusOrderByCreatedAtDesc("PENDING");
            
            String officerNum = officerType != null ? officerType.replaceAll("\\D+", "") : "";
            
            List<StockOfficerBill> filtered = allPending.stream().filter(bill -> {
                String target = bill.getTargetOfficer();
                if (target == null) return false;
                
                if (target.equalsIgnoreCase(officerType) || target.contains(officerType) || officerType.contains(target)) {
                    return true;
                }
                
                if (!officerNum.isEmpty()) {
                    String targetNum = target.replaceAll("\\D+", "");
                    if (officerNum.equals(targetNum)) {
                        return true;
                    }
                }
                return false;
            }).toList();

            return ResponseEntity.ok(filtered);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage(), "cause", e.getCause() != null ? e.getCause().getMessage() : ""));
        }
    }

    @PostMapping("/{id}/process")
    public ResponseEntity<?> processBillAction(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        Optional<StockOfficerBill> billOpt = repository.findById(id);
        if (!billOpt.isPresent()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("success", false, "message", "Bill not found"));
        }

        StockOfficerBill bill = billOpt.get();
        String action = payload.get("action"); // REJECT or DISTRIBUTE
        String stockBookName = payload.get("stockBookName");
        String pageNo = payload.get("pageNo");

        Optional<NewBillDetail> nbOpt = newBillDetailRepository.findByBillRegisterNo(bill.getBillRegisterNo());
        if (nbOpt.isPresent()) {
            NewBillDetail nb = nbOpt.get();
            if (!"REJECT".equalsIgnoreCase(action)) {
                nb.setStockBookName(stockBookName);
                nb.setStockBookPageNo(pageNo);
                nb.setBillStatus("FORWARDED_TO_RECORD_CLERK");
                nb.setCurrentStage("RECORD_CLERK");
                nb.setPendingPaid("Process");
            } else if ("REJECT".equalsIgnoreCase(action)) {
                nb.setBillStatus("REJECTED_BY_STOCK");
                nb.setPendingPaid("Pending");
            }
            newBillDetailRepository.save(nb);
        }

        if (!"REJECT".equalsIgnoreCase(action)) {
            bill.setStockBookName(stockBookName);
            bill.setPageNo(pageNo);
            bill.setStatus("FORWARDED_TO_RECORD_CLERK");
        }

        if ("REJECT".equalsIgnoreCase(action)) {
            bill.setStatus("REJECTED");
            
            // Create RejectedBill
            RejectedBill rejected = new RejectedBill();
            rejected.setBillRegisterNo(bill.getBillRegisterNo());
            rejected.setRejectStockOfficer(bill.getTargetOfficer());
            rejected.setStockBookName(stockBookName);
            rejected.setPageNo(pageNo);
            rejected.setReceivedDate(bill.getReceivedDate());
            rejected.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            rejected.setInvoiceNo(bill.getInvoiceNo());
            rejected.setInvoiceDate(bill.getInvoiceDate());
            rejected.setAmount(bill.getAmount());
            rejected.setAttachedInvoiceName(bill.getAttachedInvoiceName());
            rejected.setAttachedInvoiceType(bill.getAttachedInvoiceType());
            rejected.setAttachedInvoiceData(bill.getAttachedInvoiceData());
            rejected.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
            rejected.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
            rejected.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
            rejected.setSupplyOrderNo(bill.getSupplyOrderNo());
            rejected.setSupplyOrderDate(bill.getSupplyOrderDate());
            rejected.setSupplyTo(bill.getSupplyTo());
            rejected.setRejectedAt(LocalDateTime.now());
            
            rejectedBillRepository.save(rejected);

        } else if ("RECORD_CLERK".equalsIgnoreCase(action) || "DISTRIBUTE".equalsIgnoreCase(action)) {
            bill.setStatus("FORWARDED_TO_RECORD_CLERK");
            bill.setStockBookName(stockBookName);
            bill.setPageNo(pageNo);
            
            // Save AssistantBill record for Record Clerk
            AssistantBill rcBill = new AssistantBill();
            rcBill.setBillRegisterNo(bill.getBillRegisterNo());
            rcBill.setTargetAssistant("RC");
            rcBill.setSourceStockOfficer(bill.getTargetOfficer());
            rcBill.setStockBookName(stockBookName);
            rcBill.setStockBookPageNo(pageNo);
            rcBill.setReceivedDate(bill.getReceivedDate());
            rcBill.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
            rcBill.setInvoiceNo(bill.getInvoiceNo());
            rcBill.setInvoiceDate(bill.getInvoiceDate());
            rcBill.setAmount(bill.getAmount());
            rcBill.setAttachedInvoiceName(bill.getAttachedInvoiceName());
            rcBill.setAttachedInvoiceType(bill.getAttachedInvoiceType());
            rcBill.setAttachedInvoiceData(bill.getAttachedInvoiceData());
            rcBill.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
            rcBill.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
            rcBill.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
            rcBill.setSupplyOrderNo(bill.getSupplyOrderNo());
            rcBill.setSupplyOrderDate(bill.getSupplyOrderDate());
            rcBill.setSupplyTo(bill.getSupplyTo());
            rcBill.setStatus("FORWARDED_TO_RECORD_CLERK");
            rcBill.setForwardedAt(LocalDateTime.now());
            
            assistantBillRepository.save(rcBill);
        } else {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Invalid action"));
        }

        repository.save(bill);

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("message", "Bill processed successfully");
        return ResponseEntity.ok(response);
    }

    @GetMapping("/download/{id}")
    public ResponseEntity<byte[]> downloadInvoice(@PathVariable Long id) {
        Optional<StockOfficerBill> billOpt = repository.findById(id);
        if (billOpt.isPresent()) {
            StockOfficerBill bill = billOpt.get();
            if (bill.getAttachedInvoiceData() != null) {
                return ResponseEntity.ok()
                        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + bill.getAttachedInvoiceName() + "\"")
                        .contentType(MediaType.parseMediaType(bill.getAttachedInvoiceType()))
                        .body(bill.getAttachedInvoiceData());
            }
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
    }

    @GetMapping("/download-supply-order/{id}")
    public ResponseEntity<byte[]> downloadSupplyOrder(@PathVariable Long id) {
        Optional<StockOfficerBill> billOpt = repository.findById(id);
        if (billOpt.isPresent()) {
            StockOfficerBill bill = billOpt.get();
            if (bill.getAttachedSupplyOrderData() != null) {
                return ResponseEntity.ok()
                        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + bill.getAttachedSupplyOrderName() + "\"")
                        .contentType(MediaType.parseMediaType(bill.getAttachedSupplyOrderType()))
                        .body(bill.getAttachedSupplyOrderData());
            }
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
    }

    @PatchMapping("/bulk-process")
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> bulkProcessBills(@RequestBody Map<String, Object> payload) {
        try {
            String action = (String) payload.get("action");
            List<Map<String, Object>> billsData = (List<Map<String, Object>>) payload.get("bills");

            if (billsData == null || billsData.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bills provided"));
            }

            int count = 0;
            for (Map<String, Object> billData : billsData) {
                Long id = Long.valueOf(billData.get("id").toString());
                String stockBookName = (String) billData.get("stockBookName");
                String pageNo = (String) billData.get("pageNo");

                Optional<StockOfficerBill> billOpt = repository.findById(id);
                if (billOpt.isPresent()) {
                    StockOfficerBill bill = billOpt.get();
                    if (!"PENDING".equals(bill.getStatus())) {
                        return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Bill " + bill.getBillRegisterNo() + " is already processed. Please refresh the page."));
                    }

                    Optional<NewBillDetail> nbOpt = newBillDetailRepository.findByBillRegisterNo(bill.getBillRegisterNo());
                    if (nbOpt.isPresent()) {
                        NewBillDetail nb = nbOpt.get();
                        if ("RECORD_CLERK".equalsIgnoreCase(action) || "DISTRIBUTE".equalsIgnoreCase(action)) {
                            nb.setStockBookName(stockBookName);
                            nb.setStockBookPageNo(pageNo);
                            nb.setBillStatus("FORWARDED_TO_RECORD_CLERK");
                            nb.setCurrentStage("RECORD_CLERK");
                            nb.setPendingPaid("Process");
                        } else if ("REJECT".equalsIgnoreCase(action)) {
                            nb.setBillStatus("REJECTED_BY_STOCK");
                            nb.setPendingPaid("Pending");
                        }
                        newBillDetailRepository.save(nb);
                    }

                    if ("RECORD_CLERK".equalsIgnoreCase(action) || "DISTRIBUTE".equalsIgnoreCase(action)) {
                        bill.setStatus("FORWARDED_TO_RECORD_CLERK");
                        bill.setStockBookName(stockBookName);
                        bill.setPageNo(pageNo);
                        
                        AssistantBill rcBill = new AssistantBill();
                        rcBill.setBillRegisterNo(bill.getBillRegisterNo());
                        rcBill.setTargetAssistant("RC");
                        rcBill.setSourceStockOfficer(bill.getTargetOfficer());
                        rcBill.setStockBookName(stockBookName);
                        rcBill.setStockBookPageNo(pageNo);
                        rcBill.setReceivedDate(bill.getReceivedDate());
                        rcBill.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
                        rcBill.setInvoiceNo(bill.getInvoiceNo());
                        rcBill.setInvoiceDate(bill.getInvoiceDate());
                        rcBill.setAmount(bill.getAmount());
                        rcBill.setAttachedInvoiceName(bill.getAttachedInvoiceName());
                        rcBill.setAttachedInvoiceType(bill.getAttachedInvoiceType());
                        rcBill.setAttachedInvoiceData(bill.getAttachedInvoiceData());
                        rcBill.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
                        rcBill.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
                        rcBill.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
                        rcBill.setSupplyOrderNo(bill.getSupplyOrderNo());
                        rcBill.setSupplyOrderDate(bill.getSupplyOrderDate());
                        rcBill.setSupplyTo(bill.getSupplyTo());
                        rcBill.setStatus("FORWARDED_TO_RECORD_CLERK");
                        rcBill.setForwardedAt(LocalDateTime.now());
                        
                        assistantBillRepository.save(rcBill);
                        count++;
                    } else if ("REJECT".equalsIgnoreCase(action)) {
                        bill.setStatus("REJECTED");
                        
                        RejectedBill rejected = new RejectedBill();
                        rejected.setBillRegisterNo(bill.getBillRegisterNo());
                        rejected.setRejectStockOfficer(bill.getTargetOfficer());
                        rejected.setStockBookName(stockBookName);
                        rejected.setPageNo(pageNo);
                        rejected.setReceivedDate(bill.getReceivedDate());
                        rejected.setCompanyNameAndAddress(bill.getCompanyNameAndAddress());
                        rejected.setInvoiceNo(bill.getInvoiceNo());
                        rejected.setInvoiceDate(bill.getInvoiceDate());
                        rejected.setAmount(bill.getAmount());
                        rejected.setAttachedInvoiceName(bill.getAttachedInvoiceName());
                        rejected.setAttachedInvoiceType(bill.getAttachedInvoiceType());
                        rejected.setAttachedInvoiceData(bill.getAttachedInvoiceData());
                        rejected.setAttachedSupplyOrderName(bill.getAttachedSupplyOrderName());
                        rejected.setAttachedSupplyOrderType(bill.getAttachedSupplyOrderType());
                        rejected.setAttachedSupplyOrderData(bill.getAttachedSupplyOrderData());
                        rejected.setSupplyOrderNo(bill.getSupplyOrderNo());
                        rejected.setSupplyOrderDate(bill.getSupplyOrderDate());
                        rejected.setSupplyTo(bill.getSupplyTo());
                        rejected.setRejectedAt(LocalDateTime.now());
                        
                        rejectedBillRepository.save(rejected);
                        count++;
                    }
                    repository.save(bill);
                }
            }
            String msg = count + " Bill(s) Forwarded Successfully to Record Clerk.";
            if ("REJECT".equalsIgnoreCase(action)) {
                msg = count + " Bill(s) Rejected Successfully.";
            } else if ("DISTRIBUTE".equalsIgnoreCase(action)) {
                msg = count + " Bill(s) Distributed Successfully.";
            }
            return ResponseEntity.ok(Map.of("success", true, "message", msg));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("error", e.getMessage()));
        }
    }
}
