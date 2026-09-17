package com.example.demo.controller.accounts;

import com.example.demo.dto.accounts.AbstractReportDTO;
import com.example.demo.entity.accounts.AccountLedger;
import com.example.demo.entity.accounts.AccountTransaction;
import com.example.demo.entity.accounts.DueSheet;
import com.example.demo.repository.accounts.AccountLedgerRepository;
import com.example.demo.repository.accounts.AccountTransactionRepository;
import com.example.demo.repository.accounts.ClosingLogRepository;
import com.example.demo.repository.accounts.DueSheetRepository;
import com.example.demo.service.accounts.AccountService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/accounts")
public class AccountController {

    @Autowired
    private AccountService accountService;
    
    @Autowired
    private AccountLedgerRepository accountLedgerRepository;

    @Autowired
    private DueSheetRepository dueSheetRepository;

    @Autowired
    private AccountTransactionRepository accountTransactionRepository;

    @Autowired
    private ClosingLogRepository closingLogRepository;

    @GetMapping("/init-due-sheet-ledger")
    @PostMapping("/init-due-sheet-ledger")
    public ResponseEntity<?> initDueSheetLedger() {
        AccountLedger dueLedger = accountLedgerRepository.findByLedgerName("Due Sheet").orElse(null);
        if (dueLedger == null) {
            dueLedger = new AccountLedger("Due Sheet", "L013", false);
            dueLedger = accountLedgerRepository.save(dueLedger);
        }
        final AccountLedger targetLedger = dueLedger;
        List<AccountTransaction> allTx = accountTransactionRepository.findAll();
        int updatedCount = 0;
        for (AccountTransaction tx : allTx) {
            boolean isDue = (tx.getVoucherNo() != null && tx.getVoucherNo().toUpperCase().startsWith("DS-")) ||
                            (tx.getDetails() != null && tx.getDetails().toLowerCase().contains("due sheet"));
            if (isDue) {
                tx.setLedger(targetLedger);
                tx.setDetails("Due Sheet Expense (General Account)");
                accountTransactionRepository.save(tx);
                updatedCount++;
            }
        }
        return ResponseEntity.ok(Map.of(
            "status", "SUCCESS",
            "ledger", dueLedger,
            "updatedTransactions", updatedCount
        ));
    }

    @GetMapping("/init-cash-deposit-ledger")
    @PostMapping("/init-cash-deposit-ledger")
    public ResponseEntity<?> initCashDepositLedger() {
        AccountLedger depositLedger = accountLedgerRepository.findByLedgerName("Cash Deposit (To Bank)").orElse(null);
        if (depositLedger == null) {
            depositLedger = new AccountLedger("Cash Deposit (To Bank)", "L014", false);
            depositLedger = accountLedgerRepository.save(depositLedger);
        }
        final AccountLedger targetLedger = depositLedger;
        List<AccountTransaction> allTx = accountTransactionRepository.findAll();
        int updatedCount = 0;
        for (AccountTransaction tx : allTx) {
            if (accountService.isCashDepositTx(tx)) {
                tx.setLedger(targetLedger);
                accountTransactionRepository.save(tx);
                updatedCount++;
            }
        }
        return ResponseEntity.ok(Map.of(
            "status", "SUCCESS",
            "ledger", depositLedger,
            "updatedTransactions", updatedCount
        ));
    }

    @GetMapping("/next-auto-no")
    public ResponseEntity<Map<String, Long>> getNextAutoNo() {
        return ResponseEntity.ok(Map.of("nextAutoNo", accountService.getNextAutoNo()));
    }

    @GetMapping("/ledgers")
    public ResponseEntity<List<AccountLedger>> getLedgers() {
        return ResponseEntity.ok(accountService.getAllLedgers());
    }

    @PostMapping("/transactions")
    public ResponseEntity<?> addTransaction(@RequestBody AccountTransaction transaction) {
        try {
            AccountTransaction saved = accountService.addTransaction(transaction);
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/transactions/{id}")
    public ResponseEntity<?> updateTransaction(@PathVariable Long id, @RequestBody AccountTransaction transaction) {
        try {
            AccountTransaction saved = accountService.updateTransaction(id, transaction);
            return ResponseEntity.ok(saved);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/transactions/{id}")
    public ResponseEntity<?> deleteTransaction(@PathVariable Long id) {
        if (accountTransactionRepository.existsById(id)) {
            AccountTransaction tx = accountTransactionRepository.findById(id).orElse(null);
            String vNo = tx != null ? tx.getVoucherNo() : null;
            accountTransactionRepository.deleteById(id);
            accountTransactionRepository.flush();
            if (vNo != null && vNo.toUpperCase().startsWith("DS-")) {
                dueSheetRepository.findByDueSheetNoIgnoreCase(vNo).forEach(ds -> {
                    dueSheetRepository.delete(ds);
                    dueSheetRepository.flush();
                });
            }
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/transactions")
    public ResponseEntity<List<AccountTransaction>> getTransactions(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) Long ledgerId) {
        if (ledgerId != null) {
            return ResponseEntity.ok(accountService.getTransactionsByDateRangeAndLedger(startDate, endDate, ledgerId));
        }
        return ResponseEntity.ok(accountService.getTransactionsByDateRange(startDate, endDate));
    }

    @GetMapping("/abstract")
    public ResponseEntity<AbstractReportDTO> getAbstractReport(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return ResponseEntity.ok(accountService.getAbstractReport(startDate, endDate));
    }
    
    @PostMapping("/duesheet")
    public ResponseEntity<DueSheet> addDueSheet(@RequestBody DueSheet dueSheet) {
        if (dueSheet.getExpenditureAmount() == null) {
            dueSheet.setExpenditureAmount(java.math.BigDecimal.ZERO);
        }
        if (dueSheet.getAdjustedAmount() == null) {
            dueSheet.setAdjustedAmount(java.math.BigDecimal.ZERO);
        }
        if (dueSheet.getBalance() == null) {
            dueSheet.setBalance(dueSheet.getExpenditureAmount().subtract(dueSheet.getAdjustedAmount()));
        }
        // ALWAYS strictly system-generate sequential Auto Number across all 13 ledgers — user input is completely ignored
        dueSheet.setAutoNo(accountService.getNextAutoNo());
        accountService.advanceSequenceIfGreater(dueSheet.getAutoNo());
        return ResponseEntity.ok(dueSheetRepository.save(dueSheet));
    }

    @PutMapping("/duesheet/{id}")
    public ResponseEntity<?> updateDueSheet(@PathVariable Long id, @RequestBody DueSheet incoming) {
        try {
            DueSheet updated = accountService.updateDueSheet(id, incoming);
            return ResponseEntity.ok(updated);
        } catch (Exception e) {
            return ResponseEntity.status(500).body(java.util.Map.of("error", e.getMessage(), "success", false));
        }
    }

    @DeleteMapping("/duesheet/{id}")
    public ResponseEntity<?> deleteDueSheet(@PathVariable Long id) {
        try {
            boolean deleted = accountService.deleteDueSheetRecord(id);
            if (deleted) {
                return ResponseEntity.ok(java.util.Map.of("success", true, "message", "Deleted successfully"));
            }
            return ResponseEntity.notFound().build();
        } catch (Exception e) {
            return ResponseEntity.status(500).body(java.util.Map.of("error", e.getMessage(), "success", false));
        }
    }

    @DeleteMapping("/duesheet/petty-cash-temporary-advance")
    public ResponseEntity<Map<String, Object>> deletePettyCashTemporaryAdvanceRecords() {
        long count = dueSheetRepository.count();
        dueSheetRepository.deleteAll();
        Map<String, Object> res = new HashMap<>();
        res.put("status", "SUCCESS");
        res.put("deleted_records_count", count);
        res.put("table", "due_sheet");
        res.put("message", "All Petty Cash Temporary Advance records deleted from due_sheet table.");
        return ResponseEntity.ok(res);
    }
    
    @GetMapping("/duesheet")
    public ResponseEntity<List<DueSheet>> getDueSheets(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        if (startDate != null && endDate != null) {
            return ResponseEntity.ok(dueSheetRepository.findByEntryDateBetweenOrderByEntryDateAsc(startDate, endDate));
        }
        return ResponseEntity.ok(dueSheetRepository.findAll());
    }

    /**
     * SUPER_ADMIN ONLY — One-time safe purge of Accounts Dashboard / Cash Book data.
     * Deletes: account_transaction, closing_log, due_sheet rows ONLY.
     * UNTOUCHED: account_ledger (masters), accounts_access, and ALL other modules.
     */
    @DeleteMapping("/admin/purge-all-transactions")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<Map<String, Object>> purgeAllAccountsData() {
        long txnCount = accountTransactionRepository.count();
        long closingCount = closingLogRepository.count();
        long dueSheetCount = dueSheetRepository.count();

        accountTransactionRepository.deleteAll();
        closingLogRepository.deleteAll();
        dueSheetRepository.deleteAll();

        Map<String, Object> result = new HashMap<>();
        result.put("status", "SUCCESS");
        result.put("message", "Accounts Dashboard data purged safely. account_ledger and all other modules untouched.");
        result.put("deleted_account_transactions", txnCount);
        result.put("deleted_closing_logs", closingCount);
        result.put("deleted_due_sheets", dueSheetCount);
        return ResponseEntity.ok(result);
    }
}
