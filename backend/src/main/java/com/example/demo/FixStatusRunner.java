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
        System.out.println("RUNNING STATUS FIX");
        jdbcTemplate.update("UPDATE approved_bills SET pending_paid = 'Paid' WHERE pending_paid IS NULL OR pending_paid != 'Paid'");
        jdbcTemplate.update("UPDATE new_bill_details SET pending_paid = 'Paid' WHERE bill_status = 'APPROVED'");
        System.out.println("STATUS FIX COMPLETE");
    }
}
