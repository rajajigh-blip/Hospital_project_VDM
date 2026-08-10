package com.example.demo.controller;

import com.example.demo.entity.StockItem;
import com.example.demo.entity.StockTransaction;
import com.example.demo.repository.StockItemRepository;
import com.example.demo.repository.StockTransactionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/stock-transactions")
public class StockTransactionController {

    @Autowired
    private StockTransactionRepository stockTransactionRepository;

    @Autowired
    private StockItemRepository stockItemRepository;

    @PostMapping("/purchase")
    public ResponseEntity<?> receiveStock(@RequestBody StockTransaction transaction) {
        if (transaction.getStockItem() == null || transaction.getStockItem().getId() == null) {
            return ResponseEntity.badRequest().body("Item is required.");
        }
        Optional<StockItem> itemOpt = stockItemRepository.findById(transaction.getStockItem().getId());
        if (!itemOpt.isPresent()) {
            return ResponseEntity.badRequest().body("Item not found.");
        }
        
        transaction.setTransactionType("RECEIVED");
        return ResponseEntity.ok(stockTransactionRepository.save(transaction));
    }

    @PostMapping("/issue")
    public ResponseEntity<?> issueStock(@RequestBody StockTransaction transaction) {
        if (transaction.getStockItem() == null || transaction.getStockItem().getId() == null) {
            return ResponseEntity.badRequest().body("Item is required.");
        }
        Optional<StockItem> itemOpt = stockItemRepository.findById(transaction.getStockItem().getId());
        if (!itemOpt.isPresent()) {
            return ResponseEntity.badRequest().body("Item not found.");
        }
        
        transaction.setTransactionType("ISSUED");
        return ResponseEntity.ok(stockTransactionRepository.save(transaction));
    }

    @GetMapping("/ledger/{itemId}")
    public ResponseEntity<?> getLedger(@PathVariable Long itemId) {
        Optional<StockItem> itemOpt = stockItemRepository.findById(itemId);
        if (!itemOpt.isPresent()) {
            return ResponseEntity.notFound().build();
        }
        
        List<StockTransaction> transactions = stockTransactionRepository.findByStockItemIdOrderByTransactionDateAscIdAsc(itemId);
        
        List<Map<String, Object>> ledger = new ArrayList<>();
        int currentBalance = 0;
        
        for (StockTransaction t : transactions) {
            Map<String, Object> entry = new HashMap<>();
            entry.put("id", t.getId());
            entry.put("date", t.getTransactionDate());
            entry.put("transactionType", t.getTransactionType());
            
            if ("RECEIVED".equals(t.getTransactionType())) {
                entry.put("supplierOrDept", t.getSupplier());
                entry.put("invoiceNo", t.getInvoiceNo());
                entry.put("invoiceDate", t.getInvoiceDate() != null ? t.getInvoiceDate() : "-");
                entry.put("receivedQty", t.getQuantity());
                entry.put("issuedQty", 0);
                entry.put("remarks", t.getBillUploadUrl() != null && !t.getBillUploadUrl().isEmpty() ? "Bill uploaded" : t.getRemarks());
                entry.put("receiverSignature", null);
                
                currentBalance += t.getQuantity();
            } else {
                entry.put("supplierOrDept", t.getDepartmentOrWard());
                entry.put("invoiceNo", "-");
                entry.put("invoiceDate", "-");
                entry.put("receivedQty", 0);
                entry.put("issuedQty", t.getQuantity());
                
                String remarksStr = t.getRemarks() != null ? t.getRemarks() : "";
                if (t.getLetterAttachmentUrl() != null && !t.getLetterAttachmentUrl().isEmpty()) {
                    remarksStr = "Letter attached " + remarksStr;
                }
                entry.put("remarks", remarksStr);
                entry.put("receiverSignature", t.getSignatureUrl());
                
                currentBalance -= t.getQuantity();
            }
            
            entry.put("balance", currentBalance);
            ledger.add(entry);
        }
        
        Map<String, Object> response = new HashMap<>();
        response.put("item", itemOpt.get());
        response.put("ledger", ledger);
        response.put("closingBalance", currentBalance);
        
        return ResponseEntity.ok(response);
    }
    @GetMapping("/reports/consolidated")
    public ResponseEntity<?> getConsolidatedReport() {
        List<StockItem> items = stockItemRepository.findAll();
        List<Map<String, Object>> report = new ArrayList<>();
        
        for (StockItem item : items) {
            List<StockTransaction> transactions = stockTransactionRepository.findByStockItemIdOrderByTransactionDateAscIdAsc(item.getId());
            int received = 0;
            int issued = 0;
            for (StockTransaction t : transactions) {
                if ("RECEIVED".equals(t.getTransactionType()) && t.getQuantity() != null) {
                    received += t.getQuantity();
                } else if ("ISSUED".equals(t.getTransactionType()) && t.getQuantity() != null) {
                    issued += t.getQuantity();
                }
            }
            Map<String, Object> entry = new HashMap<>();
            entry.put("id", item.getId());
            entry.put("itemName", item.getItemName());
            entry.put("category", item.getCategory());
            entry.put("unit", item.getUnit());
            entry.put("stockBoxNo", item.getStockBoxNo());
            entry.put("registerPageNo", item.getRegisterPageNo());
            entry.put("minimumStock", item.getMinimumStock());
            entry.put("receivedQty", received);
            entry.put("issuedQty", issued);
            entry.put("balance", received - issued);
            
            report.add(entry);
        }
        
        return ResponseEntity.ok(report);
    }
}
