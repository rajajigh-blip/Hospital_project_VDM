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
}
