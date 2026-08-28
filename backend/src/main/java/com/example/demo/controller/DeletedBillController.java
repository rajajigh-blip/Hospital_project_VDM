package com.example.demo.controller;

import com.example.demo.entity.DeletedBill;
import com.example.demo.entity.NewBillDetail;
import com.example.demo.repository.DeletedBillRepository;
import com.example.demo.service.NewBillDetailService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/deleted-bills")
public class DeletedBillController {

    @Autowired
    private DeletedBillRepository deletedBillRepository;

    @Autowired
    private NewBillDetailService newBillDetailService;

    @GetMapping
    public ResponseEntity<List<DeletedBill>> getAllDeletedBills() {
        return ResponseEntity.ok(deletedBillRepository.findAllByOrderByDeletedAtDesc());
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getDeletedBillsStats() {
        long count = deletedBillRepository.count();
        Double totalAmount = deletedBillRepository.sumTotalAmount();
        if (totalAmount == null) totalAmount = 0.0;
        return ResponseEntity.ok(Map.of(
                "count", count,
                "totalAmount", totalAmount
        ));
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
            if (deletedBillRepository.existsById(id)) {
                deletedBillRepository.deleteById(id);
                return ResponseEntity.ok(Map.of("success", true, "message", "Deleted bill permanently purged from archive."));
            }
            return ResponseEntity.status(404).body(Map.of("success", false, "message", "Record not found"));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to permanently delete bill: " + e.getMessage()));
        }
    }

    @PostMapping("/bulk-permanent-delete")
    @DeleteMapping("/bulk-delete")
    @PostMapping("/bulk-delete")
    public ResponseEntity<?> bulkPermanentDelete(@RequestBody List<Object> ids) {
        if (ids == null || ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs provided"));
        }
        int count = 0;
        try {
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
            return ResponseEntity.ok(Map.of("success", true, "message", "Successfully purged " + count + " bill(s) permanently."));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to purge bills: " + e.getMessage()));
        }
    }

    @PostMapping("/purge-all")
    @DeleteMapping("/all")
    @DeleteMapping("/clear-all")
    @PostMapping("/clear-all")
    public ResponseEntity<?> purgeAllDeletedBills() {
        try {
            long count = deletedBillRepository.count();
            deletedBillRepository.deleteAll();
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Successfully purged all " + count + " deleted bill(s) permanently from archive.",
                    "count", count
            ));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to purge all deleted bills: " + e.getMessage()));
        }
    }
}
