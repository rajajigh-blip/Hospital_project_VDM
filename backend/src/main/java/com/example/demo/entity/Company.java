package com.example.demo.entity;

import com.fasterxml.jackson.annotation.JsonAlias;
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

    @Column(name = "company_code", unique = true)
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

    @Column(name = "bank_account_number")
    @JsonAlias({"bank_account_number"})
    private String bankAccountNumber;

    @Column(name = "ifsc_code")
    @JsonAlias({"ifsc_code"})
    private String ifscCode;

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
        this.bankAccountNumber = bankAccountNumber;
        this.ifscCode = ifscCode;
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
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

    public String getCompanyCode() {
        if ((companyCode == null || companyCode.isBlank()) && id != null) {
            return String.format("COMP-%04d", id);
        }
        return companyCode;
    }

    public void setCompanyCode(String companyCode) {
        this.companyCode = companyCode;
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
        return emailId;
    }

    public void setEmailId(String emailId) {
        this.emailId = emailId;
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
