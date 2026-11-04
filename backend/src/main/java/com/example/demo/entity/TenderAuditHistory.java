package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "tender_audit_history")
public class TenderAuditHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "audit_id")
    private Long auditId;

    @Column(name = "reference_no", nullable = false, updatable = false)
    private String referenceNo;

    @Column(name = "user_name", nullable = false, updatable = false)
    private String userName;

    @Column(name = "user_role", nullable = false, updatable = false)
    private String userRole;

    @Column(name = "action", nullable = false, updatable = false)
    private String action;

    @Column(name = "previous_data", columnDefinition = "TEXT", updatable = false)
    private String previousData;

    @Column(name = "updated_data", columnDefinition = "TEXT", updatable = false)
    private String updatedData;

    @Column(name = "date_time", columnDefinition = "TIMESTAMP WITH TIME ZONE", nullable = false, updatable = false)
    private OffsetDateTime dateTime;

    @Column(name = "remarks", columnDefinition = "TEXT", updatable = false)
    private String remarks;

    @Column(name = "status", updatable = false)
    private String status = "Recorded";

    @Column(name = "ip_address", updatable = false)
    private String ipAddress;

    @PrePersist
    public void onAuditPersist() {
        if (this.dateTime == null) {
            this.dateTime = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "Recorded";
        }
    }

    public Long getAuditId() { return auditId; }
    public void setAuditId(Long auditId) { this.auditId = auditId; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getUserName() { return userName; }
    public void setUserName(String userName) { this.userName = userName; }

    public String getUserRole() { return userRole; }
    public void setUserRole(String userRole) { this.userRole = userRole; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getPreviousData() { return previousData; }
    public void setPreviousData(String previousData) { this.previousData = previousData; }

    public String getUpdatedData() { return updatedData; }
    public void setUpdatedData(String updatedData) { this.updatedData = updatedData; }

    public OffsetDateTime getDateTime() { return dateTime; }
    public void setDateTime(OffsetDateTime dateTime) { this.dateTime = dateTime; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
}
