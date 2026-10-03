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
            try {
                // Ensure Due Sheet ledger exists
                jdbcTemplate.update("INSERT INTO account_ledger (ledger_name, ledger_number, is_general_bank_component) " +
                        "SELECT 'Due Sheet', 'L013', false WHERE NOT EXISTS (SELECT 1 FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet')");
                
                // Ensure schema columns exist on due_sheet table
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS auto_no BIGINT");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS due_sheet_no VARCHAR(100)");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS received_payment VARCHAR(50) DEFAULT 'Payment'");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS invoice_status VARCHAR(100) DEFAULT 'Pending'");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS reference_type VARCHAR(100) DEFAULT 'Cheque'");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS reference_number VARCHAR(100)");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS transfer_mode VARCHAR(50) DEFAULT 'BANK'");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS adjusted_date DATE");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS amount_received_from NUMERIC(15,2) DEFAULT 0.00");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS reference_scheme VARCHAR(100) DEFAULT 'CMCHIS'");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS remarks TEXT");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS final_status VARCHAR(100) DEFAULT 'Partially Adjusted'");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS invoices_json TEXT");

                // Ensure schema columns on account_transaction table
                jdbcTemplate.update("ALTER TABLE account_transaction ADD COLUMN IF NOT EXISTS auto_no BIGINT");
                jdbcTemplate.update("CREATE SEQUENCE IF NOT EXISTS account_auto_no_seq START WITH 1 INCREMENT BY 1");

                // Synchronize Due Sheet ledger on existing transactions if needed
                jdbcTemplate.update("UPDATE account_transaction SET ledger_id = (SELECT id FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet' LIMIT 1) " +
                        "WHERE (voucher_no LIKE 'DS-%' OR LOWER(details) LIKE '%due sheet%') AND (ledger_id IS NULL OR ledger_id NOT IN (SELECT id FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet'))");

                // Ensure auto_no 12 is synced for DS-0001 if auto_no is null
                jdbcTemplate.update("UPDATE account_transaction SET auto_no = 12 WHERE voucher_no = 'DS-0001' AND (auto_no IS NULL OR auto_no <= 0)");
                jdbcTemplate.update("UPDATE due_sheet SET auto_no = 12 WHERE due_sheet_no = 'DS-0001' AND (auto_no IS NULL OR auto_no <= 0)");

                // Advance sequence to highest assigned auto_no
                // NOTE: setval() returns a value, so use queryForObject (not update) to avoid "result was returned when none was expected"
                jdbcTemplate.queryForObject("SELECT setval('account_auto_no_seq', GREATEST(COALESCE((SELECT MAX(auto_no) FROM account_transaction), 1), COALESCE((SELECT MAX(auto_no) FROM due_sheet), 1), 12))", Long.class);
            } catch (Exception e) {
                System.err.println("FixStatusRunner schema error: " + e.getMessage());
            }
            System.out.println("STATUS FIX COMPLETE");
        } catch (Exception e) {
            System.err.println("FixStatusRunner error: " + e.getMessage());
        }
    }
}
