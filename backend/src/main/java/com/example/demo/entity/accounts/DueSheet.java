package com.example.demo.entity.accounts;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "due_sheet")
public class DueSheet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDate entryDate;

    @Column(columnDefinition = "TEXT", nullable = false)
    @JsonAlias({"particulars", "details"})
    private String details;

    private String chequeNo;
    
    private LocalDate chequeDate;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal expenditureAmount = BigDecimal.ZERO;

    @Column(columnDefinition = "TEXT")
    private String adjustedBillDetails;

    @Column(precision = 12, scale = 2)
    private BigDecimal adjustedAmount = BigDecimal.ZERO;

    @Column(precision = 12, scale = 2)
    private BigDecimal balance = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DueSheetStatus status = DueSheetStatus.PENDING;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private String createdBy;

    public enum DueSheetStatus {
        PENDING, ADJUSTED, PARTIAL
    }

    public DueSheet() {}

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public LocalDate getEntryDate() { return entryDate; }
    public void setEntryDate(LocalDate entryDate) { this.entryDate = entryDate; }
    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }
    public void setRemarks(String remarks) { this.adjustedBillDetails = remarks; }
    public String getChequeNo() { return chequeNo; }
    public void setChequeNo(String chequeNo) { this.chequeNo = chequeNo; }
    public LocalDate getChequeDate() { return chequeDate; }
    public void setChequeDate(LocalDate chequeDate) { this.chequeDate = chequeDate; }
    public BigDecimal getExpenditureAmount() { return expenditureAmount; }
    public void setExpenditureAmount(BigDecimal expenditureAmount) { this.expenditureAmount = expenditureAmount; }
    public String getAdjustedBillDetails() { return adjustedBillDetails; }
    public void setAdjustedBillDetails(String adjustedBillDetails) { this.adjustedBillDetails = adjustedBillDetails; }
    public BigDecimal getAdjustedAmount() { return adjustedAmount; }
    public void setAdjustedAmount(BigDecimal adjustedAmount) { this.adjustedAmount = adjustedAmount; }
    public BigDecimal getBalance() { return balance; }
    public void setBalance(BigDecimal balance) { this.balance = balance; }
    public DueSheetStatus getStatus() { return status; }
    public void setStatus(DueSheetStatus status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
}
