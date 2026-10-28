package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "etender_company_quotations", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"tender_requirement_id", "quarter_period", "company_id"})
})
public class ETenderCompanyQuotation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "quotation_id", unique = true, nullable = false)
    private String quotationId;

    @Column(name = "tender_requirement_id", nullable = false)
    private String tenderRequirementId;

    @Column(name = "tender_reference_no")
    private String tenderReferenceNo;

    @Column(name = "quotation_period")
    private String quotationPeriod;

    @Column(name = "rate_table_data", columnDefinition = "TEXT")
    private String rateTableData;

    @Column(name = "saved_at")
    private LocalDateTime savedAt;

    @Column(name = "otp_verified_at")
    private LocalDateTime otpVerifiedAt;

    @Column(name = "locked_status")
    private Boolean lockedStatus = false;

    @Column(name = "quarter_period", nullable = false)
    private String quarterPeriod;

    @Column(name = "company_id", nullable = false)
    private String companyId;

    @Column(name = "company_name")
    private String companyName;

    @Column(name = "registered_email")
    private String registeredEmail;

    @Column(name = "email_dispatch_status")
    private String emailDispatchStatus = "Pending";

    @Column(name = "email_sent_date")
    private String emailSentDate;

    @Column(name = "email_delivery_status")
    private String emailDeliveryStatus = "Unknown";

    @Column(name = "submission_status", nullable = false)
    private String submissionStatus = "Not Received";

    @Column(name = "encrypted_rates_payload", columnDefinition = "TEXT")
    private String encryptedRatesPayload;

    @Column(name = "quoted_gst_percent")
    private Double quotedGstPercent;

    @Column(name = "delivery_days")
    private Integer deliveryDays;

    @Column(name = "vendor_remarks", columnDefinition = "TEXT")
    private String vendorRemarks;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "otp_dispatch_status")
    private String otpDispatchStatus = "Not Sent";

    @Column(name = "otp_verification_status")
    private String otpVerificationStatus = "Pending";

    @Column(name = "authorised_rate_disclosure_status")
    private String authorisedRateDisclosureStatus = "Locked";

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    @Column(name = "verified_by_user")
    private String verifiedByUser;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public ETenderCompanyQuotation() {}

    @PrePersist
    @PreUpdate
    protected void onTouch() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getQuotationId() { return quotationId; }
    public void setQuotationId(String quotationId) { this.quotationId = quotationId; }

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

    public String getEmailDispatchStatus() { return emailDispatchStatus; }
    public void setEmailDispatchStatus(String emailDispatchStatus) { this.emailDispatchStatus = emailDispatchStatus; }

    public String getEmailSentDate() { return emailSentDate; }
    public void setEmailSentDate(String emailSentDate) { this.emailSentDate = emailSentDate; }

    public String getEmailDeliveryStatus() { return emailDeliveryStatus; }
    public void setEmailDeliveryStatus(String emailDeliveryStatus) { this.emailDeliveryStatus = emailDeliveryStatus; }

    public String getSubmissionStatus() { return submissionStatus; }
    public void setSubmissionStatus(String submissionStatus) { this.submissionStatus = submissionStatus; }

    public String getEncryptedRatesPayload() { return encryptedRatesPayload; }
    public void setEncryptedRatesPayload(String encryptedRatesPayload) { this.encryptedRatesPayload = encryptedRatesPayload; }

    public Double getQuotedGstPercent() { return quotedGstPercent; }
    public void setQuotedGstPercent(Double quotedGstPercent) { this.quotedGstPercent = quotedGstPercent; }

    public Integer getDeliveryDays() { return deliveryDays; }
    public void setDeliveryDays(Integer deliveryDays) { this.deliveryDays = deliveryDays; }

    public String getVendorRemarks() { return vendorRemarks; }
    public void setVendorRemarks(String vendorRemarks) { this.vendorRemarks = vendorRemarks; }

    public LocalDateTime getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(LocalDateTime submittedAt) { this.submittedAt = submittedAt; }

    public String getOtpDispatchStatus() { return otpDispatchStatus; }
    public void setOtpDispatchStatus(String otpDispatchStatus) { this.otpDispatchStatus = otpDispatchStatus; }

    public String getOtpVerificationStatus() { return otpVerificationStatus; }
    public void setOtpVerificationStatus(String otpVerificationStatus) { this.otpVerificationStatus = otpVerificationStatus; }

    public String getAuthorisedRateDisclosureStatus() { return authorisedRateDisclosureStatus; }
    public void setAuthorisedRateDisclosureStatus(String authorisedRateDisclosureStatus) { this.authorisedRateDisclosureStatus = authorisedRateDisclosureStatus; }

    public LocalDateTime getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(LocalDateTime verifiedAt) { this.verifiedAt = verifiedAt; }

    public String getVerifiedByUser() { return verifiedByUser; }
    public void setVerifiedByUser(String verifiedByUser) { this.verifiedByUser = verifiedByUser; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
