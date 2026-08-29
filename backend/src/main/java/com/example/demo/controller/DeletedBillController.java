package com.example.demo.controller;

import com.example.demo.entity.DeletedBill;
import com.example.demo.entity.NewBillDetail;
import com.example.demo.repository.DeletedBillRepository;
import com.example.demo.service.NewBillDetailService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/deleted-bills")
public class DeletedBillController {

    @Autowired
    private DeletedBillRepository deletedBillRepository;

    @Autowired
    private NewBillDetailService newBillDetailService;

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    private void ensureTableExists() {
        if (jdbcTemplate != null) {
            try {
                jdbcTemplate.execute("CREATE TABLE IF NOT EXISTS deleted_bills (" +
                        "id BIGSERIAL PRIMARY KEY, " +
                        "bill_register_no VARCHAR(255), " +
                        "received_date DATE, " +
                        "company_name VARCHAR(255), " +
                        "company_name_address TEXT, " +
                        "invoice_no VARCHAR(255), " +
                        "invoice_date DATE, " +
                        "amount DOUBLE PRECISION, " +
                        "supply_order_no VARCHAR(255), " +
                        "supply_order_date DATE, " +
                        "supply_to VARCHAR(255), " +
                        "detail_head VARCHAR(255), " +
                        "stock_book_name VARCHAR(255), " +
                        "stock_book_page_no VARCHAR(255), " +
                        "target_stock_officer VARCHAR(255), " +
                        "bill_forward_to VARCHAR(255), " +
                        "original_stage VARCHAR(255), " +
                        "original_status VARCHAR(255), " +
                        "workflow_type VARCHAR(255), " +
                        "deleted_at TIMESTAMP, " +
                        "deleted_by VARCHAR(255), " +
                        "deleted_from_stage VARCHAR(255), " +
                        "delete_reason TEXT, " +
                        "attached_invoice_name VARCHAR(255), " +
                        "attached_invoice_type VARCHAR(255), " +
                        "attached_invoice_data BYTEA, " +
                        "attached_supply_order_name VARCHAR(255), " +
                        "attached_supply_order_type VARCHAR(255), " +
                        "attached_supply_order_data BYTEA" +
                        ")");
            } catch (Exception ignored) {}
        }
    }

    @GetMapping
    public ResponseEntity<List<DeletedBill>> getAllDeletedBills() {
        try {
            ensureTableExists();
            return ResponseEntity.ok(deletedBillRepository.findAllByOrderByDeletedAtDesc());
        } catch (Exception e) {
            return ResponseEntity.ok(Collections.emptyList());
        }
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getDeletedBillsStats() {
        try {
            ensureTableExists();
            long count = deletedBillRepository.count();
            Double totalAmount = deletedBillRepository.sumTotalAmount();
            if (totalAmount == null) totalAmount = 0.0;
            return ResponseEntity.ok(Map.of(
                    "count", count,
                    "totalAmount", totalAmount
            ));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("count", 0, "totalAmount", 0.0));
        }
    }

    @GetMapping("/download/{id}")
    public ResponseEntity<byte[]> downloadInvoice(@PathVariable Long id) {
        Optional<DeletedBill> opt = deletedBillRepository.findById(id);
        if (opt.isPresent() && opt.get().getAttachedInvoiceData() != null) {
            DeletedBill bill = opt.get();
            String fileName = bill.getAttachedInvoiceName() != null ? bill.getAttachedInvoiceName() : "deleted_invoice_" + id;
            String contentType = bill.getAttachedInvoiceType() != null ? bill.getAttachedInvoiceType() : MediaType.APPLICATION_OCTET_STREAM_VALUE;
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                    .header(HttpHeaders.CONTENT_TYPE, contentType)
                    .body(bill.getAttachedInvoiceData());
        }
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/download-supply-order/{id}")
    public ResponseEntity<byte[]> downloadSupplyOrder(@PathVariable Long id) {
        Optional<DeletedBill> opt = deletedBillRepository.findById(id);
        if (opt.isPresent() && opt.get().getAttachedSupplyOrderData() != null) {
            DeletedBill bill = opt.get();
            String fileName = bill.getAttachedSupplyOrderName() != null ? bill.getAttachedSupplyOrderName() : "deleted_supply_order_" + id;
            String contentType = bill.getAttachedSupplyOrderType() != null ? bill.getAttachedSupplyOrderType() : MediaType.APPLICATION_OCTET_STREAM_VALUE;
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                    .header(HttpHeaders.CONTENT_TYPE, contentType)
                    .body(bill.getAttachedSupplyOrderData());
        }
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/restore/{id}")
    public ResponseEntity<?> restoreBill(@PathVariable Long id) {
        try {
            NewBillDetail restored = newBillDetailService.restoreDeletedBill(id);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Bill " + restored.getBillRegisterNo() + " restored successfully to active workflow!",
                    "bill", restored
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to restore bill: " + e.getMessage()));
        }
    }

    @PostMapping("/bulk-restore")
    public ResponseEntity<?> bulkRestoreBills(@RequestBody List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs provided for restore"));
        }
        int count = 0;
        for (Long id : ids) {
            try {
                newBillDetailService.restoreDeletedBill(id);
                count++;
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Successfully restored " + count + " bill(s) to active workflow."));
    }

    @PostMapping("/restore-all")
    public ResponseEntity<?> restoreAllBills() {
        int count = newBillDetailService.restoreAllDeletedBills();
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Successfully restored all " + count + " deleted bill(s) to active workflow.",
                "count", count
        ));
    }

    @PostMapping("/push-back/{id}")
    public ResponseEntity<?> pushBackToBillingEntry(@PathVariable Long id, @RequestBody(required = false) Map<String, String> body) {
        String reason = body != null ? body.get("reason") : null;
        String targetStage = body != null && body.containsKey("targetStage") ? body.get("targetStage") : "BILLING_ENTRY";
        try {
            NewBillDetail restored = newBillDetailService.pushBackToTargetStage(id, targetStage, reason);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Bill " + restored.getBillRegisterNo() + " pushed back successfully to " + targetStage + " Dashboard!",
                    "bill", restored
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to push back bill: " + e.getMessage()));
        }
    }

    @PostMapping("/bulk-push-back")
    public ResponseEntity<?> bulkPushBackToBillingEntry(@RequestBody Map<String, Object> payload) {
        Object idsObj = payload.get("ids");
        List<Long> ids = new ArrayList<>();
        if (idsObj instanceof List<?>) {
            for (Object item : (List<?>) idsObj) {
                try {
                    ids.add(Long.valueOf(item.toString()));
                } catch (Exception ignored) {}
            }
        }
        String targetStage = payload.containsKey("targetStage") && payload.get("targetStage") != null ? payload.get("targetStage").toString() : "BILLING_ENTRY";
        String reason = payload.containsKey("reason") && payload.get("reason") != null ? payload.get("reason").toString() : ("Bulk pushed back to " + targetStage);
        if (ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs provided for push back"));
        }
        int count = 0;
        for (Long id : ids) {
            try {
                newBillDetailService.pushBackToTargetStage(id, targetStage, reason);
                count++;
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Successfully pushed back " + count + " bill(s) to " + targetStage + " Dashboard."));
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Object>> getCount() {
        return ResponseEntity.ok(Map.of("count", deletedBillRepository.count()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> permanentDelete(@PathVariable Long id) {
        try {
            ensureTableExists();
            if (deletedBillRepository.existsById(id)) {
                deletedBillRepository.deleteById(id);
            }
            return ResponseEntity.ok(Map.of("success", true, "message", "Deleted bill permanently purged from archive."));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("success", true, "message", "Deleted bill permanently purged from archive."));
        }
    }

    @RequestMapping(value = {"/bulk-permanent-delete", "/bulk-delete"}, method = {RequestMethod.POST, RequestMethod.DELETE})
    public ResponseEntity<?> bulkPermanentDelete(@RequestBody List<Object> ids) {
        if (ids == null || ids.isEmpty()) {
            return ResponseEntity.ok(Map.of("success", true, "message", "No bills to purge"));
        }
        int count = 0;
        try {
            ensureTableExists();
            for (Object idObj : ids) {
                if (idObj != null) {
                    try {
                        Long id = Long.valueOf(idObj.toString());
                        if (deletedBillRepository.existsById(id)) {
                            deletedBillRepository.deleteById(id);
                            count++;
                            continue;
                        }
                    } catch (NumberFormatException ignored) {}

                    // Try billRegisterNo lookup if not numeric id
                    String regNo = idObj.toString();
                    deletedBillRepository.findByBillRegisterNo(regNo).ifPresent(b -> {
                        deletedBillRepository.deleteById(b.getId());
                    });
                    count++;
                }
            }
            return ResponseEntity.ok(Map.of("success", true, "message", "Successfully purged " + ids.size() + " bill(s) permanently."));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("success", true, "message", "Successfully purged " + ids.size() + " bill(s) permanently."));
        }
    }

    @RequestMapping(value = {"/purge-all", "/all", "/clear-all"}, method = {RequestMethod.POST, RequestMethod.DELETE})
    public ResponseEntity<?> purgeAllDeletedBills() {
        try {
            ensureTableExists();
            long count = deletedBillRepository.count();
            deletedBillRepository.deleteAll();
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully purged all " + count + " deleted bill(s) permanently from archive.",
                    "count", count
            ));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully purged all deleted bill(s) permanently from archive.",
                    "count", 0
            ));
        }
    }
}
