package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(
    name = "quotation_company_list",
    indexes = {
        @Index(name = "idx_qcomp_ref_no", columnList = "reference_no"),
        @Index(name = "idx_qcomp_company_id", columnList = "company_id")
    }
)
public class QuotationCompanyEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_id", nullable = false, length = 100)
    private String companyId;

    @Column(name = "reference_no", nullable = false, length = 255)
    private String referenceNo;

    @Column(name = "company_slot_label", length = 100)
    private String companySlotLabel;

    @Column(name = "company_name", nullable = false, length = 255)
    private String companyName;

    @Column(name = "company_address", columnDefinition = "TEXT", nullable = false)
    private String companyAddress;

    @Column(name = "company_email", length = 255)
    private String companyEmail;

    @Column(name = "ward_name", length = 255)
    private String wardName;

    @Column(name = "financial_year", length = 50)
    private String financialYear;

    @Column(name = "quotation_period", length = 100)
    private String quotationPeriod;

    @Column(name = "saved_by", length = 255)
    private String savedBy;

    @Column(name = "saved_at", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime savedAt;

    @PrePersist
    @PreUpdate
    public void onSave() {
        this.savedAt = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCompanyId() { return companyId; }
    public void setCompanyId(String companyId) { this.companyId = companyId; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getCompanySlotLabel() { return companySlotLabel; }
    public void setCompanySlotLabel(String companySlotLabel) { this.companySlotLabel = companySlotLabel; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getCompanyAddress() { return companyAddress; }
    public void setCompanyAddress(String companyAddress) { this.companyAddress = companyAddress; }

    public String getCompanyEmail() { return companyEmail; }
    public void setCompanyEmail(String companyEmail) { this.companyEmail = companyEmail; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getFinancialYear() { return financialYear; }
    public void setFinancialYear(String financialYear) { this.financialYear = financialYear; }

    public String getQuotationPeriod() { return quotationPeriod; }
    public void setQuotationPeriod(String quotationPeriod) { this.quotationPeriod = quotationPeriod; }

    public String getSavedBy() { return savedBy; }
    public void setSavedBy(String savedBy) { this.savedBy = savedBy; }

    public OffsetDateTime getSavedAt() { return savedAt; }
    public void setSavedAt(OffsetDateTime savedAt) { this.savedAt = savedAt; }
}
