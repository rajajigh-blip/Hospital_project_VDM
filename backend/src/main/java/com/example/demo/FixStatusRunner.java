package com.example.demo;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

@Component
public class FixStatusRunner implements CommandLineRunner {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) throws Exception {
        try {
            System.out.println("RUNNING STATUS FIX");
            try { jdbcTemplate.update("UPDATE approved_bills SET pending_paid = 'Paid' WHERE pending_paid IS NULL OR pending_paid != 'Paid'"); } catch (Exception e) {}
            try { jdbcTemplate.update("UPDATE new_bill_details SET pending_paid = 'Paid' WHERE bill_status = 'APPROVED'"); } catch (Exception e) {}
            System.out.println("STATUS FIX COMPLETE");
        } catch (Exception e) {
            System.err.println("FixStatusRunner error: " + e.getMessage());
        }
    }
}
