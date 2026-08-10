package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "record_room_issues")
public class RecordRoomIssue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long recordEntryId;

    @Column(nullable = false)
    private String receiverName;

    private String receiverDesignation;
    private String receiverOffice;

    @Column(columnDefinition = "TEXT")
    private String receiverAddress;

    @Column(nullable = false)
    private String receiverPhone;

    private String purpose;

    @Column(nullable = false)
    private LocalDate issueDate;

    private LocalDate expectedReturnDate;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    // Return fields
    private LocalDate receiveDate;
    private String receivedBy;

    @Column(columnDefinition = "TEXT")
    private String receiveRemarks;

    @Column(nullable = false)
    private String status = "ISSUED"; // "ISSUED", "RECEIVED"

    public RecordRoomIssue() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getRecordEntryId() { return recordEntryId; }
    public void setRecordEntryId(Long recordEntryId) { this.recordEntryId = recordEntryId; }

    public String getReceiverName() { return receiverName; }
    public void setReceiverName(String receiverName) { this.receiverName = receiverName; }

    public String getReceiverDesignation() { return receiverDesignation; }
    public void setReceiverDesignation(String receiverDesignation) { this.receiverDesignation = receiverDesignation; }

    public String getReceiverOffice() { return receiverOffice; }
    public void setReceiverOffice(String receiverOffice) { this.receiverOffice = receiverOffice; }

    public String getReceiverAddress() { return receiverAddress; }
    public void setReceiverAddress(String receiverAddress) { this.receiverAddress = receiverAddress; }

    public String getReceiverPhone() { return receiverPhone; }
    public void setReceiverPhone(String receiverPhone) { this.receiverPhone = receiverPhone; }

    public String getPurpose() { return purpose; }
    public void setPurpose(String purpose) { this.purpose = purpose; }

    public LocalDate getIssueDate() { return issueDate; }
    public void setIssueDate(LocalDate issueDate) { this.issueDate = issueDate; }

    public LocalDate getExpectedReturnDate() { return expectedReturnDate; }
    public void setExpectedReturnDate(LocalDate expectedReturnDate) { this.expectedReturnDate = expectedReturnDate; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public LocalDate getReceiveDate() { return receiveDate; }
    public void setReceiveDate(LocalDate receiveDate) { this.receiveDate = receiveDate; }

    public String getReceivedBy() { return receivedBy; }
    public void setReceivedBy(String receivedBy) { this.receivedBy = receivedBy; }

    public String getReceiveRemarks() { return receiveRemarks; }
    public void setReceiveRemarks(String receiveRemarks) { this.receiveRemarks = receiveRemarks; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
