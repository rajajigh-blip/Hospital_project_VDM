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
            accountTransactionRepository.deleteById(id);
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
        if (dueSheet.getAutoNo() == null || dueSheet.getAutoNo() <= 0) {
            dueSheet.setAutoNo(accountService.getNextAutoNo());
        } else {
            accountService.advanceSequenceIfGreater(dueSheet.getAutoNo());
        }
        return ResponseEntity.ok(dueSheetRepository.save(dueSheet));
    }

    @PutMapping("/duesheet/{id}")
    public ResponseEntity<DueSheet> updateDueSheet(@PathVariable Long id, @RequestBody DueSheet incoming) {
        return dueSheetRepository.findById(id).map(existing -> {
            if (incoming.getAutoNo() != null && incoming.getAutoNo() > 0) {
                existing.setAutoNo(incoming.getAutoNo());
                accountService.advanceSequenceIfGreater(incoming.getAutoNo());
            }
            if (incoming.getDueSheetNo() != null) existing.setDueSheetNo(incoming.getDueSheetNo());
            if (incoming.getReceivedPayment() != null) existing.setReceivedPayment(incoming.getReceivedPayment());
            if (incoming.getInvoiceStatus() != null) existing.setInvoiceStatus(incoming.getInvoiceStatus());
            if (incoming.getEntryDate() != null) existing.setEntryDate(incoming.getEntryDate());
            if (incoming.getReferenceType() != null) existing.setReferenceType(incoming.getReferenceType());
            if (incoming.getReferenceNumber() != null) existing.setReferenceNumber(incoming.getReferenceNumber());
            if (incoming.getDetails() != null) existing.setDetails(incoming.getDetails());
            if (incoming.getTransferMode() != null) existing.setTransferMode(incoming.getTransferMode());
            if (incoming.getExpenditureAmount() != null) existing.setExpenditureAmount(incoming.getExpenditureAmount());
            if (incoming.getChequeNo() != null) existing.setChequeNo(incoming.getChequeNo());
            if (incoming.getChequeDate() != null) existing.setChequeDate(incoming.getChequeDate());
            if (incoming.getAdjustedDate() != null) existing.setAdjustedDate(incoming.getAdjustedDate());
            if (incoming.getAmountReceivedFrom() != null) existing.setAmountReceivedFrom(incoming.getAmountReceivedFrom());
            if (incoming.getReferenceScheme() != null) existing.setReferenceScheme(incoming.getReferenceScheme());
            if (incoming.getRemarks() != null) existing.setRemarks(incoming.getRemarks());
            if (incoming.getInvoicesJson() != null) existing.setInvoicesJson(incoming.getInvoicesJson());
            if (incoming.getFinalStatus() != null) existing.setFinalStatus(incoming.getFinalStatus());
            if (incoming.getStatus() != null) existing.setStatus(incoming.getStatus());
            if (incoming.getAdjustedAmount() != null) existing.setAdjustedAmount(incoming.getAdjustedAmount());
            if (incoming.getBalance() != null) existing.setBalance(incoming.getBalance());
            return ResponseEntity.ok(dueSheetRepository.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/duesheet/{id}")
    public ResponseEntity<?> deleteDueSheet(@PathVariable Long id) {
        if (dueSheetRepository.existsById(id)) {
            dueSheetRepository.deleteById(id);
            return ResponseEntity.ok().build();
        }
        return ResponseEntity.notFound().build();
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
