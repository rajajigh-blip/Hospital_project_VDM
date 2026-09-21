package com.example.demo.entity.accounts;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "account_transaction")
@JsonIgnoreProperties(ignoreUnknown = true)
public class AccountTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ledger_id", nullable = false)
    private AccountLedger ledger;

    @Column(nullable = false)
    private LocalDate transactionDate;

    @Column(nullable = true)
    private String voucherNo;

    @Column(columnDefinition = "TEXT")
    @JsonAlias({"particulars", "details"})
    private String details;

    private String chequeNo;
    
    private LocalDate chequeDate;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal receiptAmount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal expenditureAmount = BigDecimal.ZERO;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private TransactionMode transactionMode; // CASH or BANK

    private String bankAccountNo;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private String createdBy;

    public enum TransactionMode {
        CASH, BANK
    }

    public AccountTransaction() {}

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public AccountLedger getLedger() { return ledger; }
    public void setLedger(AccountLedger ledger) { this.ledger = ledger; }
    public LocalDate getTransactionDate() { return transactionDate; }
    public void setTransactionDate(LocalDate transactionDate) { this.transactionDate = transactionDate; }
    public String getVoucherNo() { return voucherNo; }
    public void setVoucherNo(String voucherNo) { this.voucherNo = voucherNo; }
    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }
    public String getChequeNo() { return chequeNo; }
    public void setChequeNo(String chequeNo) { this.chequeNo = chequeNo; }
    public LocalDate getChequeDate() { return chequeDate; }
    public void setChequeDate(LocalDate chequeDate) { this.chequeDate = chequeDate; }
    public BigDecimal getReceiptAmount() { return receiptAmount; }
    public void setReceiptAmount(BigDecimal receiptAmount) { this.receiptAmount = receiptAmount; }
    public BigDecimal getExpenditureAmount() { return expenditureAmount; }
    public void setExpenditureAmount(BigDecimal expenditureAmount) { this.expenditureAmount = expenditureAmount; }
    public TransactionMode getTransactionMode() { return transactionMode; }
    public void setTransactionMode(TransactionMode transactionMode) { this.transactionMode = transactionMode; }
    public String getBankAccountNo() { return bankAccountNo; }
    public void setBankAccountNo(String bankAccountNo) { this.bankAccountNo = bankAccountNo; }
    @Column(name = "auto_no", unique = true)
    private Long autoNo;

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public Long getAutoNo() { return autoNo; }
    public void setAutoNo(Long autoNo) { this.autoNo = autoNo; }
}
