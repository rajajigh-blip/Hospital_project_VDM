package com.example.demo.entity.accounts;

import jakarta.persistence.*;

@Entity
@Table(name = "account_ledger")
public class AccountLedger {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String ledgerName;

    @Column(nullable = false, unique = true)
    private String ledgerNumber;

    @Column(nullable = false)
    private boolean isGeneralBankComponent;

    public AccountLedger() {
    }

    public AccountLedger(String ledgerName, String ledgerNumber, boolean isGeneralBankComponent) {
        this.ledgerName = ledgerName;
        this.ledgerNumber = ledgerNumber;
        this.isGeneralBankComponent = isGeneralBankComponent;
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getLedgerName() { return ledgerName; }
    public void setLedgerName(String ledgerName) { this.ledgerName = ledgerName; }
    public String getLedgerNumber() { return ledgerNumber; }
    public void setLedgerNumber(String ledgerNumber) { this.ledgerNumber = ledgerNumber; }
    public boolean isGeneralBankComponent() { return isGeneralBankComponent; }
    public void setGeneralBankComponent(boolean generalBankComponent) { isGeneralBankComponent = generalBankComponent; }
}
