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

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody java.util.Map<String, String> request) {
        String email = request.get("email");
        String password = request.get("password");
        if (("billsectionofficer".equalsIgnoreCase(email) || "billsectionofficer@gmail.com".equalsIgnoreCase(email) || "bso".equalsIgnoreCase(email) || "ranaprathap1312@gmail.com".equalsIgnoreCase(email)) && "123456".equals(password)) {
            return ResponseEntity.ok(java.util.Map.of("success", true, "token", "bso_token", "name", "Bill Section Officer (BSO)", "role", "BILL_SECTION_OFFICER"));
        }
        return ResponseEntity.badRequest().body(java.util.Map.of("success", false, "message", "Invalid ID or Password!"));
    }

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
