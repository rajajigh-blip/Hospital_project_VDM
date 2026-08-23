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
    public ResponseEntity<?> bulkPermanentDelete(@RequestBody List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "No bill IDs provided"));
        }
        try {
            for (Long id : ids) {
                deletedBillRepository.deleteById(id);
            }
            return ResponseEntity.ok(Map.of("success", true, "message", "Successfully purged " + ids.size() + " bill(s) permanently."));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("success", false, "message", "Failed to purge bills: " + e.getMessage()));
        }
    }
}
