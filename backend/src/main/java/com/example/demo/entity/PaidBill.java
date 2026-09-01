package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name = "paid_bills")
@JsonIgnoreProperties(ignoreUnknown = true)
public class PaidBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bill_register_no", unique = true, nullable = false)
    private String billRegisterNo;

    @Column(name = "paid_date")
    private LocalDate paidDate;

    @Column(name = "company_name", length = 500, nullable = false)
    private String companyName;

    @Column(name = "invoice_sub_no")
    private String invoiceSubNo;

    @Column(name = "invoice_no", nullable = false)
    private String invoiceNo;

    @Column(name = "full_invoice_no")
    private String fullInvoiceNo;

    @Column(name = "invoice_date")
    private LocalDate invoiceDate;

    @Column(name = "amount")
    private Double amount;

    @Column(name = "gross_amount")
    private Double grossAmount;

    @Column(name = "gross_batch_no")
    private String grossBatchNo;

    @Column(name = "invoice_amount")
    private Double invoiceAmount;

    @Column(name = "expenditure_head")
    private String expenditureHead = "Government Hospital";

    @Column(name = "sub_head")
    private String subHead;

    @Column(name = "detail_head")
    private String detailHead;

    @Column(name = "reference_details")
    private String referenceDetails;

    // Proceeding Document (PDF)
    @Column(name = "proceeding_file_name")
    private String proceedingFileName;

    @Column(name = "proceeding_file_type")
    private String proceedingFileType;

    @Lob
    @Column(name = "proceeding_data", columnDefinition = "LONGBLOB")
    private byte[] proceedingData;

    // Bank account / NEFT Details Document (PDF) or Text
    @Column(name = "bank_neft_details", length = 1000)
    private String bankNeftDetails;

    @Column(name = "bank_neft_file_name")
    private String bankNeftFileName;

    @Column(name = "bank_neft_file_type")
    private String bankNeftFileType;

    @Lob
    @Column(name = "bank_neft_data", columnDefinition = "LONGBLOB")
    private byte[] bankNeftData;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.fullInvoiceNo == null || this.fullInvoiceNo.trim().isEmpty()) {
            if (this.invoiceSubNo != null && !this.invoiceSubNo.trim().isEmpty()) {
                this.fullInvoiceNo = this.invoiceSubNo.trim() + "-" + (this.invoiceNo != null ? this.invoiceNo.trim() : "");
            } else {
                this.fullInvoiceNo = this.invoiceNo != null ? this.invoiceNo.trim() : "";
            }
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
        if (this.invoiceSubNo != null && !this.invoiceSubNo.trim().isEmpty()) {
            this.fullInvoiceNo = this.invoiceSubNo.trim() + "-" + (this.invoiceNo != null ? this.invoiceNo.trim() : "");
        } else {
            this.fullInvoiceNo = this.invoiceNo != null ? this.invoiceNo.trim() : "";
        }
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBillRegisterNo() { return billRegisterNo; }
    public void setBillRegisterNo(String billRegisterNo) { this.billRegisterNo = billRegisterNo; }

    public LocalDate getPaidDate() { return paidDate; }
    public void setPaidDate(LocalDate paidDate) { this.paidDate = paidDate; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getInvoiceSubNo() { return invoiceSubNo; }
    public void setInvoiceSubNo(String invoiceSubNo) { this.invoiceSubNo = invoiceSubNo; }

    public String getInvoiceNo() { return invoiceNo; }
    public void setInvoiceNo(String invoiceNo) { this.invoiceNo = invoiceNo; }

    public String getFullInvoiceNo() { return fullInvoiceNo; }
    public void setFullInvoiceNo(String fullInvoiceNo) { this.fullInvoiceNo = fullInvoiceNo; }

    public LocalDate getInvoiceDate() { return invoiceDate; }
    public void setInvoiceDate(LocalDate invoiceDate) { this.invoiceDate = invoiceDate; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public Double getGrossAmount() { return grossAmount; }
    public void setGrossAmount(Double grossAmount) { this.grossAmount = grossAmount; }

    public String getGrossBatchNo() { return grossBatchNo; }
    public void setGrossBatchNo(String grossBatchNo) { this.grossBatchNo = grossBatchNo; }

    public Double getInvoiceAmount() { return invoiceAmount; }
    public void setInvoiceAmount(Double invoiceAmount) { this.invoiceAmount = invoiceAmount; }

    public String getExpenditureHead() { return expenditureHead; }
    public void setExpenditureHead(String expenditureHead) { this.expenditureHead = expenditureHead; }

    public String getSubHead() { return subHead; }
    public void setSubHead(String subHead) { this.subHead = subHead; }

    public String getDetailHead() { return detailHead; }
    public void setDetailHead(String detailHead) { this.detailHead = detailHead; }

    public String getReferenceDetails() { return referenceDetails; }
    public void setReferenceDetails(String referenceDetails) { this.referenceDetails = referenceDetails; }

    public String getProceedingFileName() { return proceedingFileName; }
    public void setProceedingFileName(String proceedingFileName) { this.proceedingFileName = proceedingFileName; }

    public String getProceedingFileType() { return proceedingFileType; }
    public void setProceedingFileType(String proceedingFileType) { this.proceedingFileType = proceedingFileType; }

    public byte[] getProceedingData() { return proceedingData; }
    public void setProceedingData(byte[] proceedingData) { this.proceedingData = proceedingData; }

    public String getBankNeftDetails() { return bankNeftDetails; }
    public void setBankNeftDetails(String bankNeftDetails) { this.bankNeftDetails = bankNeftDetails; }

    public String getBankNeftFileName() { return bankNeftFileName; }
    public void setBankNeftFileName(String bankNeftFileName) { this.bankNeftFileName = bankNeftFileName; }

    public String getBankNeftFileType() { return bankNeftFileType; }
    public void setBankNeftFileType(String bankNeftFileType) { this.bankNeftFileType = bankNeftFileType; }

    public byte[] getBankNeftData() { return bankNeftData; }
    public void setBankNeftData(byte[] bankNeftData) { this.bankNeftData = bankNeftData; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
