package com.example.demo.service.accounts;

import com.example.demo.dto.accounts.AbstractReportDTO;
import com.example.demo.dto.accounts.LedgerSummaryDTO;
import com.example.demo.entity.accounts.AccountLedger;
import com.example.demo.entity.accounts.AccountTransaction;
import com.example.demo.entity.accounts.ClosingLog;
import com.example.demo.entity.accounts.DueSheet;
import com.example.demo.repository.accounts.AccountLedgerRepository;
import com.example.demo.repository.accounts.AccountTransactionRepository;
import com.example.demo.repository.accounts.ClosingLogRepository;
import com.example.demo.repository.accounts.DueSheetRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Service
public class AccountService {

    @Autowired
    private AccountLedgerRepository accountLedgerRepository;
    
    @Autowired
    private AccountTransactionRepository transactionRepository;
    
    @Autowired
    private DueSheetRepository dueSheetRepository;
    
    @Autowired
    private ClosingLogRepository closingLogRepository;

    @Autowired
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    public synchronized Long getNextAutoNo() {
        try {
            Long nextSeq = jdbcTemplate.queryForObject("SELECT nextval('account_auto_no_seq')", Long.class);
            if (nextSeq != null && nextSeq > 0) {
                return nextSeq;
            }
        } catch (Exception e) {}
        Long maxTx = transactionRepository.findMaxAutoNo();
        Long maxDue = dueSheetRepository.findMaxAutoNo();
        long max = Math.max(maxTx != null ? maxTx : 0, maxDue != null ? maxDue : 0);
        return max + 1;
    }

    public synchronized void advanceSequenceIfGreater(Long usedAutoNo) {
        if (usedAutoNo == null || usedAutoNo <= 0) return;
        try {
            jdbcTemplate.update("SELECT setval('account_auto_no_seq', GREATEST(COALESCE((SELECT last_value FROM account_auto_no_seq), 1), ?))", usedAutoNo);
        } catch (Exception e) {}
    }

    @PostConstruct
    public void initLedgers() {
        if (accountLedgerRepository.count() == 0) {
            accountLedgerRepository.saveAll(List.of(
                    new AccountLedger("UDPR", "L001", true),
                    new AccountLedger("PA GEN", "L002", true),
                    new AccountLedger("Blood Bank", "L003", true),
                    new AccountLedger("Training Fee", "L004", true),
                    new AccountLedger("Hospital Service", "L005", true),
                    new AccountLedger("Sale of X-Ray Films + ECG", "L006", true),
                    new AccountLedger("Other Receipts", "L007", true),
                    new AccountLedger("Subsidiary Cash Book", "L008", true),
                    new AccountLedger("HMF Bank", "L009", false),
                    new AccountLedger("PCPNDT Act Bank", "L010", false),
                    new AccountLedger("DNB", "L011", false),
                    new AccountLedger("PWS", "L012", false),
                    new AccountLedger("Due Sheet", "L013", false)
            ));
        } else {
            if (!accountLedgerRepository.existsByLedgerName("Due Sheet")) {
                accountLedgerRepository.save(new AccountLedger("Due Sheet", "L013", false));
            }
        }

        if (!accountLedgerRepository.existsByLedgerName("Cash Deposit (To Bank)")) {
            accountLedgerRepository.save(new AccountLedger("Cash Deposit (To Bank)", "L014", false));
        }

        // Re-assign any Due Sheet transactions pointing to other ledgers (e.g. UDPR) to Due Sheet ledger
        try {
            AccountLedger dueLedger = accountLedgerRepository.findByLedgerName("Due Sheet").orElse(null);
            if (dueLedger != null) {
                List<AccountTransaction> txs = transactionRepository.findAll();
                for (AccountTransaction tx : txs) {
                    if (isDueSheetTx(tx)) {
                        tx.setLedger(dueLedger);
                        tx.setDetails("Due Sheet Expense (General Account)");
                        transactionRepository.save(tx);
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("Error re-assigning Due Sheet transactions: " + e.getMessage());
        }

        // Re-assign any Cash Deposit transactions pointing to other ledgers (e.g. Due Sheet or Blood Bank) to Cash Deposit (To Bank) ledger
        try {
            AccountLedger depositLedger = accountLedgerRepository.findByLedgerName("Cash Deposit (To Bank)").orElse(null);
            if (depositLedger != null) {
                List<AccountTransaction> txs = transactionRepository.findAll();
                for (AccountTransaction tx : txs) {
                    if (isCashDepositTx(tx)) {
                        tx.setLedger(depositLedger);
                        transactionRepository.save(tx);
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("Error re-assigning Cash Deposit transactions: " + e.getMessage());
        }
    }

    public List<AccountLedger> getAllLedgers() {
        return accountLedgerRepository.findAll();
    }
    
    public List<AccountTransaction> getTransactionsByDateRange(LocalDate startDate, LocalDate endDate) {
        return transactionRepository.findByTransactionDateBetweenOrderByTransactionDateAsc(startDate, endDate);
    }
    
    public List<AccountTransaction> getTransactionsByDateRangeAndLedger(LocalDate startDate, LocalDate endDate, Long ledgerId) {
        return transactionRepository.findByLedgerIdAndTransactionDateBetweenOrderByTransactionDateAsc(ledgerId, startDate, endDate);
    }
    
    @Transactional
    public AccountTransaction updateTransaction(Long id, AccountTransaction incoming) {
        AccountTransaction existing = transactionRepository.findById(id).orElse(null);
        if (existing == null) {
            incoming.setId(null);
            return addTransaction(incoming);
        }

        // Resolve Ledger
        if (incoming.getLedger() != null) {
            AccountLedger ledger = null;
            if (incoming.getLedger().getId() != null) {
                ledger = accountLedgerRepository.findById(incoming.getLedger().getId()).orElse(null);
            }
            if (ledger == null && incoming.getLedger().getLedgerName() != null) {
                ledger = accountLedgerRepository.findByLedgerName(incoming.getLedger().getLedgerName()).orElse(null);
            }
            if (ledger != null) {
                existing.setLedger(ledger);
            }
        }

        // Update all editable transaction fields in SQL entity
        if (incoming.getTransactionDate() != null) existing.setTransactionDate(incoming.getTransactionDate());
        if (incoming.getVoucherNo() != null) existing.setVoucherNo(incoming.getVoucherNo().trim().isEmpty() ? null : incoming.getVoucherNo());
        if (incoming.getDetails() != null) existing.setDetails(incoming.getDetails());
        if (incoming.getChequeNo() != null) existing.setChequeNo(incoming.getChequeNo().trim().isEmpty() ? null : incoming.getChequeNo());
        if (incoming.getChequeDate() != null) existing.setChequeDate(incoming.getChequeDate());
        if (incoming.getReceiptAmount() != null) existing.setReceiptAmount(incoming.getReceiptAmount());
        if (incoming.getExpenditureAmount() != null) existing.setExpenditureAmount(incoming.getExpenditureAmount());
        if (incoming.getTransactionMode() != null) existing.setTransactionMode(incoming.getTransactionMode());
        if (incoming.getBankAccountNo() != null) existing.setBankAccountNo(incoming.getBankAccountNo());
        if (incoming.getCreatedBy() != null) existing.setCreatedBy(incoming.getCreatedBy());

        // Auto Number update & duplicate prevention
        if (incoming.getAutoNo() != null && incoming.getAutoNo() > 0) {
            if (transactionRepository.existsByAutoNoAndIdNot(incoming.getAutoNo(), id)) {
                throw new RuntimeException("Duplicate Auto Number: #" + incoming.getAutoNo() + " is already assigned to another transaction.");
            }
            existing.setAutoNo(incoming.getAutoNo());
            advanceSequenceIfGreater(incoming.getAutoNo());
        }

        // Validate duplicates excluding current record
        if (existing.getChequeNo() != null && !existing.getChequeNo().trim().isEmpty() && !"-".equals(existing.getChequeNo().trim())) {
            if (transactionRepository.existsByChequeNoAndIdNot(existing.getChequeNo(), id)) {
                throw new RuntimeException("Duplicate Cheque Number.");
            }
        }
        if (existing.getVoucherNo() != null && !existing.getVoucherNo().trim().isEmpty() && !"-".equals(existing.getVoucherNo().trim())) {
            if (transactionRepository.existsByVoucherNoAndIdNot(existing.getVoucherNo(), id)) {
                throw new RuntimeException("Duplicate Voucher Number / CR Number.");
            }
        }

        return transactionRepository.save(existing);
    }

    @Transactional
    public AccountTransaction addTransaction(AccountTransaction transaction) {
        // Unified sequential Auto Number across all ledgers
        if (transaction.getAutoNo() == null || transaction.getAutoNo() <= 0) {
            transaction.setAutoNo(getNextAutoNo());
        } else {
            if (transactionRepository.existsByAutoNo(transaction.getAutoNo())) {
                throw new RuntimeException("Duplicate Auto Number: #" + transaction.getAutoNo() + " is already assigned to another transaction.");
            }
            advanceSequenceIfGreater(transaction.getAutoNo());
        }

        if (transaction.getVoucherNo() != null && transaction.getVoucherNo().trim().isEmpty()) {
            transaction.setVoucherNo(null);
        }
        if (transaction.getChequeNo() != null && transaction.getChequeNo().trim().isEmpty()) {
            transaction.setChequeNo(null);
        }

        // resolve ledger
        if (transaction.getLedger() != null) {
            AccountLedger ledger = null;
            if (transaction.getLedger().getId() != null) {
                ledger = accountLedgerRepository.findById(transaction.getLedger().getId()).orElse(null);
            }
            if (ledger == null && transaction.getLedger().getLedgerName() != null) {
                ledger = accountLedgerRepository.findByLedgerName(transaction.getLedger().getLedgerName()).orElse(null);
            }
            if (ledger != null) {
                transaction.setLedger(ledger);
            }
        }

        // Auto-update existing transaction ONLY if chequeNo matches within the SAME ledger
        // This prevents cross-ledger data corruption (e.g. Blood Bank overwritten by Training Fee)
        if (transaction.getChequeNo() != null && !transaction.getChequeNo().trim().isEmpty() && !"-".equals(transaction.getChequeNo().trim())) {
            List<AccountTransaction> existingCheques = transactionRepository.findByChequeNo(transaction.getChequeNo().trim());
            if (existingCheques != null && !existingCheques.isEmpty()) {
                for (AccountTransaction existing : existingCheques) {
                    if (transaction.getId() == null || !existing.getId().equals(transaction.getId())) {
                        // Only auto-update if SAME ledger
                        if (transaction.getLedger() != null && existing.getLedger() != null
                                && transaction.getLedger().getId() != null
                                && transaction.getLedger().getId().equals(existing.getLedger().getId())) {
                            return updateTransaction(existing.getId(), transaction);
                        }
                    }
                }
                // Different ledger — do NOT overwrite, proceed with new insert
            }
        }
        if (transaction.getVoucherNo() != null && !transaction.getVoucherNo().trim().isEmpty() && !"-".equals(transaction.getVoucherNo().trim())) {
            List<AccountTransaction> existingVouchers = transactionRepository.findByVoucherNo(transaction.getVoucherNo().trim());
            if (existingVouchers != null && !existingVouchers.isEmpty()) {
                for (AccountTransaction existing : existingVouchers) {
                    if (transaction.getId() == null || !existing.getId().equals(transaction.getId())) {
                        // Only auto-update if SAME ledger
                        if (transaction.getLedger() != null && existing.getLedger() != null
                                && transaction.getLedger().getId() != null
                                && transaction.getLedger().getId().equals(existing.getLedger().getId())) {
                            return updateTransaction(existing.getId(), transaction);
                        }
                    }
                }
                // Different ledger — do NOT overwrite, proceed with new insert
            }
        }
        
        return transactionRepository.save(transaction);
    }
    
    // Helper to identify Due Sheet transactions that must NOT be assigned to individual ledgers
    public boolean isDueSheetTx(AccountTransaction t) {
        if (t == null) return false;
        if (t.getVoucherNo() != null && t.getVoucherNo().toUpperCase().startsWith("DS-")) return true;
        if (t.getDetails() != null && t.getDetails().toLowerCase().contains("due sheet")) return true;
        return false;
    }

    // Helper to identify Cash Deposit (Contra) transactions that must NOT be counted as normal ledger income/expenditure
    public boolean isCashDepositTx(AccountTransaction t) {
        if (t == null) return false;
        if (t.getVoucherNo() != null && t.getVoucherNo().toUpperCase().startsWith("DEP-")) return true;
        if (t.getDetails() != null) {
            String d = t.getDetails().toUpperCase();
            if (d.contains("CASH DEPOSIT") || d.contains("CASH DEPOSITED") || d.contains("CONTRA")) return true;
        }
        if (t.getLedger() != null && t.getLedger().getLedgerName() != null) {
            String lName = t.getLedger().getLedgerName().toLowerCase();
            if (lName.contains("deposit")) return true;
        }
        return false;
    }

    public BigDecimal getDepositAmount(AccountTransaction t) {
        if (t == null) return BigDecimal.ZERO;
        if (t.getReceiptAmount() != null && t.getReceiptAmount().compareTo(BigDecimal.ZERO) > 0) {
            return t.getReceiptAmount();
        }
        if (t.getExpenditureAmount() != null && t.getExpenditureAmount().compareTo(BigDecimal.ZERO) > 0) {
            return t.getExpenditureAmount();
        }
        if (t.getDetails() != null) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\[Amount:\\s*([0-9.]+)\\]", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(t.getDetails());
            if (m.find()) {
                try {
                    return new BigDecimal(m.group(1));
                } catch (Exception e) {}
            }
        }
        return BigDecimal.ZERO;
    }

    // Generates the massive Abstract FRS report
    public AbstractReportDTO getAbstractReport(LocalDate startDate, LocalDate endDate) {
        AbstractReportDTO report = new AbstractReportDTO();
        List<LedgerSummaryDTO> ledgerSummaries = new ArrayList<>();
        List<AccountLedger> allLedgers = accountLedgerRepository.findAll();
        
        BigDecimal grandTotalOpening = BigDecimal.ZERO;
        BigDecimal grandTotalReceived = BigDecimal.ZERO;
        BigDecimal grandTotalExpenditure = BigDecimal.ZERO;
        BigDecimal grandTotalClosing = BigDecimal.ZERO;
        BigDecimal grandTotalCash = BigDecimal.ZERO;
        BigDecimal grandTotalOpeningCash = BigDecimal.ZERO;
        BigDecimal grandGeneralBank = BigDecimal.ZERO;
        
        for (AccountLedger ledger : allLedgers) {
            boolean isDepositLedger = ledger.getLedgerName() != null && 
                ledger.getLedgerName().toLowerCase().contains("deposit");

            LedgerSummaryDTO summary = new LedgerSummaryDTO();
            summary.setLedgerName(ledger.getLedgerName());
            summary.setLedgerNumber(ledger.getLedgerNumber());
            summary.setGeneralBankComponent(ledger.isGeneralBankComponent());

            if (isDepositLedger) {
                // Deposit ledger is contra internal transfer, handled at summary level
                summary.setOpeningBalance(BigDecimal.ZERO);
                summary.setReceived(BigDecimal.ZERO);
                summary.setExpenditure(BigDecimal.ZERO);
                summary.setClosingBalance(BigDecimal.ZERO);
                summary.setCash(BigDecimal.ZERO);
                summary.setBank(BigDecimal.ZERO);
                ledgerSummaries.add(summary);
                continue;
            }
            
            // 1. Calculate Opening Balance (Sum of all transactions BEFORE startDate)
            // Due Sheet and Cash Deposit payments must NEVER be deducted from any individual ledger!
            List<AccountTransaction> priorTransactions = transactionRepository.findByLedgerIdAndTransactionDateBetweenOrderByTransactionDateAsc(
                    ledger.getId(), LocalDate.of(2000, 1, 1), startDate.minusDays(1));
            
            BigDecimal openingBalance = BigDecimal.ZERO;
            BigDecimal openingCash = BigDecimal.ZERO;
            BigDecimal openingBank = BigDecimal.ZERO;
            
            for (AccountTransaction pt : priorTransactions) {
                if (isDueSheetTx(pt) || isCashDepositTx(pt)) {
                    continue; // Skip Due Sheet and Cash Deposit entries from individual ledger calculations
                }
                BigDecimal net = pt.getReceiptAmount().subtract(pt.getExpenditureAmount());
                openingBalance = openingBalance.add(net);
                
                if (pt.getTransactionMode() == AccountTransaction.TransactionMode.CASH) {
                    openingCash = openingCash.add(net);
                } else if (pt.getTransactionMode() == AccountTransaction.TransactionMode.BANK) {
                    openingBank = openingBank.add(net);
                }
            }
            
            summary.setOpeningBalance(openingBalance);
            grandTotalOpeningCash = grandTotalOpeningCash.add(openingCash);
            
            // 2. Calculate Current Period Transactions
            // Due Sheet and Cash Deposit payments must NEVER be deducted from any individual ledger!
            List<AccountTransaction> currentTransactions = transactionRepository.findByLedgerIdAndTransactionDateBetweenOrderByTransactionDateAsc(
                    ledger.getId(), startDate, endDate);
            
            BigDecimal received = BigDecimal.ZERO;
            BigDecimal expenditure = BigDecimal.ZERO;
            BigDecimal cashBalance = BigDecimal.ZERO;
            BigDecimal bankBalance = BigDecimal.ZERO;
            
            for (AccountTransaction t : currentTransactions) {
                if (isDueSheetTx(t) || isCashDepositTx(t)) {
                    continue; // Skip Due Sheet and Cash Deposit entries from individual ledger calculations
                }
                received = received.add(t.getReceiptAmount());
                expenditure = expenditure.add(t.getExpenditureAmount());
                
                if (t.getTransactionMode() == AccountTransaction.TransactionMode.CASH) {
                    cashBalance = cashBalance.add(t.getReceiptAmount()).subtract(t.getExpenditureAmount());
                } else if (t.getTransactionMode() == AccountTransaction.TransactionMode.BANK) {
                    bankBalance = bankBalance.add(t.getReceiptAmount()).subtract(t.getExpenditureAmount());
                }
            }
            
            summary.setReceived(received);
            summary.setExpenditure(expenditure);
            
            BigDecimal closingBalance = openingBalance.add(received).subtract(expenditure);
            summary.setClosingBalance(closingBalance);
            
            BigDecimal finalCash = openingCash.add(cashBalance);
            BigDecimal finalBank = openingBank.add(bankBalance);
            
            summary.setCash(finalCash);
            summary.setBank(finalBank);
            
            // Update Grand Totals
            grandTotalOpening = grandTotalOpening.add(openingBalance);
            grandTotalReceived = grandTotalReceived.add(received);
            grandTotalExpenditure = grandTotalExpenditure.add(expenditure);
            grandTotalClosing = grandTotalClosing.add(closingBalance);
            grandTotalCash = grandTotalCash.add(finalCash);
            
            if (ledger.isGeneralBankComponent()) {
                grandGeneralBank = grandGeneralBank.add(finalBank);
            }
            
            ledgerSummaries.add(summary);
        }
        
        // 3. Due Sheet Expenses & Receipts:
        // Source of funds for expenses is General Account Grand Total (Cash + Bank),
        // and NEVER any individual ledger (UDPR, PA GEN, etc.).
        BigDecimal dueSheetExpPeriod = BigDecimal.ZERO;
        BigDecimal dueSheetCashPeriod = BigDecimal.ZERO;
        BigDecimal dueSheetBankPeriod = BigDecimal.ZERO;

        BigDecimal dueSheetRecPeriod = BigDecimal.ZERO;
        BigDecimal dueSheetCashRecPeriod = BigDecimal.ZERO;
        BigDecimal dueSheetBankRecPeriod = BigDecimal.ZERO;
        
        List<DueSheet> periodDueSheets = dueSheetRepository.findByEntryDateBetweenOrderByEntryDateAsc(startDate, endDate);
        for (DueSheet ds : periodDueSheets) {
            BigDecimal expAmt = ds.getExpenditureAmount() != null ? ds.getExpenditureAmount() : BigDecimal.ZERO;
            BigDecimal recAmt = ds.getAmountReceivedFrom() != null ? ds.getAmountReceivedFrom() : BigDecimal.ZERO;

            if (expAmt.compareTo(BigDecimal.ZERO) > 0) {
                dueSheetExpPeriod = dueSheetExpPeriod.add(expAmt);
                if ("CASH".equalsIgnoreCase(ds.getTransferMode())) {
                    dueSheetCashPeriod = dueSheetCashPeriod.add(expAmt);
                } else {
                    dueSheetBankPeriod = dueSheetBankPeriod.add(expAmt);
                }
            }

            if (recAmt.compareTo(BigDecimal.ZERO) > 0) {
                dueSheetRecPeriod = dueSheetRecPeriod.add(recAmt);
                if ("CASH".equalsIgnoreCase(ds.getTransferMode())) {
                    dueSheetCashRecPeriod = dueSheetCashRecPeriod.add(recAmt);
                } else {
                    dueSheetBankRecPeriod = dueSheetBankRecPeriod.add(recAmt);
                }
            }
        }
        
        // Check for any legacy Due Sheet transactions saved directly into account_transaction table
        List<AccountTransaction> allPeriodTx = transactionRepository.findByTransactionDateBetweenOrderByTransactionDateAsc(startDate, endDate);
        for (AccountTransaction t : allPeriodTx) {
            if (isDueSheetTx(t)) {
                boolean alreadyCounted = periodDueSheets.stream().anyMatch(ds -> 
                    (ds.getDueSheetNo() != null && ds.getDueSheetNo().equalsIgnoreCase(t.getVoucherNo())) ||
                    (ds.getExpenditureAmount() != null && ds.getExpenditureAmount().compareTo(t.getExpenditureAmount()) == 0)
                );
                if (!alreadyCounted) {
                    BigDecimal expAmt = t.getExpenditureAmount() != null ? t.getExpenditureAmount() : BigDecimal.ZERO;
                    BigDecimal recAmt = t.getReceiptAmount() != null ? t.getReceiptAmount() : BigDecimal.ZERO;
                    if (expAmt.compareTo(BigDecimal.ZERO) > 0) {
                        dueSheetExpPeriod = dueSheetExpPeriod.add(expAmt);
                        if (t.getTransactionMode() == AccountTransaction.TransactionMode.CASH) {
                            dueSheetCashPeriod = dueSheetCashPeriod.add(expAmt);
                        } else {
                            dueSheetBankPeriod = dueSheetBankPeriod.add(expAmt);
                        }
                    }
                    if (recAmt.compareTo(BigDecimal.ZERO) > 0) {
                        dueSheetRecPeriod = dueSheetRecPeriod.add(recAmt);
                        if (t.getTransactionMode() == AccountTransaction.TransactionMode.CASH) {
                            dueSheetCashRecPeriod = dueSheetCashRecPeriod.add(recAmt);
                        } else {
                            dueSheetBankRecPeriod = dueSheetBankRecPeriod.add(recAmt);
                        }
                    }
                }
            }
        }
        
        // Apply Due Sheet deduction to Grand Total
        grandTotalExpenditure = grandTotalExpenditure.add(dueSheetExpPeriod);
        grandTotalClosing = grandTotalClosing.subtract(dueSheetExpPeriod);
        grandTotalCash = grandTotalCash.subtract(dueSheetCashPeriod).max(BigDecimal.ZERO);
        grandGeneralBank = grandGeneralBank.subtract(dueSheetBankPeriod).max(BigDecimal.ZERO);

        // 4. Cash Deposit (Contra Transfer: Cash -> Bank)
        // Internal transfer: Cash decreases, Bank increases, Total Cash + Bank unchanged.
        List<AccountTransaction> allPriorTxForDeposit = transactionRepository.findByTransactionDateBetweenOrderByTransactionDateAsc(
                LocalDate.of(2000, 1, 1), startDate.minusDays(1));
        BigDecimal priorDepositSum = BigDecimal.ZERO;
        for (AccountTransaction pt : allPriorTxForDeposit) {
            if (isCashDepositTx(pt)) {
                priorDepositSum = priorDepositSum.add(getDepositAmount(pt));
            }
        }

        List<AccountTransaction> allPeriodTxForDeposit = transactionRepository.findByTransactionDateBetweenOrderByTransactionDateAsc(
                startDate, endDate);
        BigDecimal periodDepositSum = BigDecimal.ZERO;
        for (AccountTransaction t : allPeriodTxForDeposit) {
            if (isCashDepositTx(t)) {
                periodDepositSum = periodDepositSum.add(getDepositAmount(t));
            }
        }

        List<DueSheet> priorDueSheets = dueSheetRepository.findByEntryDateBetweenOrderByEntryDateAsc(
                LocalDate.of(2000, 1, 1), startDate.minusDays(1));
        BigDecimal priorDueSheetCash = BigDecimal.ZERO;
        for (DueSheet pds : priorDueSheets) {
            if ("CASH".equalsIgnoreCase(pds.getTransferMode())) {
                BigDecimal expAmt = pds.getExpenditureAmount() != null ? pds.getExpenditureAmount() : BigDecimal.ZERO;
                BigDecimal recAmt = pds.getAmountReceivedFrom() != null ? pds.getAmountReceivedFrom() : BigDecimal.ZERO;
                priorDueSheetCash = priorDueSheetCash.add(expAmt).subtract(recAmt);
            }
        }

        // Opening Cash Balance immediately before startDate (after prior deposits and prior due sheet cash)
        BigDecimal openingCashBalance = grandTotalOpeningCash
                .subtract(priorDueSheetCash)
                .subtract(priorDepositSum)
                .max(BigDecimal.ZERO);
        report.setOpeningCashBalance(openingCashBalance);
        report.setCashDepositTotal(periodDepositSum);

        // Current Cash Balance after period deposits
        grandTotalCash = grandTotalCash.subtract(periodDepositSum).max(BigDecimal.ZERO);
        grandGeneralBank = grandGeneralBank.add(priorDepositSum).add(periodDepositSum);
        
        report.setLedgers(ledgerSummaries);
        report.setTotalOpeningBalance(grandTotalOpening);
        report.setTotalReceived(grandTotalReceived);
        report.setTotalExpenditure(grandTotalExpenditure);
        report.setTotalClosingBalance(grandTotalClosing);
        report.setTotalCashBalance(grandTotalCash);
        report.setGeneralBankBalance(grandGeneralBank);
        report.setDueSheetExpense(dueSheetExpPeriod);
        report.setOverallTotal(grandTotalCash.add(grandGeneralBank));
        
        // Due Sheet breakdown fields
        report.setDueSheetCashReceived(dueSheetCashRecPeriod);
        report.setDueSheetBankReceived(dueSheetBankRecPeriod);
        report.setDueSheetTotalReceived(dueSheetRecPeriod);

        report.setDueSheetCashExpenditure(dueSheetCashPeriod);
        report.setDueSheetBankExpenditure(dueSheetBankPeriod);
        report.setDueSheetTotalExpenditure(dueSheetExpPeriod);

        BigDecimal dueSheetCashBal = dueSheetCashPeriod.subtract(dueSheetCashRecPeriod).abs();
        BigDecimal dueSheetBankBal = dueSheetBankPeriod.subtract(dueSheetBankRecPeriod).abs();
        report.setDueSheetCashBalance(dueSheetCashBal);
        report.setDueSheetBankBalance(dueSheetBankBal);

        // Due Sheet balance
        BigDecimal dueSheetBalance = dueSheetRepository.findAll().stream()
            .map(d -> d.getBalance() != null ? d.getBalance() : d.getExpenditureAmount().subtract(d.getAdjustedAmount()))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        report.setDueSheetBalance(dueSheetBalance);
        
        return report;
    }

    @Transactional(rollbackFor = Exception.class)
    public DueSheet updateDueSheet(Long id, DueSheet incoming) {
        if (incoming == null) {
            throw new IllegalArgumentException("Incoming DueSheet payload cannot be null");
        }

        // 1. Resolve existing DueSheet record
        DueSheet existing = null;
        if (id != null && id > 0) {
            existing = dueSheetRepository.findById(id).orElse(null);
            if (existing == null) {
                existing = dueSheetRepository.findByAutoNo(id).orElse(null);
            }
        }
        if (existing == null && incoming.getDueSheetNo() != null && !incoming.getDueSheetNo().trim().isEmpty()) {
            existing = dueSheetRepository.findByDueSheetNoIgnoreCase(incoming.getDueSheetNo().trim()).stream().findFirst().orElse(null);
        }
        if (existing == null && incoming.getAutoNo() != null && incoming.getAutoNo() > 0) {
            existing = dueSheetRepository.findByAutoNo(incoming.getAutoNo()).orElse(null);
        }
        if (existing == null && id != null && id > 0) {
            // Check if id is an account_transaction id
            AccountTransaction tx = transactionRepository.findById(id).orElse(null);
            if (tx != null && tx.getVoucherNo() != null) {
                existing = dueSheetRepository.findByDueSheetNoIgnoreCase(tx.getVoucherNo()).stream().findFirst().orElse(null);
            }
        }

        if (existing == null) {
            existing = new DueSheet();
            existing.setCreatedAt(java.time.LocalDateTime.now());
            existing.setCreatedBy(incoming.getCreatedBy() != null ? incoming.getCreatedBy() : "Admin");
        }

        // 2. Update Fields 1-8 and related fields
        // 1. Received / Payment
        if (incoming.getReceivedPayment() != null && !incoming.getReceivedPayment().trim().isEmpty()) {
            existing.setReceivedPayment(incoming.getReceivedPayment().trim());
        }
        // 2. Invoice Status
        if (incoming.getInvoiceStatus() != null && !incoming.getInvoiceStatus().trim().isEmpty()) {
            existing.setInvoiceStatus(incoming.getInvoiceStatus().trim());
        }
        // 3. Date (Must be stored as proper DATE)
        if (incoming.getEntryDate() != null) {
            existing.setEntryDate(incoming.getEntryDate());
        } else if (existing.getEntryDate() == null) {
            existing.setEntryDate(LocalDate.now());
        }
        // 4. Reference Type
        if (incoming.getReferenceType() != null && !incoming.getReferenceType().trim().isEmpty()) {
            existing.setReferenceType(incoming.getReferenceType().trim());
        }
        // 5. Reference Number / UTR
        if (incoming.getReferenceNumber() != null) {
            existing.setReferenceNumber(incoming.getReferenceNumber().trim());
            existing.setRemarks(incoming.getReferenceNumber().trim());
        }
        // 6. Details / Reasons
        if (incoming.getDetails() != null && !incoming.getDetails().trim().isEmpty()) {
            existing.setDetails(incoming.getDetails().trim());
        }
        // 7. Transfer Mode
        if (incoming.getTransferMode() != null && !incoming.getTransferMode().trim().isEmpty()) {
            existing.setTransferMode(incoming.getTransferMode().trim().toUpperCase());
        }
        // 8. Payment Amount (Supports decimals e.g. 464582.50)
        BigDecimal expAmt = incoming.getExpenditureAmount() != null ? incoming.getExpenditureAmount() : existing.getExpenditureAmount();
        if (expAmt == null) expAmt = BigDecimal.ZERO;
        existing.setExpenditureAmount(expAmt);

        if (incoming.getAmountReceivedFrom() != null) {
            existing.setAmountReceivedFrom(incoming.getAmountReceivedFrom());
        }
        if (incoming.getAutoNo() != null && incoming.getAutoNo() > 0) {
            existing.setAutoNo(incoming.getAutoNo());
            advanceSequenceIfGreater(incoming.getAutoNo());
        }
        if (incoming.getDueSheetNo() != null && !incoming.getDueSheetNo().trim().isEmpty()) {
            existing.setDueSheetNo(incoming.getDueSheetNo().trim());
        }
        if (existing.getStatus() == null) {
            existing.setStatus(DueSheet.DueSheetStatus.PENDING);
        }
        if (existing.getAdjustedAmount() == null) {
            existing.setAdjustedAmount(BigDecimal.ZERO);
        }
        if (existing.getBalance() == null) {
            existing.setBalance(existing.getExpenditureAmount().subtract(existing.getAdjustedAmount()));
        }

        // Save DueSheet and flush to ensure SQL execution
        existing = dueSheetRepository.saveAndFlush(existing);

        // 3. Re-select and verify saved values from database
        DueSheet verifiedDue = dueSheetRepository.findById(existing.getId()).orElseThrow(
            () -> new IllegalStateException("Verification failed: DueSheet record could not be re-selected after update")
        );
        if (incoming.getEntryDate() != null && !incoming.getEntryDate().equals(verifiedDue.getEntryDate())) {
            throw new IllegalStateException("SQL Verification Failed: Date was not updated. Expected " + incoming.getEntryDate() + " but got " + verifiedDue.getEntryDate());
        }
        if (incoming.getExpenditureAmount() != null && incoming.getExpenditureAmount().compareTo(verifiedDue.getExpenditureAmount()) != 0) {
            throw new IllegalStateException("SQL Verification Failed: Amount was not updated. Expected " + incoming.getExpenditureAmount() + " but got " + verifiedDue.getExpenditureAmount());
        }

        // 4. Critical Ledger Rule: Synchronize linked AccountTransaction
        AccountTransaction linkedTx = null;
        if (verifiedDue.getDueSheetNo() != null && !verifiedDue.getDueSheetNo().trim().isEmpty()) {
            List<AccountTransaction> txs = transactionRepository.findByVoucherNo(verifiedDue.getDueSheetNo().trim());
            if (txs != null && !txs.isEmpty()) {
                linkedTx = txs.get(0);
            }
        }
        if (linkedTx == null && verifiedDue.getAutoNo() != null && verifiedDue.getAutoNo() > 0) {
            linkedTx = transactionRepository.findByAutoNo(verifiedDue.getAutoNo()).orElse(null);
        }
        if (linkedTx == null && id != null && id > 0) {
            linkedTx = transactionRepository.findById(id).orElse(null);
        }

        AccountLedger dueLedger = accountLedgerRepository.findByLedgerName("Due Sheet").orElseGet(() -> {
            return accountLedgerRepository.save(new AccountLedger("Due Sheet", "L013", false));
        });

        if (linkedTx == null) {
            linkedTx = new AccountTransaction();
            linkedTx.setCreatedAt(java.time.LocalDateTime.now());
            linkedTx.setCreatedBy(verifiedDue.getCreatedBy() != null ? verifiedDue.getCreatedBy() : "Admin");
        }

        boolean isRec = "Received".equalsIgnoreCase(verifiedDue.getReceivedPayment());
        BigDecimal finalAmt = verifiedDue.getExpenditureAmount() != null ? verifiedDue.getExpenditureAmount() : BigDecimal.ZERO;
        AccountTransaction.TransactionMode txMode = "CASH".equalsIgnoreCase(verifiedDue.getTransferMode())
                ? AccountTransaction.TransactionMode.CASH
                : AccountTransaction.TransactionMode.BANK;

        linkedTx.setLedger(dueLedger);
        linkedTx.setAutoNo(verifiedDue.getAutoNo());
        linkedTx.setVoucherNo(verifiedDue.getDueSheetNo());
        linkedTx.setTransactionDate(verifiedDue.getEntryDate());
        linkedTx.setDetails(verifiedDue.getDetails() != null ? verifiedDue.getDetails() : "Due Sheet Expense (General Account)");
        linkedTx.setChequeNo(verifiedDue.getReferenceNumber() != null ? verifiedDue.getReferenceNumber() : "-");
        linkedTx.setChequeDate(verifiedDue.getEntryDate());
        linkedTx.setTransactionMode(txMode);
        linkedTx.setBankAccountNo("11074361834");

        if (isRec) {
            linkedTx.setReceiptAmount(finalAmt);
            linkedTx.setExpenditureAmount(BigDecimal.ZERO);
        } else {
            linkedTx.setReceiptAmount(BigDecimal.ZERO);
            linkedTx.setExpenditureAmount(finalAmt);
        }

        linkedTx = transactionRepository.saveAndFlush(linkedTx);

        // Verify linked transaction in database
        AccountTransaction verifiedTx = transactionRepository.findById(linkedTx.getId()).orElseThrow(
            () -> new IllegalStateException("Verification failed: Linked AccountTransaction could not be re-selected after update")
        );
        if (verifiedDue.getEntryDate() != null && !verifiedDue.getEntryDate().equals(verifiedTx.getTransactionDate())) {
            throw new IllegalStateException("SQL Verification Failed: Linked transaction date mismatch");
        }

        return verifiedDue;
    }

    @Transactional(rollbackFor = Exception.class)
    public boolean deleteDueSheetRecord(Long id) {
        DueSheet existing = null;
        if (id != null && id > 0) {
            existing = dueSheetRepository.findById(id).orElse(null);
            if (existing == null) {
                existing = dueSheetRepository.findByAutoNo(id).orElse(null);
            }
        }
        if (existing == null && id != null && id > 0) {
            AccountTransaction tx = transactionRepository.findById(id).orElse(null);
            if (tx != null && tx.getVoucherNo() != null) {
                existing = dueSheetRepository.findByDueSheetNoIgnoreCase(tx.getVoucherNo()).stream().findFirst().orElse(null);
            }
        }

        String voucherNo = existing != null ? existing.getDueSheetNo() : null;
        Long autoNo = existing != null ? existing.getAutoNo() : null;

        if (existing != null) {
            dueSheetRepository.delete(existing);
            dueSheetRepository.flush();
        }

        // Delete ONLY the linked AccountTransaction
        if (voucherNo != null && !voucherNo.trim().isEmpty()) {
            List<AccountTransaction> txs = transactionRepository.findByVoucherNo(voucherNo.trim());
            if (txs != null && !txs.isEmpty()) {
                transactionRepository.deleteAll(txs);
                transactionRepository.flush();
            }
        } else if (autoNo != null && autoNo > 0) {
            transactionRepository.findByAutoNo(autoNo).ifPresent(tx -> {
                transactionRepository.delete(tx);
                transactionRepository.flush();
            });
        }

        return true;
    }
}
