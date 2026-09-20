package com.example.demo.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "bill_section_officer_bills")
public class BillSectionOfficerBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bill_register_no", nullable = false)
    private String billRegisterNo;

    @Column(name = "received_date")
    private LocalDate receivedDate;

    @Column(name = "company_name_address", length = 500)
    private String companyNameAndAddress;

    @Column(name = "invoice_no")
    private String invoiceNo;

    @Column(name = "invoice_date")
    private LocalDate invoiceDate;

    @Column(name = "amount")
    private Double amount;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "status")
    private String status = "PENDING"; // PENDING or FINAL PAID

    @Column(name = "paid_date")
    private LocalDate paidDate;

    @Column(name = "bill_section_officer_received_at")
    private LocalDateTime billSectionOfficerReceivedAt;

    public LocalDateTime getBillSectionOfficerReceivedAt() { return billSectionOfficerReceivedAt; }
    public void setBillSectionOfficerReceivedAt(LocalDateTime billSectionOfficerReceivedAt) { this.billSectionOfficerReceivedAt = billSectionOfficerReceivedAt; }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBillRegisterNo() { return billRegisterNo; }
    public void setBillRegisterNo(String billRegisterNo) { this.billRegisterNo = billRegisterNo; }

    public LocalDate getReceivedDate() { return receivedDate; }
    public void setReceivedDate(LocalDate receivedDate) { this.receivedDate = receivedDate; }

    public String getCompanyNameAndAddress() { return companyNameAndAddress; }
    public void setCompanyNameAndAddress(String companyNameAndAddress) { this.companyNameAndAddress = companyNameAndAddress; }

    public String getInvoiceNo() { return invoiceNo; }
    public void setInvoiceNo(String invoiceNo) { this.invoiceNo = invoiceNo; }

    public LocalDate getInvoiceDate() { return invoiceDate; }
    public void setInvoiceDate(LocalDate invoiceDate) { this.invoiceDate = invoiceDate; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDate getPaidDate() { return paidDate; }
    public void setPaidDate(LocalDate paidDate) { this.paidDate = paidDate; }
}
