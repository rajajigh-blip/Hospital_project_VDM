package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "replies")
public class ReplyLetter {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "letter_id")
    private Long letterId; // Maps to HospitalLetter.id

    private String section; // A1, A2, A3
    
    @Column(columnDefinition = "TEXT")
    private String senderAddress;

    @Column(columnDefinition = "TEXT")
    private String receiverAddress;

    private String rNo; // Reference number for the reply
    private LocalDate date;

    @Column(columnDefinition = "TEXT")
    private String subject;

    @Column(columnDefinition = "TEXT")
    private String regarding;

    @Column(columnDefinition = "TEXT")
    private String reference;

    @Column(columnDefinition = "TEXT")
    private String bodyContent;

    @Column(columnDefinition = "TEXT")
    private String signatureUrl;

    @Column(columnDefinition = "TEXT")
    private String copyTo;

    @OneToMany(cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    @JoinColumn(name = "reply_letter_id")
    private java.util.List<EmailRecipient> emailCopies;

    private String dispatchStatus; // DRAFT, PRINTED, FORWARDED, DISPATCHED

    private String templateModel; // MODEL_1, MODEL_2, MODEL_3

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (dispatchStatus == null) {
            dispatchStatus = "DRAFT";
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    // Getters and Setters

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getLetterId() { return letterId; }
    public void setLetterId(Long letterId) { this.letterId = letterId; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getSenderAddress() { return senderAddress; }
    public void setSenderAddress(String senderAddress) { this.senderAddress = senderAddress; }

    public String getReceiverAddress() { return receiverAddress; }
    public void setReceiverAddress(String receiverAddress) { this.receiverAddress = receiverAddress; }

    public String getRNo() { return rNo; }
    public void setRNo(String rNo) { this.rNo = rNo; }

    public LocalDate getDate() { return date; }
    public void setDate(LocalDate date) { this.date = date; }

    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }

    public String getRegarding() { return regarding; }
    public void setRegarding(String regarding) { this.regarding = regarding; }

    public String getReference() { return reference; }
    public void setReference(String reference) { this.reference = reference; }

    public String getBodyContent() { return bodyContent; }
    public void setBodyContent(String bodyContent) { this.bodyContent = bodyContent; }

    public String getSignatureUrl() { return signatureUrl; }
    public void setSignatureUrl(String signatureUrl) { this.signatureUrl = signatureUrl; }

    public String getCopyTo() { return copyTo; }
    public void setCopyTo(String copyTo) { this.copyTo = copyTo; }

    public java.util.List<EmailRecipient> getEmailCopies() { return emailCopies; }
    public void setEmailCopies(java.util.List<EmailRecipient> emailCopies) { this.emailCopies = emailCopies; }

    public String getDispatchStatus() { return dispatchStatus; }
    public void setDispatchStatus(String dispatchStatus) { this.dispatchStatus = dispatchStatus; }

    public String getTemplateModel() { return templateModel; }
    public void setTemplateModel(String templateModel) { this.templateModel = templateModel; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
