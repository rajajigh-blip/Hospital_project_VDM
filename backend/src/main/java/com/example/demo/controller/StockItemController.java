package com.example.demo.controller;

import com.example.demo.entity.StockItem;
import com.example.demo.repository.StockItemRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stock-items")
public class StockItemController {

    @Autowired
    private StockItemRepository stockItemRepository;

    @GetMapping
    public List<StockItem> getAllItems() {
        return stockItemRepository.findAll();
    }

    @PostMapping
    public StockItem createItem(@RequestBody StockItem item) {
        if (item.getStatus() == null) {
            item.setStatus("Active");
        }
        return stockItemRepository.save(item);
    }

    @PutMapping("/{id}")
    public ResponseEntity<StockItem> updateItem(@PathVariable Long id, @RequestBody StockItem itemDetails) {
        return stockItemRepository.findById(id).map(item -> {
            item.setItemName(itemDetails.getItemName());
            item.setCategory(itemDetails.getCategory());
            item.setUnit(itemDetails.getUnit());
            item.setStockBoxNo(itemDetails.getStockBoxNo());
            item.setRegisterPageNo(itemDetails.getRegisterPageNo());
            item.setMinimumStock(itemDetails.getMinimumStock());
            item.setStatus(itemDetails.getStatus());
            return ResponseEntity.ok(stockItemRepository.save(item));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteItem(@PathVariable Long id) {
        if (stockItemRepository.existsById(id)) {
            stockItemRepository.deleteById(id);
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.notFound().build();
    }
}
