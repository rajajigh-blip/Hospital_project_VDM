package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "assistant_bills")
public class AssistantBill extends AssistantBaseTable {

    @Column(name = "target_assistant", nullable = false)
    private String targetAssistant;

    @Column(name = "source_stock_officer")
    private String sourceStockOfficer;

    @Column(name = "forwarded_at")
    private LocalDateTime forwardedAt;

    // Default status for AssistantBill is PENDING, we will set it in constructor or logically
    public AssistantBill() {
        this.setStatus("PENDING");
    }

    public String getTargetAssistant() { return targetAssistant; }
    public void setTargetAssistant(String targetAssistant) { this.targetAssistant = targetAssistant; }

    public String getSourceStockOfficer() { return sourceStockOfficer; }
    public void setSourceStockOfficer(String sourceStockOfficer) { this.sourceStockOfficer = sourceStockOfficer; }

    public LocalDateTime getForwardedAt() { return forwardedAt; }
    public void setForwardedAt(LocalDateTime forwardedAt) { this.forwardedAt = forwardedAt; }
}
