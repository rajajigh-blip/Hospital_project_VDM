package com.example.demo.controller.accounts;

import com.example.demo.dto.accounts.AbstractReportDTO;
import com.example.demo.entity.accounts.AccountLedger;
import com.example.demo.entity.accounts.AccountTransaction;
import com.example.demo.entity.accounts.DueSheet;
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
    private DueSheetRepository dueSheetRepository;

    @Autowired
    private AccountTransactionRepository accountTransactionRepository;

    @Autowired
    private ClosingLogRepository closingLogRepository;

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
        if (dueSheet.getBalance() == null) {
            dueSheet.setBalance(dueSheet.getExpenditureAmount().subtract(
                    dueSheet.getAdjustedAmount() != null ? dueSheet.getAdjustedAmount() : java.math.BigDecimal.ZERO
            ));
        }
        return ResponseEntity.ok(dueSheetRepository.save(dueSheet));
    }
    
    @GetMapping("/duesheet")
    public ResponseEntity<List<DueSheet>> getDueSheets(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return ResponseEntity.ok(dueSheetRepository.findByEntryDateBetweenOrderByEntryDateAsc(startDate, endDate));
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
