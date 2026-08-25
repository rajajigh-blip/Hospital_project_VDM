package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "approval_bills")
public class ApprovalBill extends AssistantBaseTable {

    @Column(name = "source_assistant")
    private String sourceAssistant;

    @Column(name = "forwarded_at")
    private LocalDateTime forwardedAt;

    @Column(name = "approval_status")
    private String approvalStatus = "PENDING"; // PENDING, APPROVED, REJECTED

    public String getSourceAssistant() { return sourceAssistant; }
    public void setSourceAssistant(String sourceAssistant) { this.sourceAssistant = sourceAssistant; }

    public LocalDateTime getForwardedAt() { return forwardedAt; }
    public void setForwardedAt(LocalDateTime forwardedAt) { this.forwardedAt = forwardedAt; }

    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
}
