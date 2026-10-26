package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "etender_otp_verification_records", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"tender_requirement_id", "quarter_period", "company_id"})
})
public class ETenderOtpRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false)
    private String companyId;

    @Column(name = "tender_requirement_id", nullable = false)
    private String tenderRequirementId;

    @Column(name = "quarter_period", nullable = false)
    private String quarterPeriod;

    @Column(name = "quotation_id")
    private String quotationId;

    @Column(name = "registered_email")
    private String registeredEmail;

    @Column(name = "tender_opening_date")
    private String tenderOpeningDate;

    @Column(name = "otp_hash", nullable = false)
    private String otpHash;

    @Column(name = "otp_salt", nullable = false)
    private String otpSalt;

    @Column(name = "otp_encrypted", nullable = false, columnDefinition = "TEXT")
    private String otpEncrypted;

    @Column(name = "otp_generated_timestamp")
    private LocalDateTime otpGeneratedTimestamp;

    @Column(name = "resend_count")
    private Integer resendCount = 0;

    @Column(name = "last_resent_timestamp")
    private LocalDateTime lastResentTimestamp;

    @Column(name = "last_resent_by_user")
    private String lastResentByUser;

    @Column(name = "attempt_count")
    private Integer attemptCount = 0;

    @Column(name = "max_retry_limit")
    private Integer maxRetryLimit = 5;

    @Column(name = "verification_status")
    private String verificationStatus = "Pending";

    @Column(name = "verified_timestamp")
    private LocalDateTime verifiedTimestamp;

    @Column(name = "verified_by_user")
    private String verifiedByUser;

    public ETenderOtpRecord() {}

    @PrePersist
    protected void onCreate() {
        if (this.otpGeneratedTimestamp == null) this.otpGeneratedTimestamp = LocalDateTime.now();
        if (this.attemptCount == null) this.attemptCount = 0;
        if (this.resendCount == null) this.resendCount = 0;
        if (this.maxRetryLimit == null) this.maxRetryLimit = 5;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCompanyId() { return companyId; }
    public void setCompanyId(String companyId) { this.companyId = companyId; }

    public String getTenderRequirementId() { return tenderRequirementId; }
    public void setTenderRequirementId(String tenderRequirementId) { this.tenderRequirementId = tenderRequirementId; }

    public String getQuarterPeriod() { return quarterPeriod; }
    public void setQuarterPeriod(String quarterPeriod) { this.quarterPeriod = quarterPeriod; }

    public String getQuotationId() { return quotationId; }
    public void setQuotationId(String quotationId) { this.quotationId = quotationId; }

    public String getRegisteredEmail() { return registeredEmail; }
    public void setRegisteredEmail(String registeredEmail) { this.registeredEmail = registeredEmail; }

    public String getTenderOpeningDate() { return tenderOpeningDate; }
    public void setTenderOpeningDate(String tenderOpeningDate) { this.tenderOpeningDate = tenderOpeningDate; }

    public String getOtpHash() { return otpHash; }
    public void setOtpHash(String otpHash) { this.otpHash = otpHash; }

    public String getOtpSalt() { return otpSalt; }
    public void setOtpSalt(String otpSalt) { this.otpSalt = otpSalt; }

    public String getOtpEncrypted() { return otpEncrypted; }
    public void setOtpEncrypted(String otpEncrypted) { this.otpEncrypted = otpEncrypted; }

    public LocalDateTime getOtpGeneratedTimestamp() { return otpGeneratedTimestamp; }
    public void setOtpGeneratedTimestamp(LocalDateTime otpGeneratedTimestamp) { this.otpGeneratedTimestamp = otpGeneratedTimestamp; }

    public Integer getResendCount() { return resendCount; }
    public void setResendCount(Integer resendCount) { this.resendCount = resendCount; }

    public LocalDateTime getLastResentTimestamp() { return lastResentTimestamp; }
    public void setLastResentTimestamp(LocalDateTime lastResentTimestamp) { this.lastResentTimestamp = lastResentTimestamp; }

    public String getLastResentByUser() { return lastResentByUser; }
    public void setLastResentByUser(String lastResentByUser) { this.lastResentByUser = lastResentByUser; }

    public Integer getAttemptCount() { return attemptCount; }
    public void setAttemptCount(Integer attemptCount) { this.attemptCount = attemptCount; }

    public Integer getMaxRetryLimit() { return maxRetryLimit; }
    public void setMaxRetryLimit(Integer maxRetryLimit) { this.maxRetryLimit = maxRetryLimit; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public LocalDateTime getVerifiedTimestamp() { return verifiedTimestamp; }
    public void setVerifiedTimestamp(LocalDateTime verifiedTimestamp) { this.verifiedTimestamp = verifiedTimestamp; }

    public String getVerifiedByUser() { return verifiedByUser; }
    public void setVerifiedByUser(String verifiedByUser) { this.verifiedByUser = verifiedByUser; }
}
