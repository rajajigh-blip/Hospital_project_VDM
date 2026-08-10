package com.example.demo.entity.accounts;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "closing_log")
public class ClosingLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private ClosingType closingType;

    @Column(nullable = false)
    private LocalDate closingDate;

    private BigDecimal totalReceipts = BigDecimal.ZERO;
    private BigDecimal totalExpenditures = BigDecimal.ZERO;
    private BigDecimal closingCashBalance = BigDecimal.ZERO;
    private BigDecimal closingBankBalance = BigDecimal.ZERO;

    @Column(nullable = false, updatable = false)
    private LocalDateTime closedAt = LocalDateTime.now();

    @Column(nullable = false)
    private String closedBy;

    public enum ClosingType {
        DAY, MONTH, YEAR
    }

    public ClosingLog() {}

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public ClosingType getClosingType() { return closingType; }
    public void setClosingType(ClosingType closingType) { this.closingType = closingType; }
    public LocalDate getClosingDate() { return closingDate; }
    public void setClosingDate(LocalDate closingDate) { this.closingDate = closingDate; }
    public BigDecimal getTotalReceipts() { return totalReceipts; }
    public void setTotalReceipts(BigDecimal totalReceipts) { this.totalReceipts = totalReceipts; }
    public BigDecimal getTotalExpenditures() { return totalExpenditures; }
    public void setTotalExpenditures(BigDecimal totalExpenditures) { this.totalExpenditures = totalExpenditures; }
    public BigDecimal getClosingCashBalance() { return closingCashBalance; }
    public void setClosingCashBalance(BigDecimal closingCashBalance) { this.closingCashBalance = closingCashBalance; }
    public BigDecimal getClosingBankBalance() { return closingBankBalance; }
    public void setClosingBankBalance(BigDecimal closingBankBalance) { this.closingBankBalance = closingBankBalance; }
    public LocalDateTime getClosedAt() { return closedAt; }
    public void setClosedAt(LocalDateTime closedAt) { this.closedAt = closedAt; }
    public String getClosedBy() { return closedBy; }
    public void setClosedBy(String closedBy) { this.closedBy = closedBy; }
}
