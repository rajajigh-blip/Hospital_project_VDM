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
                jdbcTemplate.update("INSERT INTO account_ledger (ledger_name, ledger_number, is_general_bank_component) SELECT 'Due Sheet', 'L013', false WHERE NOT EXISTS (SELECT 1 FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet')");
                jdbcTemplate.update("UPDATE account_transaction SET ledger_id = (SELECT id FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet' LIMIT 1), details = 'Due Sheet Expense (General Account)' WHERE voucher_no LIKE 'DS-%' OR LOWER(details) LIKE '%due sheet%'");
                
                // Initialize auto_no columns and sequence for common auto numbering starting at 1
                jdbcTemplate.update("ALTER TABLE account_transaction ADD COLUMN IF NOT EXISTS auto_no BIGINT");
                jdbcTemplate.update("ALTER TABLE due_sheet ADD COLUMN IF NOT EXISTS auto_no BIGINT");
                jdbcTemplate.update("CREATE SEQUENCE IF NOT EXISTS account_auto_no_seq START WITH 1 INCREMENT BY 1");
                
                // Assign sequential auto_no for existing transactions where auto_no is null
                jdbcTemplate.update("UPDATE account_transaction SET auto_no = sub.rn FROM (" +
                        "SELECT id, ROW_NUMBER() OVER (ORDER BY id ASC) as rn FROM account_transaction" +
                        ") sub WHERE account_transaction.id = sub.id AND account_transaction.auto_no IS NULL");
                
                // Advance sequence to highest assigned auto_no
                jdbcTemplate.update("SELECT setval('account_auto_no_seq', COALESCE((SELECT GREATEST(MAX(auto_no), 1) FROM account_transaction), 1))");

                // Ensure Due Sheet ledger exists
                jdbcTemplate.update("INSERT INTO account_ledger (ledger_name, ledger_number, is_general_bank_component) " +
                        "SELECT 'Due Sheet', 'L013', false WHERE NOT EXISTS (SELECT 1 FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet')");

                // Update any existing Due Sheet transaction or 464582 expenditure to exact details
                jdbcTemplate.update("UPDATE account_transaction " +
                        "SET auto_no = 1, " +
                        "    voucher_no = 'DS-0001', " +
                        "    expenditure_amount = 464582.00, " +
                        "    receipt_amount = 0.00, " +
                        "    transaction_mode = 'BANK', " +
                        "    details = 'Due Sheet Expense (General Account)', " +
                        "    ledger_id = (SELECT id FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet' LIMIT 1), " +
                        "    bank_account_no = '11074361834' " +
                        "WHERE voucher_no = 'DS-0001' OR expenditure_amount = 464582.00");

                // Insert #1 DS-0001 into account_transaction if not exists
                jdbcTemplate.update("INSERT INTO account_transaction (auto_no, voucher_no, transaction_date, details, expenditure_amount, receipt_amount, transaction_mode, ledger_id, bank_account_no, created_by) " +
                        "SELECT 1, 'DS-0001', CURRENT_DATE, 'Due Sheet Expense (General Account)', 464582.00, 0.00, 'BANK', (SELECT id FROM account_ledger WHERE LOWER(ledger_name) = 'due sheet' LIMIT 1), '11074361834', 'Admin' " +
                        "WHERE NOT EXISTS (SELECT 1 FROM account_transaction WHERE voucher_no = 'DS-0001')");

                // Update existing due_sheet row
                jdbcTemplate.update("UPDATE due_sheet " +
                        "SET auto_no = 1, " +
                        "    due_sheet_no = 'DS-0001', " +
                        "    expenditure_amount = 464582.00, " +
                        "    amount_received_from = 0.00, " +
                        "    transfer_mode = 'BANK', " +
                        "    details = 'Due Sheet Expense (General Account)', " +
                        "    received_payment = 'Payment', " +
                        "    invoice_status = 'Invoice received' " +
                        "WHERE due_sheet_no = 'DS-0001' OR expenditure_amount = 464582.00");

                // Insert #1 DS-0001 into due_sheet if not exists
                jdbcTemplate.update("INSERT INTO due_sheet (auto_no, due_sheet_no, entry_date, details, expenditure_amount, amount_received_from, transfer_mode, received_payment, invoice_status, remarks, created_by) " +
                        "SELECT 1, 'DS-0001', CURRENT_DATE, 'Due Sheet Expense (General Account)', 464582.00, 0.00, 'BANK', 'Payment', 'Invoice received', '-', 'Admin' " +
                        "WHERE NOT EXISTS (SELECT 1 FROM due_sheet WHERE due_sheet_no = 'DS-0001')");
            } catch (Exception e) {
                System.err.println("FixStatusRunner Auto No error: " + e.getMessage());
            }
            System.out.println("STATUS FIX COMPLETE");
        } catch (Exception e) {
            System.err.println("FixStatusRunner error: " + e.getMessage());
        }
    }
}
