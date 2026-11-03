package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "quotation_date_settings_backup")
public class QuotationDateSettingsBackup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "backup_id")
    private Long backupId;

    @Column(name = "original_record_id")
    private Long originalRecordId;

    @Column(name = "backup_date_time", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime backupDateTime;

    @Column(name = "backup_user")
    private String backupUser;

    @Column(name = "backup_action")
    private String backupAction;

    @Column(name = "reference_no")
    private String referenceNo;

    @Column(name = "ward_id")
    private String wardId;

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

    @Column(name = "save_status")
    private String saveStatus;

    @Column(name = "lock_status")
    private Boolean lockStatus;

    @Column(name = "hidden_status")
    private Boolean hiddenStatus;

    @Column(name = "saved_by")
    private String savedBy;

    @Column(name = "saved_date_time", columnDefinition = "TIMESTAMP WITH TIME ZONE")
    private OffsetDateTime savedDateTime;

    @Column(name = "remarks", columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "original_record_json", columnDefinition = "TEXT")
    private String originalRecordJson;

    @PrePersist
    public void onBackupPersist() {
        if (this.backupDateTime == null) {
            this.backupDateTime = OffsetDateTime.now(ZoneOffset.ofHoursMinutes(5, 30));
        }
    }

    public Long getBackupId() { return backupId; }
    public void setBackupId(Long backupId) { this.backupId = backupId; }

    public Long getOriginalRecordId() { return originalRecordId; }
    public void setOriginalRecordId(Long originalRecordId) { this.originalRecordId = originalRecordId; }

    public OffsetDateTime getBackupDateTime() { return backupDateTime; }
    public void setBackupDateTime(OffsetDateTime backupDateTime) { this.backupDateTime = backupDateTime; }

    public String getBackupUser() { return backupUser; }
    public void setBackupUser(String backupUser) { this.backupUser = backupUser; }

    public String getBackupAction() { return backupAction; }
    public void setBackupAction(String backupAction) { this.backupAction = backupAction; }

    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }

    public String getWardId() { return wardId; }
    public void setWardId(String wardId) { this.wardId = wardId; }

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

    public String getSaveStatus() { return saveStatus; }
    public void setSaveStatus(String saveStatus) { this.saveStatus = saveStatus; }

    public Boolean getLockStatus() { return lockStatus; }
    public void setLockStatus(Boolean lockStatus) { this.lockStatus = lockStatus; }

    public Boolean getHiddenStatus() { return hiddenStatus; }
    public void setHiddenStatus(Boolean hiddenStatus) { this.hiddenStatus = hiddenStatus; }

    public String getSavedBy() { return savedBy; }
    public void setSavedBy(String savedBy) { this.savedBy = savedBy; }

    public OffsetDateTime getSavedDateTime() { return savedDateTime; }
    public void setSavedDateTime(OffsetDateTime savedDateTime) { this.savedDateTime = savedDateTime; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public String getOriginalRecordJson() { return originalRecordJson; }
    public void setOriginalRecordJson(String originalRecordJson) { this.originalRecordJson = originalRecordJson; }
}
