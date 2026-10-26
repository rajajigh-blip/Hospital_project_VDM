package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "etender_quotation_email_logs")
public class ETenderEmailLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tender_requirement_id", nullable = false)
    private String tenderRequirementId;

    @Column(name = "quarter_period")
    private String quarterPeriod;

    @Column(name = "company_id")
    private String companyId;

    @Column(name = "company_name")
    private String companyName;

    @Column(name = "registered_email")
    private String registeredEmail;

    @Column(name = "email_type")
    private String emailType;

    @Column(name = "sent_timestamp")
    private LocalDateTime sentTimestamp;

    @Column(name = "sent_date_formatted")
    private String sentDateFormatted;

    @Column(name = "sent_by_user")
    private String sentByUser;

    @Column(name = "dispatch_status")
    private String dispatchStatus = "Pending";

    @Column(name = "delivery_status")
    private String deliveryStatus = "Unknown";

    @Column(name = "message_reference_id")
    private String messageReferenceId;

    public ETenderEmailLog() {}

    @PrePersist
    protected void onCreate() {
        if (this.sentTimestamp == null) this.sentTimestamp = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTenderRequirementId() { return tenderRequirementId; }
    public void setTenderRequirementId(String tenderRequirementId) { this.tenderRequirementId = tenderRequirementId; }

    public String getQuarterPeriod() { return quarterPeriod; }
    public void setQuarterPeriod(String quarterPeriod) { this.quarterPeriod = quarterPeriod; }

    public String getCompanyId() { return companyId; }
    public void setCompanyId(String companyId) { this.companyId = companyId; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getRegisteredEmail() { return registeredEmail; }
    public void setRegisteredEmail(String registeredEmail) { this.registeredEmail = registeredEmail; }

    public String getEmailType() { return emailType; }
    public void setEmailType(String emailType) { this.emailType = emailType; }

    public LocalDateTime getSentTimestamp() { return sentTimestamp; }
    public void setSentTimestamp(LocalDateTime sentTimestamp) { this.sentTimestamp = sentTimestamp; }

    public String getSentDateFormatted() { return sentDateFormatted; }
    public void setSentDateFormatted(String sentDateFormatted) { this.sentDateFormatted = sentDateFormatted; }

    public String getSentByUser() { return sentByUser; }
    public void setSentByUser(String sentByUser) { this.sentByUser = sentByUser; }

    public String getDispatchStatus() { return dispatchStatus; }
    public void setDispatchStatus(String dispatchStatus) { this.dispatchStatus = dispatchStatus; }

    public String getDeliveryStatus() { return deliveryStatus; }
    public void setDeliveryStatus(String deliveryStatus) { this.deliveryStatus = deliveryStatus; }

    public String getMessageReferenceId() { return messageReferenceId; }
    public void setMessageReferenceId(String messageReferenceId) { this.messageReferenceId = messageReferenceId; }
}
