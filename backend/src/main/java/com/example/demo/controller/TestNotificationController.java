package com.example.demo.controller;

import com.example.demo.service.DashboardReportScheduler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/test")
public class TestNotificationController {

    @Autowired
    private DashboardReportScheduler dashboardReportScheduler;

    @GetMapping("/trigger-shift-report")
    public ResponseEntity<String> triggerShiftReport() {
        try {
            dashboardReportScheduler.sendShiftReport();
            return ResponseEntity.ok("Shift Report Triggered Successfully! Check WhatsApp for numbers 9442831005 and 7358125430.");
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Error: " + e.getMessage());
        }
    }
}
