package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "hospital_letters")
public class HospitalLetter {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String letterNo; // Auto Generate e.g., 2026/001
    private Integer entryNo; // Auto Number

    @com.fasterxml.jackson.annotation.JsonFormat(pattern = "dd-MM-yyyy")
    private LocalDate date; // Auto Date (System date)
    
    @com.fasterxml.jackson.annotation.JsonFormat(pattern = "dd-MM-yyyy")
    private LocalDate referenceDate; // Manual input

    private String referenceNo; // Manual

    @Column(columnDefinition = "TEXT")
    private String subject;

    // Status flow: ENTRY -> OS_REVIEW -> PROCESSING (A1/A2/A3) -> MO_APPROVAL -> DISPATCH_PENDING -> COMPLETED
    private String status;

    private String assignedAssistant; // ASSISTANT_A1, ASSISTANT_A2, ASSISTANT_A3

    @Column(columnDefinition = "TEXT")
    private String receivedFromAddress;

    @Column(columnDefinition = "TEXT")
    private String uploadedFileUrl; // PDF/Image Upload

    @Column(columnDefinition = "TEXT")
    private String photoUrl; // Damaged Item Photo

    @Column(columnDefinition = "TEXT")
    private String remarks; // Optional

    @Column(columnDefinition = "TEXT")
    private String receiverAddress;

    @Column(columnDefinition = "TEXT")
    private String copyToAddress;

    private String suggestedDepartment;
    private String letterType;
    private String priority;

    @Column(columnDefinition = "TEXT")
    private String suggestedReplyDraft;

    // Return for correction fields
    @Column(columnDefinition = "TEXT")
    private String returnReason;
    @Column(columnDefinition = "TEXT")
    private String requiredChanges;
    
    @com.fasterxml.jackson.annotation.JsonFormat(pattern = "dd-MM-yyyy")
    private LocalDate deadline;
    
    @Column(columnDefinition = "TEXT")
    private String returnAttachmentUrl;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (date == null) date = LocalDate.now();
        if (status == null) status = "ENTRY";
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    // --- Getters and Setters ---

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getLetterNo() { return letterNo; }
    public void setLetterNo(String letterNo) { this.letterNo = letterNo; }

    public Integer getEntryNo() { return entryNo; }
    public void setEntryNo(Integer entryNo) { this.entryNo = entryNo; }

    public LocalDate getDate() { return date; }
    public void setDate(LocalDate date) { this.date = date; }

    public LocalDate getReferenceDate() { return referenceDate; }
    public void setReferenceDate(LocalDate referenceDate) { this.referenceDate = referenceDate; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getAssignedAssistant() { return assignedAssistant; }
    public void setAssignedAssistant(String assignedAssistant) { this.assignedAssistant = assignedAssistant; }

    public String getReceivedFromAddress() { return receivedFromAddress; }
    public void setReceivedFromAddress(String receivedFromAddress) { this.receivedFromAddress = receivedFromAddress; }

    public String getUploadedFileUrl() { return uploadedFileUrl; }
    public void setUploadedFileUrl(String uploadedFileUrl) { this.uploadedFileUrl = uploadedFileUrl; }

    public String getPhotoUrl() { return photoUrl; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getReturnReason() { return returnReason; }
    public void setReturnReason(String returnReason) { this.returnReason = returnReason; }

    public String getRequiredChanges() { return requiredChanges; }
    public void setRequiredChanges(String requiredChanges) { this.requiredChanges = requiredChanges; }

    public LocalDate getDeadline() { return deadline; }
    public void setDeadline(LocalDate deadline) { this.deadline = deadline; }

    public String getReturnAttachmentUrl() { return returnAttachmentUrl; }
    public void setReturnAttachmentUrl(String returnAttachmentUrl) { this.returnAttachmentUrl = returnAttachmentUrl; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public String getReceiverAddress() { return receiverAddress; }
    public void setReceiverAddress(String receiverAddress) { this.receiverAddress = receiverAddress; }

    public String getCopyToAddress() { return copyToAddress; }
    public void setCopyToAddress(String copyToAddress) { this.copyToAddress = copyToAddress; }

    public String getSuggestedDepartment() { return suggestedDepartment; }
    public void setSuggestedDepartment(String suggestedDepartment) { this.suggestedDepartment = suggestedDepartment; }

    public String getLetterType() { return letterType; }
    public void setLetterType(String letterType) { this.letterType = letterType; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }

    public String getSuggestedReplyDraft() { return suggestedReplyDraft; }
    public void setSuggestedReplyDraft(String suggestedReplyDraft) { this.suggestedReplyDraft = suggestedReplyDraft; }
}
