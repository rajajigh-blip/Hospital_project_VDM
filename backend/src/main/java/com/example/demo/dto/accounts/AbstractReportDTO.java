package com.example.demo.dto.accounts;

import java.math.BigDecimal;
import java.util.List;

public class AbstractReportDTO {
    
    private List<LedgerSummaryDTO> ledgers;
    
    // Sum of all 12 ledgers
    private BigDecimal totalReceived = BigDecimal.ZERO;
    private BigDecimal totalExpenditure = BigDecimal.ZERO;
    private BigDecimal totalClosingBalance = BigDecimal.ZERO;
    
    // Cash balance (Sum of Cash mode across all 12 ledgers)
    private BigDecimal totalCashBalance = BigDecimal.ZERO;
    
    // General Bank (Sum of Bank mode for the 8 specific ledgers)
    private BigDecimal generalBankBalance = BigDecimal.ZERO;
    
    // Total of pending/partial Due Sheet balances
    private BigDecimal dueSheetBalance = BigDecimal.ZERO;
    
    // Overall Total (This usually means General Bank + Cash, but varies by hospital rules)
    private BigDecimal overallTotal = BigDecimal.ZERO;

    // Opening balance sum across all ledgers
    private BigDecimal totalOpeningBalance = BigDecimal.ZERO;
    private BigDecimal dueSheetExpense = BigDecimal.ZERO;

    // Enhanced Due Sheet Breakdown for Cash Book Reconciliation (Section 2)
    private BigDecimal dueSheetCashReceived = BigDecimal.ZERO;
    private BigDecimal dueSheetBankReceived = BigDecimal.ZERO;
    private BigDecimal dueSheetTotalReceived = BigDecimal.ZERO;

    private BigDecimal dueSheetCashExpenditure = BigDecimal.ZERO;
    private BigDecimal dueSheetBankExpenditure = BigDecimal.ZERO;
    private BigDecimal dueSheetTotalExpenditure = BigDecimal.ZERO;

    private BigDecimal dueSheetCashBalance = BigDecimal.ZERO;
    private BigDecimal dueSheetBankBalance = BigDecimal.ZERO;

    // Date-based Cash In Hand Opening Balance & Period Deposit Total
    private BigDecimal openingCashBalance = BigDecimal.ZERO;
    private BigDecimal cashDepositTotal = BigDecimal.ZERO;

    public AbstractReportDTO() {}

    // Getters and Setters
    public List<LedgerSummaryDTO> getLedgers() { return ledgers; }
    public void setLedgers(List<LedgerSummaryDTO> ledgers) { this.ledgers = ledgers; }
    public BigDecimal getTotalOpeningBalance() { return totalOpeningBalance; }
    public void setTotalOpeningBalance(BigDecimal totalOpeningBalance) { this.totalOpeningBalance = totalOpeningBalance; }
    public BigDecimal getTotalReceived() { return totalReceived; }
    public void setTotalReceived(BigDecimal totalReceived) { this.totalReceived = totalReceived; }
    public BigDecimal getTotalExpenditure() { return totalExpenditure; }
    public void setTotalExpenditure(BigDecimal totalExpenditure) { this.totalExpenditure = totalExpenditure; }
    public BigDecimal getTotalClosingBalance() { return totalClosingBalance; }
    public void setTotalClosingBalance(BigDecimal totalClosingBalance) { this.totalClosingBalance = totalClosingBalance; }
    public BigDecimal getTotalCashBalance() { return totalCashBalance; }
    public void setTotalCashBalance(BigDecimal totalCashBalance) { this.totalCashBalance = totalCashBalance; }
    public BigDecimal getGeneralBankBalance() { return generalBankBalance; }
    public void setGeneralBankBalance(BigDecimal generalBankBalance) { this.generalBankBalance = generalBankBalance; }
    public BigDecimal getDueSheetExpense() { return dueSheetExpense; }
    public void setDueSheetExpense(BigDecimal dueSheetExpense) { this.dueSheetExpense = dueSheetExpense; }
    public BigDecimal getDueSheetBalance() { return dueSheetBalance; }
    public void setDueSheetBalance(BigDecimal dueSheetBalance) { this.dueSheetBalance = dueSheetBalance; }
    public BigDecimal getOverallTotal() { return overallTotal; }
    public void setOverallTotal(BigDecimal overallTotal) { this.overallTotal = overallTotal; }

    public BigDecimal getDueSheetCashReceived() { return dueSheetCashReceived; }
    public void setDueSheetCashReceived(BigDecimal dueSheetCashReceived) { this.dueSheetCashReceived = dueSheetCashReceived; }
    public BigDecimal getDueSheetBankReceived() { return dueSheetBankReceived; }
    public void setDueSheetBankReceived(BigDecimal dueSheetBankReceived) { this.dueSheetBankReceived = dueSheetBankReceived; }
    public BigDecimal getDueSheetTotalReceived() { return dueSheetTotalReceived; }
    public void setDueSheetTotalReceived(BigDecimal dueSheetTotalReceived) { this.dueSheetTotalReceived = dueSheetTotalReceived; }

    public BigDecimal getDueSheetCashExpenditure() { return dueSheetCashExpenditure; }
    public void setDueSheetCashExpenditure(BigDecimal dueSheetCashExpenditure) { this.dueSheetCashExpenditure = dueSheetCashExpenditure; }
    public BigDecimal getDueSheetBankExpenditure() { return dueSheetBankExpenditure; }
    public void setDueSheetBankExpenditure(BigDecimal dueSheetBankExpenditure) { this.dueSheetBankExpenditure = dueSheetBankExpenditure; }
    public BigDecimal getDueSheetTotalExpenditure() { return dueSheetTotalExpenditure; }
    public void setDueSheetTotalExpenditure(BigDecimal dueSheetTotalExpenditure) { this.dueSheetTotalExpenditure = dueSheetTotalExpenditure; }

    public BigDecimal getDueSheetCashBalance() { return dueSheetCashBalance; }
    public void setDueSheetCashBalance(BigDecimal dueSheetCashBalance) { this.dueSheetCashBalance = dueSheetCashBalance; }
    public BigDecimal getDueSheetBankBalance() { return dueSheetBankBalance; }
    public void setDueSheetBankBalance(BigDecimal dueSheetBankBalance) { this.dueSheetBankBalance = dueSheetBankBalance; }

    public BigDecimal getOpeningCashBalance() { return openingCashBalance; }
    public void setOpeningCashBalance(BigDecimal openingCashBalance) { this.openingCashBalance = openingCashBalance; }

    public BigDecimal getCashDepositTotal() { return cashDepositTotal; }
    public void setCashDepositTotal(BigDecimal cashDepositTotal) { this.cashDepositTotal = cashDepositTotal; }
}
