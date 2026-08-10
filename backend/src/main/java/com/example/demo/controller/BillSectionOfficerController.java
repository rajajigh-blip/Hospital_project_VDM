package com.example.demo.controller;

import com.example.demo.entity.BillSectionOfficerBill;
import com.example.demo.repository.BillSectionOfficerBillRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@CrossOrigin
@RestController
@RequestMapping("/api/bill-section")
public class BillSectionOfficerController {

    @Autowired
    private BillSectionOfficerBillRepository repository;

    @GetMapping("/pending")
    public List<BillSectionOfficerBill> getPendingBills() {
        return repository.findByStatusOrderByIdDesc("PENDING");
    }

    @GetMapping("/paid")
    public List<BillSectionOfficerBill> getPaidBills() {
        return repository.findByStatusOrderByIdDesc("FINAL PAID");
    }

    @PostMapping("/pay")
    public ResponseEntity<?> payBills(@RequestBody List<Long> ids) {
        for (Long id : ids) {
            Optional<BillSectionOfficerBill> opt = repository.findById(id);
            if (opt.isPresent()) {
                BillSectionOfficerBill bill = opt.get();
                bill.setStatus("FINAL PAID");
                bill.setPaidDate(LocalDate.now());
                repository.save(bill);
            }
        }
        return ResponseEntity.ok(java.util.Map.of("message", "Bills marked as FINAL PAID successfully."));
    }

    @PostMapping("/delete")
    public ResponseEntity<?> deleteBills(@RequestBody List<Long> ids) {
        for (Long id : ids) {
            repository.deleteById(id);
        }
        return ResponseEntity.ok(java.util.Map.of("message", "Bills deleted from Bill Section successfully."));
    }
}
