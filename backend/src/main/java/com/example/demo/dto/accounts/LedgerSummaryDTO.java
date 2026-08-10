package com.example.demo.dto.accounts;

import java.math.BigDecimal;

public class LedgerSummaryDTO {
    private String ledgerName;
    private String ledgerNumber;
    private boolean isGeneralBankComponent;
    
    private BigDecimal openingBalance = BigDecimal.ZERO;
    private BigDecimal received = BigDecimal.ZERO;
    private BigDecimal expenditure = BigDecimal.ZERO;
    private BigDecimal closingBalance = BigDecimal.ZERO;
    
    private BigDecimal cash = BigDecimal.ZERO;
    private BigDecimal bank = BigDecimal.ZERO;

    public LedgerSummaryDTO() {}

    // Getters and Setters
    public String getLedgerName() { return ledgerName; }
    public void setLedgerName(String ledgerName) { this.ledgerName = ledgerName; }
    public String getLedgerNumber() { return ledgerNumber; }
    public void setLedgerNumber(String ledgerNumber) { this.ledgerNumber = ledgerNumber; }
    public boolean isGeneralBankComponent() { return isGeneralBankComponent; }
    public void setGeneralBankComponent(boolean generalBankComponent) { this.isGeneralBankComponent = generalBankComponent; }
    public BigDecimal getOpeningBalance() { return openingBalance; }
    public void setOpeningBalance(BigDecimal openingBalance) { this.openingBalance = openingBalance; }
    public BigDecimal getReceived() { return received; }
    public void setReceived(BigDecimal received) { this.received = received; }
    public BigDecimal getExpenditure() { return expenditure; }
    public void setExpenditure(BigDecimal expenditure) { this.expenditure = expenditure; }
    public BigDecimal getClosingBalance() { return closingBalance; }
    public void setClosingBalance(BigDecimal closingBalance) { this.closingBalance = closingBalance; }
    public BigDecimal getCash() { return cash; }
    public void setCash(BigDecimal cash) { this.cash = cash; }
    public BigDecimal getBank() { return bank; }
    public void setBank(BigDecimal bank) { this.bank = bank; }
}
