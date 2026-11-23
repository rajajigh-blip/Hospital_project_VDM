package com.example.demo.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "company_details")
public class Company {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_code")
    @JsonAlias({"company_code", "code"})
    private String companyCode;

    @Column(name = "name")
    @JsonAlias({"company_name", "companyName"})
    private String name;

    @Column(name = "address", length = 1000)
    @JsonAlias({"full_address", "fullAddress"})
    private String address;

    @Column(name = "gst_number")
    @JsonAlias({"gst_number", "gstin"})
    private String gstNumber;

    @Column(name = "phone_number")
    @JsonAlias({"phone_number", "phone", "mobile"})
    private String phoneNumber;

    @Column(name = "email_id")
    @JsonAlias({"email_id", "email", "gmailId", "gmail_id"})
    private String emailId;

    @Column(name = "company_email")
    @JsonAlias({"company_email", "companyEmail"})
    private String companyEmail;

    @Column(name = "email_verified")
    @JsonAlias({"email_verified", "emailVerified"})
    private Boolean emailVerified = false;

    @Column(name = "verification_status")
    @JsonAlias({"verification_status", "verificationStatus"})
    private String verificationStatus = "PENDING";

    @JsonIgnore
    @Column(name = "otp_hash")
    private String otpHash;

    @JsonIgnore
    @Column(name = "otp_salt")
    private String otpSalt;

    @Column(name = "otp_expiry")
    @JsonAlias({"otp_expiry", "otpExpiry"})
    private LocalDateTime otpExpiry;

    @Column(name = "otp_attempt_count")
    @JsonAlias({"otp_attempt_count", "otpAttemptCount"})
    private Integer otpAttemptCount = 0;

    @Column(name = "verified_at")
    @JsonAlias({"verified_at", "verifiedAt"})
    private LocalDateTime verifiedAt;

    @Column(name = "bank_account_number")
    @JsonAlias({"bank_account_number"})
    private String bankAccountNumber;

    @Column(name = "ifsc_code")
    @JsonAlias({"ifsc_code"})
    private String ifscCode;

    @Column(name = "bank_name")
    @JsonAlias({"bank_name", "bankName"})
    private String bankName;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public Company() {
    }

    public Company(String name, String address, String gstNumber, String phoneNumber, String bankAccountNumber, String ifscCode) {
        this.name = name;
        this.address = address;
        this.gstNumber = gstNumber;
        this.phoneNumber = phoneNumber;
        this.bankAccountNumber = bankAccountNumber;
        this.ifscCode = ifscCode;
    }

    public Company(String companyCode, String name, String address, String gstNumber, String phoneNumber, String emailId, String bankAccountNumber, String ifscCode) {
        this.companyCode = companyCode;
        this.name = name;
        this.address = address;
        this.gstNumber = gstNumber;
        this.phoneNumber = phoneNumber;
        this.emailId = emailId;
        this.companyEmail = emailId;
        this.bankAccountNumber = bankAccountNumber;
        this.ifscCode = ifscCode;
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.emailId != null && (this.companyEmail == null || this.companyEmail.isBlank())) {
            this.companyEmail = this.emailId;
        }
        if (this.emailVerified == null) {
            this.emailVerified = false;
        }
        if (this.verificationStatus == null || this.verificationStatus.isBlank()) {
            this.verificationStatus = Boolean.TRUE.equals(this.emailVerified) ? "VERIFIED" : "PENDING";
        }
        if (this.otpAttemptCount == null) {
            this.otpAttemptCount = 0;
        }
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        if (this.emailId != null) {
            this.companyEmail = this.emailId;
        }
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    @JsonProperty("company_id")
    public Long getCompanyId() {
        return id;
    }

    private static String normalizeCanonicalCode(String raw, Long fallbackId) {
        if (raw != null && !raw.isBlank()) {
            String trimmed = raw.trim().toUpperCase();
            String stripped = trimmed.replaceFirst("^(COMP-|C)0*", "").replaceFirst("^0+", "");
            if (!stripped.isEmpty() && stripped.matches("\\d+")) {
                return "C" + stripped;
            }
            if (trimmed.startsWith("COMP-")) {
                return "C" + trimmed.substring(5);
            }
            return trimmed;
        }
        if (fallbackId != null && fallbackId > 0) {
            return "C" + fallbackId;
        }
        return raw;
    }

    public String getCompanyCode() {
        return normalizeCanonicalCode(companyCode, id);
    }

    public void setCompanyCode(String companyCode) {
        this.companyCode = normalizeCanonicalCode(companyCode, null);
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getGstNumber() {
        return gstNumber;
    }

    public void setGstNumber(String gstNumber) {
        this.gstNumber = gstNumber;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
    }

    public String getEmailId() {
        return emailId != null ? emailId : companyEmail;
    }

    public void setEmailId(String emailId) {
        this.emailId = emailId;
        if (emailId != null) {
            this.companyEmail = emailId;
        }
    }

    @JsonProperty("company_email")
    public String getCompanyEmail() {
        return companyEmail != null ? companyEmail : emailId;
    }

    public void setCompanyEmail(String companyEmail) {
        this.companyEmail = companyEmail;
        if (companyEmail != null && (this.emailId == null || this.emailId.isBlank())) {
            this.emailId = companyEmail;
        }
    }

    @JsonProperty("email_verified")
    public Boolean getEmailVerified() {
        return Boolean.TRUE.equals(emailVerified);
    }

    public void setEmailVerified(Boolean emailVerified) {
        this.emailVerified = Boolean.TRUE.equals(emailVerified);
    }

    @JsonProperty("verification_status")
    public String getVerificationStatus() {
        if (verificationStatus == null || verificationStatus.isBlank()) {
            return Boolean.TRUE.equals(emailVerified) ? "VERIFIED" : "PENDING";
        }
        return verificationStatus;
    }

    public void setVerificationStatus(String verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    @JsonIgnore
    public String getOtpHash() {
        return otpHash;
    }

    public void setOtpHash(String otpHash) {
        this.otpHash = otpHash;
    }

    @JsonIgnore
    public String getOtpSalt() {
        return otpSalt;
    }

    public void setOtpSalt(String otpSalt) {
        this.otpSalt = otpSalt;
    }

    @JsonProperty("otp_expiry")
    public LocalDateTime getOtpExpiry() {
        return otpExpiry;
    }

    public void setOtpExpiry(LocalDateTime otpExpiry) {
        this.otpExpiry = otpExpiry;
    }

    @JsonProperty("otp_attempt_count")
    public Integer getOtpAttemptCount() {
        return otpAttemptCount != null ? otpAttemptCount : 0;
    }

    public void setOtpAttemptCount(Integer otpAttemptCount) {
        this.otpAttemptCount = otpAttemptCount != null ? otpAttemptCount : 0;
    }

    @JsonProperty("verified_at")
    public LocalDateTime getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(LocalDateTime verifiedAt) {
        this.verifiedAt = verifiedAt;
    }

    public String getBankAccountNumber() {
        return bankAccountNumber;
    }

    public void setBankAccountNumber(String bankAccountNumber) {
        this.bankAccountNumber = bankAccountNumber;
    }

    public String getIfscCode() {
        return ifscCode;
    }

    public void setIfscCode(String ifscCode) {
        this.ifscCode = ifscCode;
    }

    public String getBankName() {
        return bankName;
    }

    public void setBankName(String bankName) {
        this.bankName = bankName;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
