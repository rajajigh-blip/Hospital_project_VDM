package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "tender_assistant_files")
public class TenderAssistantFile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reference_no", nullable = false, unique = true)
    private String referenceNo;

    @Column(name = "ward_name")
    private String wardName;

    @Column(name = "financial_year")
    private String financialYear;

    @Column(name = "quotation_period")
    private String quotationPeriod;

    @Column(name = "period_from_date", columnDefinition = "DATE")
    private LocalDate periodFromDate;

    @Column(name = "period_to_date", columnDefinition = "DATE")
    private LocalDate periodToDate;

    @Column(name = "quotation_call_date", columnDefinition = "DATE")
    private LocalDate quotationCallDate;

    @Column(name = "last_date_for_receipt", columnDefinition = "DATE")
    private LocalDate lastDateForReceipt;

    @Column(name = "comparative_statement_date", columnDefinition = "DATE")
    private LocalDate comparativeStatementDate;

    @Column(name = "tender_open_date", columnDefinition = "DATE")
    private LocalDate tenderOpenDate;

    @Column(name = "eligible_companies_json", columnDefinition = "TEXT")
    private String eligibleCompaniesJson;

    @Column(name = "items_and_rates_json", columnDefinition = "TEXT")
    private String itemsAndRatesJson;

    @Column(name = "quotation_requests_sent")
    private Boolean quotationRequestsSent = false;

    @Column(name = "lock_status")
    private Boolean lockStatus = false;

    @Column(name = "hidden_status")
    private Boolean hiddenStatus = false;

    @Column(name = "workflow_status")
    private String workflowStatus = "SAVED";

    @Column(name = "saved_by")
    private String savedBy;

    @Column(name = "saved_at", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime savedAt;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @PrePersist
    @PreUpdate
    public void onSave() {
        this.savedAt = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
        if (this.quotationRequestsSent == null) this.quotationRequestsSent = false;
        if (this.lockStatus == null) this.lockStatus = false;
        if (this.hiddenStatus == null) this.hiddenStatus = false;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getWardName() { return wardName; }
    public void setWardName(String wardName) { this.wardName = wardName; }

    public String getFinancialYear() { return financialYear; }
    public void setFinancialYear(String financialYear) { this.financialYear = financialYear; }

    public String getQuotationPeriod() { return quotationPeriod; }
    public void setQuotationPeriod(String quotationPeriod) { this.quotationPeriod = quotationPeriod; }

    public LocalDate getPeriodFromDate() { return periodFromDate; }
    public void setPeriodFromDate(LocalDate periodFromDate) { this.periodFromDate = periodFromDate; }

    public LocalDate getPeriodToDate() { return periodToDate; }
    public void setPeriodToDate(LocalDate periodToDate) { this.periodToDate = periodToDate; }

    public LocalDate getQuotationCallDate() { return quotationCallDate; }
    public void setQuotationCallDate(LocalDate quotationCallDate) { this.quotationCallDate = quotationCallDate; }

    public LocalDate getLastDateForReceipt() { return lastDateForReceipt; }
    public void setLastDateForReceipt(LocalDate lastDateForReceipt) { this.lastDateForReceipt = lastDateForReceipt; }

    public LocalDate getComparativeStatementDate() { return comparativeStatementDate; }
    public void setComparativeStatementDate(LocalDate comparativeStatementDate) { this.comparativeStatementDate = comparativeStatementDate; }

    public LocalDate getTenderOpenDate() { return tenderOpenDate; }
    public void setTenderOpenDate(LocalDate tenderOpenDate) { this.tenderOpenDate = tenderOpenDate; }

    public String getEligibleCompaniesJson() { return eligibleCompaniesJson; }
    public void setEligibleCompaniesJson(String eligibleCompaniesJson) { this.eligibleCompaniesJson = eligibleCompaniesJson; }

    public String getItemsAndRatesJson() { return itemsAndRatesJson; }
    public void setItemsAndRatesJson(String itemsAndRatesJson) { this.itemsAndRatesJson = itemsAndRatesJson; }

    public Boolean getQuotationRequestsSent() { return quotationRequestsSent; }
    public void setQuotationRequestsSent(Boolean quotationRequestsSent) { this.quotationRequestsSent = quotationRequestsSent; }

    public Boolean getLockStatus() { return lockStatus; }
    public void setLockStatus(Boolean lockStatus) { this.lockStatus = lockStatus; }

    public Boolean getHiddenStatus() { return hiddenStatus; }
    public void setHiddenStatus(Boolean hiddenStatus) { this.hiddenStatus = hiddenStatus; }

    public String getWorkflowStatus() { return workflowStatus; }
    public void setWorkflowStatus(String workflowStatus) { this.workflowStatus = workflowStatus; }

    public String getSavedBy() { return savedBy; }
    public void setSavedBy(String savedBy) { this.savedBy = savedBy; }

    public OffsetDateTime getSavedAt() { return savedAt; }
    public void setSavedAt(OffsetDateTime savedAt) { this.savedAt = savedAt; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }
}
